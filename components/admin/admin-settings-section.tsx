"use client";

import { useState } from "react";
import {
  Alert,
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { adminErrorText, isAdminConflict } from "@/lib/admin-error";
import { roomTypeLabel } from "@/lib/constants/room-types";
import { vietnameseSymptomName } from "@/lib/symptom-labels";
import { useAdminMutation, useAdminSessionState } from "@/hooks/use-admin-interaction";
import {
  ADMIN_LIST_PAGINATION,
  adminActions,
  useAdminData,
  type SystemConfigItem,
  type TriageRuleItem,
} from "@/hooks/use-admin";
import { AdminFormModal } from "./admin-form-modal";
import { AdminLoadError } from "./admin-load-error";
import styles from "./admin-workspace.module.css";

const { Title } = Typography;

function SettingsTable<T extends { id: string }>({
  state,
  columns,
  page,
  onPageChange,
  empty,
}: {
  state: { data?: T[]; error: string; loading: boolean };
  columns: ColumnsType<T>;
  page: number;
  onPageChange: (page: number) => void;
  empty: string;
}) {
  const { data, loading, error } = state;
  const current = data
    ? Math.min(page, Math.max(1, Math.ceil(data.length / ADMIN_LIST_PAGINATION.pageSize)))
    : page;
  return (
    <>
      <p className={styles.tableHint}>Cuộn ngang để xem đầy đủ các cột.</p>
      <Table<T>
        scroll={{ x: 1000 }}
        tableLayout="fixed"
        locale={{ emptyText: error ? "Dữ liệu chưa tải được." : empty }}
        dataSource={data || []}
        columns={columns}
        rowKey="id"
        loading={loading}
        pagination={{ ...ADMIN_LIST_PAGINATION, current, onChange: onPageChange }}
        bordered
      />
    </>
  );
}

export function AdminSettingsSection() {
  const { message } = App.useApp();
  const [settingsTab, setSettingsTab] = useAdminSessionState("settings.tab", "configs");
  const [configPage, setConfigPage] = useAdminSessionState("settings.configPage", 1);
  const [rulePage, setRulePage] = useAdminSessionState("settings.rulePage", 1);
  const { pending, guard, isPending } = useAdminMutation();
  const configsState = useAdminData(adminActions.getConfigs, 60_000);
  const triageRulesState = useAdminData(adminActions.getTriageRules, 60_000);
  const departmentsState = useAdminData(adminActions.getDepartments, 60_000);

  const [configConflict, setConfigConflict] = useState(false);

  // Config editing state
  const [editingConfig, setEditingConfig] = useState<SystemConfigItem | null>(null);

  // Triage rule state
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<TriageRuleItem | null>(null);

  const handleUpdateConfig = guard(
    async (values: { configValue: string; description?: string }) => {
      if (!editingConfig) return;
      try {
        await adminActions.updateConfig(editingConfig.configKey, {
          ...values,
          expectedVersion: editingConfig.version,
        });
        message.success("Cập nhật tham số cấu hình thành công!");
        setConfigConflict(false);
        setEditingConfig(null);
        void configsState.refresh();
      } catch (err: unknown) {
        if (isAdminConflict(err)) setConfigConflict(true);
        message.error(adminErrorText(err));
      }
    }
  );

  const reloadEditingConfig = guard(async () => {
    if (!editingConfig) return;
    try {
      const records = await adminActions.getConfigs();
      const current = records.find((record) => record.id === editingConfig.id);
      if (!current) throw new Error("Không còn tìm thấy cấu hình. Vui lòng tải lại danh sách.");
      setEditingConfig(current);
      setConfigConflict(false);
      void configsState.refresh();
    } catch (error: unknown) {
      message.error(adminErrorText(error));
    }
  });

  const handleSaveTriageRule = guard(
    async (values: {
      symptomCode?: string;
      symptomName: string;
      targetDepartmentId: string;
      isRedFlag?: boolean;
      priorityWeight?: number;
    }) => {
      try {
        if (editingRule) {
          await adminActions.updateTriageRule(editingRule.id, values);
          message.success("Cập nhật quy tắc sàng lọc thành công!");
        } else {
          await adminActions.createTriageRule({
            symptomCode: values.symptomCode!,
            symptomName: values.symptomName,
            targetDepartmentId: values.targetDepartmentId,
            isRedFlag: values.isRedFlag,
            priorityWeight: values.priorityWeight,
          });
          message.success("Tạo quy tắc sàng lọc mới thành công!");
        }
        setRuleModalOpen(false);
        setEditingRule(null);
        void triageRulesState.refresh();
      } catch (err: unknown) {
        message.error(adminErrorText(err));
      }
    }
  );

  const handleDeleteTriageRule = guard(async (id: string) => {
    try {
      await adminActions.deleteTriageRule(id);
      message.success("Đã xóa quy tắc sàng lọc.");
      void triageRulesState.refresh();
    } catch (err: unknown) {
      message.error(adminErrorText(err));
    }
  });

  const configColumns: ColumnsType<SystemConfigItem> = [
    {
      title: "Mã Cấu Hình (Key)",
      dataIndex: "configKey",
      key: "configKey",
      width: 220,
      render: (key: string) => <Tag color="blue">{key}</Tag>,
    },
    {
      title: "Giá Trị Cấu Hình (Value)",
      dataIndex: "configValue",
      key: "configValue",
      render: (val: string) => (
        <code style={{ fontSize: 12, background: "#f8fafc", padding: "2px 6px", borderRadius: 4 }}>
          {val.length > 80 ? `${val.substring(0, 80)}...` : val}
        </code>
      ),
    },
    {
      title: "Mô tả tham số",
      dataIndex: "description",
      key: "description",
      render: (desc?: string) => desc || "—",
    },
    {
      title: "Phiên bản",
      dataIndex: "version",
      key: "version",
      width: 90,
      align: "center",
      render: (v: number) => `v${v}`,
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 90,
      align: "center",
      render: (_, record) => (
        <Button
          disabled={pending}
          size="small"
          onClick={() => {
            setConfigConflict(false);
            setEditingConfig(record);
          }}
        >
          Sửa
        </Button>
      ),
    },
  ];

  const triageColumns: ColumnsType<TriageRuleItem> = [
    {
      title: "Mã triệu chứng",
      dataIndex: "symptomCode",
      key: "symptomCode",
      width: 230,
      render: (code: string) => (
        <Tag className={styles.symptomCodeTag} color="cyan">
          {code}
        </Tag>
      ),
    },
    {
      title: "Tên triệu chứng lâm sàng",
      dataIndex: "symptomName",
      key: "symptomName",
      render: (name: string) => <strong>{vietnameseSymptomName(name)}</strong>,
    },
    {
      title: "Khoa tiếp nhận chỉ định",
      key: "targetDept",
      render: (_, record) =>
        record.targetDepartment ? (
          <span>
            <Tag color="geekblue">{record.targetDepartment.code}</Tag>{" "}
            {record.targetDepartment.name}
          </span>
        ) : (
          record.targetDepartmentId
        ),
    },
    {
      title: "Cấp cứu STAT",
      dataIndex: "isRedFlag",
      key: "isRedFlag",
      width: 140,
      align: "center",
      render: (red: boolean) =>
        red ? <Tag color="red">CỜ ĐỎ (STAT)</Tag> : <Tag color="green">Tiêu chuẩn</Tag>,
    },
    {
      title: "Trọng số ưu tiên",
      dataIndex: "priorityWeight",
      key: "priorityWeight",
      width: 130,
      align: "center",
      sorter: (a, b) => a.priorityWeight - b.priorityWeight,
      render: (w: number) => <Tag color="gold">Mức {w}</Tag>,
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 140,
      align: "center",
      render: (_, record) => (
        <div className={styles.actionButtons}>
          <Button
            disabled={pending}
            size="small"
            onClick={() => {
              setEditingRule(record);
              setRuleModalOpen(true);
            }}
          >
            Sửa
          </Button>
          <Popconfirm
            title="Xóa quy tắc này?"
            description="Hệ thống sẽ không còn dùng rule này khi phân luồng sàng lọc."
            onConfirm={() => handleDeleteTriageRule(record.id)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button disabled={pending} size="small" danger>
              Xóa
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  const items = [
    {
      key: "configs",
      label: "Cấu Hình Động Hệ Thống",
      children: (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <SettingsTable
            state={configsState}
            columns={configColumns}
            page={configPage}
            onPageChange={setConfigPage}
            empty="Chưa có cấu hình."
          />
        </div>
      ),
    },
    {
      key: "triage-rules",
      label: "Quy Tắc Sàng Lọc Lâm Sàng (Triage Rules)",
      children: (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <Button
              disabled={pending}
              type="primary"
              onClick={() => {
                setEditingRule(null);
                setRuleModalOpen(true);
              }}
            >
              + Thêm Quy Tắc Sàng Lọc
            </Button>
          </div>
          <SettingsTable
            state={triageRulesState}
            columns={triageColumns}
            page={rulePage}
            onPageChange={setRulePage}
            empty="Chưa có quy tắc sàng lọc."
          />
        </div>
      ),
    },
    {
      key: "docs",
      label: "Tiêu Chuẩn & Quy Chuẩn Y Tế",
      children: (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className={styles.configCard}>
            <Title level={4} style={{ marginTop: 0 }}>
              1. Khung Giờ Phát Số Thứ Tự Tự Động
            </Title>
            <p style={{ color: "#64748b" }}>
              Hệ thống chỉ phát số thứ tự tiếp nhận khi cơ sở y tế đang trong khung giờ làm việc:
            </p>
            <ul style={{ lineHeight: "1.8", color: "#334155" }}>
              <li>
                <strong>Ca Sáng:</strong> 06:30 - 11:15 (Giờ tiếp nhận: 07:00 - 11:30)
              </li>
              <li>
                <strong>Ca Chiều:</strong> 12:45 - 16:30 (Giờ tiếp nhận: 13:00 - 17:00)
              </li>
            </ul>
          </div>

          <div className={styles.configCard}>
            <Title level={4} style={{ marginTop: 0 }}>
              2. Tham Số Thuật Toán Dự Báo ETA Sảnh (Queue Simulation)
            </Title>
            <p style={{ color: "#64748b" }}>
              Thời gian chờ dự kiến được tính toán động dựa trên mô hình xếp hàng đa quầy $M/M/c$:
            </p>
            <ul style={{ lineHeight: "1.8", color: "#334155" }}>
              <li>
                <strong>Thời gian phục vụ trung bình tại sảnh:</strong> 5 phút / lượt tiếp nhận.
              </li>
              <li>
                <strong>Cơ chế khóa đa quầy:</strong> Sử dụng PostgreSQL Advisory Transaction Lock
                để chống tranh chấp vé.
              </li>
              <li>
                <strong>Ưu tiên người cao tuổi:</strong> Bệnh nhân từ 75 tuổi trở lên được tự động
                xếp ưu tiên trong hàng đợi phòng khám.
              </li>
            </ul>
          </div>

          <div className={styles.configCard}>
            <Title level={4} style={{ marginTop: 0 }}>
              3. Cảnh báo và điều kiện sàng lọc
            </Title>
            <p style={{ color: "#64748b" }}>
              Các cảnh báo và điều kiện đang được hệ thống kiểm tra:
            </p>
            <ul style={{ lineHeight: "1.8", color: "#334155" }}>
              <li>
                <strong>Cờ đỏ F.A.S.T hoặc sinh hiệu vượt ngưỡng cảnh báo:</strong> Tự động điều
                phối khẩn sang buồng Cấp cứu P.001.
              </li>
              <li>
                <strong>Chống chỉ định bức xạ:</strong> Tự động chặn chụp X-quang P.302 đối với bệnh
                nhân nghi ngờ mang thai.
              </li>
              <li>
                <strong>Thứ tự sinh lý học:</strong> Tự động khóa Xét nghiệm nước tiểu P.203 cho đến
                khi Siêu âm bụng P.104 hoàn tất.
              </li>
            </ul>
          </div>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className={styles.pageHeading}>
        <div>
          <h1>Cấu Hình Vận Hành & Quy Tắc Lâm Sàng</h1>
          <p>
            Quản trị tham số thuật toán hàng đợi ETA, điều chỉnh quy tắc phân luồng sàng lọc bệnh
            nhân.
          </p>
        </div>
      </div>

      <div className={styles.tableCard}>
        <AdminLoadError error={configsState.error} refresh={configsState.refresh} />
        <AdminLoadError error={triageRulesState.error} refresh={triageRulesState.refresh} />
        <AdminLoadError error={departmentsState.error} refresh={departmentsState.refresh} />
        <Tabs
          activeKey={settingsTab}
          onChange={(key) => {
            if (!isPending()) setSettingsTab(key);
          }}
          items={items.map((item) => ({ ...item, disabled: pending }))}
        />
      </div>

      {/* EDIT CONFIG MODAL */}
      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={760}
        title={`Chỉnh Sửa Tham Số: ${editingConfig?.configKey || ""}`}
        open={!!editingConfig}
        onCancel={() => setEditingConfig(null)}
        footer={null}
        destroyOnHidden
      >
        {configConflict && (
          <Alert
            type="warning"
            showIcon
            title="Cấu hình đã có phiên bản mới"
            description="Nội dung đang nhập vẫn được giữ. Tải bản mới sẽ thay thế nội dung này; bạn có thể sao chép trước khi tải."
            action={
              <Popconfirm
                title="Thay nội dung đang nhập bằng bản mới nhất?"
                okText="Tải bản mới"
                cancelText="Giữ bản đang nhập"
                disabled={pending}
                onConfirm={() => {
                  void reloadEditingConfig();
                }}
              >
                <Button disabled={pending}>Tải bản mới</Button>
              </Popconfirm>
            }
          />
        )}
        <Form
          key={editingConfig ? `${editingConfig.id}:${editingConfig.version}` : "config"}
          preserve={false}
          initialValues={
            editingConfig
              ? { configValue: editingConfig.configValue, description: editingConfig.description }
              : {}
          }
          layout="vertical"
          onFinish={(vals) => void handleUpdateConfig(vals)}
        >
          <Form.Item
            name="configValue"
            label="Giá trị cấu hình (Text hoặc chuỗi JSON)"
            rules={[{ required: true, message: "Vui lòng nhập giá trị cấu hình" }]}
          >
            <Input.TextArea
              rows={5}
              placeholder='{"alphaWaitWeight": 0.7, "betaDistanceWeight": 0.3}'
            />
          </Form.Item>

          <Form.Item name="description" label="Mô tả nghiệp vụ">
            <Input.TextArea
              rows={2}
              placeholder="Ý nghĩa hoặc tài liệu tham khảo của tham số này"
            />
          </Form.Item>

          <div className={styles.formActions}>
            <Button disabled={pending} onClick={() => setEditingConfig(null)}>
              Hủy
            </Button>
            <Button disabled={pending || configConflict} type="primary" htmlType="submit">
              Lưu cấu hình
            </Button>
          </div>
        </Form>
      </AdminFormModal>

      {/* CREATE / EDIT TRIAGE RULE MODAL */}
      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={760}
        title={
          editingRule ? `Sửa Quy Tắc: ${editingRule.symptomCode}` : "Thêm Quy Tắc Sàng Lọc Mới"
        }
        open={ruleModalOpen}
        onCancel={() => {
          setRuleModalOpen(false);
          setEditingRule(null);
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          key={editingRule?.id || "new-rule"}
          preserve={false}
          initialValues={
            editingRule
              ? {
                  symptomName: vietnameseSymptomName(editingRule.symptomName),
                  targetDepartmentId: editingRule.targetDepartmentId,
                  isRedFlag: editingRule.isRedFlag,
                  priorityWeight: editingRule.priorityWeight,
                }
              : { isRedFlag: false, priorityWeight: 1 }
          }
          layout="vertical"
          onFinish={(vals) => void handleSaveTriageRule(vals)}
        >
          {!editingRule && (
            <Form.Item
              name="symptomCode"
              label="Mã triệu chứng (duy nhất)"
              rules={[{ required: true, message: "Vui lòng nhập mã triệu chứng (vd: SYM_FEVER)" }]}
            >
              <Input placeholder="SYM_CHEST_PAIN" />
            </Form.Item>
          )}

          <Form.Item
            name="symptomName"
            label="Tên triệu chứng lâm sàng"
            rules={[{ required: true, message: "Vui lòng nhập tên triệu chứng" }]}
          >
            <Input placeholder="Đau thắt ngực cấp tính" />
          </Form.Item>

          <Form.Item
            name="targetDepartmentId"
            label="Phòng khám chuyên khoa chỉ định"
            rules={[{ required: true, message: "Vui lòng chọn phòng khám" }]}
          >
            <Select
              placeholder="Chọn phòng khám"
              options={(departmentsState.data || []).map((d) => ({
                label: `${d.code} - ${d.name} (${roomTypeLabel(d.roomType)})`,
                value: d.id,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="isRedFlag"
            label="Phân loại cấp cứu STAT (Cờ đỏ)"
            valuePropName="checked"
          >
            <Switch checkedChildren="STAT Cấp cứu" unCheckedChildren="Khám thường" />
          </Form.Item>

          <Form.Item name="priorityWeight" label="Trọng số ưu tiên sàng lọc (1 - 10)">
            <InputNumber min={1} max={10} style={{ width: "100%" }} />
          </Form.Item>

          <div className={styles.formActions}>
            <Button
              disabled={pending}
              onClick={() => {
                setRuleModalOpen(false);
                setEditingRule(null);
              }}
            >
              Hủy
            </Button>
            <Button disabled={pending} type="primary" htmlType="submit">
              Lưu Quy Tắc
            </Button>
          </div>
        </Form>
      </AdminFormModal>
    </>
  );
}
