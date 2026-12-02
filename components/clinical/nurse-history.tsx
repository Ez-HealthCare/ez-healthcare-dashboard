"use client";
import { useEffect, useState } from "react";
import { Alert, Button, Input, Table, Tag } from "antd";
import { clinicalActions, useClinicalData } from "@/hooks/use-clinical";
import { formatDate, formatDateTime } from "@/lib/display-format";
import { VitalSummary } from "./nurse-overview";
import styles from "./nurse-workspace.module.css";

export function NurseHistory() {
  const [date, setDate] = useState("");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const data = useClinicalData(
    () =>
      clinicalActions.nurseHistory({
        businessDate: date || undefined,
        search: term || undefined,
        page,
        pageSize: 20,
      }),
    30_000
  );
  const { refresh } = data;
  useEffect(() => {
    void refresh();
  }, [date, term, page, refresh]);
  return (
    <section className={styles.stack}>
      <div className={styles.pageHeading}>
        <div>
          <h1>Lịch sử sàng lọc & bàn giao</h1>
          <p>
            Ca ngày trước chưa hoàn tất và các ca đã bàn giao. Dữ liệu chỉ xem, không đưa lại vào
            hàng đợi hôm nay.
          </p>
        </div>
        <Button onClick={() => void data.refresh()}>Làm mới</Button>
      </div>
      {data.error && (
        <Alert showIcon type="warning" title="Chưa tải được lịch sử" description={data.error} />
      )}
      <div className={styles.card}>
        <div className={styles.historyFilters}>
          <label>
            Ngày tiếp nhận
            <Input
              type="date"
              aria-label="Ngày tiếp nhận"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <Button
            onClick={() => {
              setDate("");
              setPage(1);
            }}
          >
            Tất cả ngày
          </Button>
          <label>
            Tìm hồ sơ
            <Input.Search
              aria-label="Tìm lịch sử sàng lọc"
              placeholder="Tên, mã bệnh nhân/lượt, số tiếp nhận"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onSearch={() => {
                setTerm(search.trim());
                setPage(1);
              }}
              enterButton="Tìm kiếm"
            />
          </label>
        </div>
      </div>
      <div className={`${styles.card} ${styles.historyTable}`}>
        <Table
          rowKey="visitId"
          loading={data.loading}
          dataSource={data.data?.items ?? []}
          scroll={{ x: 800 }}
          pagination={{
            current: page,
            pageSize: 20,
            total: data.data?.total ?? 0,
            onChange: setPage,
            showSizeChanger: false,
          }}
          columns={[
            {
              title: "Ngày tiếp nhận",
              dataIndex: "businessDate",
              render: (value) => formatDate(value),
            },
            {
              title: "Người bệnh",
              render: (_, row) => (
                <>
                  <strong>{row.patient.name}</strong>
                  <div>{row.hallTicketNumber}</div>
                </>
              ),
            },
            {
              title: "Kết quả xử lý",
              render: (_, row) => (
                <Tag color={row.historyUnfinished ? "orange" : "cyan"}>{row.historyLabel}</Tag>
              ),
            },
            {
              title: "Phòng đã bàn giao",
              render: (_, row) =>
                row.room ? `${row.room.code} · ${row.room.name}` : "Chưa phân phòng",
            },
          ]}
          expandable={{
            expandedRowRender: (row) => (
              <div className={styles.historyDetails}>
                <p>Mã lượt: {row.visitId}</p>
                <p>
                  Lý do khám:{" "}
                  {row.nurseDeclaration?.chiefComplaint ||
                    row.patientDeclaration?.chiefComplaint ||
                    row.chiefComplaint ||
                    "Chưa ghi nhận"}
                </p>
                <p>
                  Bắt đầu sàng lọc:{" "}
                  {row.triageStartedAt ? formatDateTime(row.triageStartedAt) : "Chưa bắt đầu"} ·
                  Hoàn tất:{" "}
                  {row.intakeCompletedAt ? formatDateTime(row.intakeCompletedAt) : "Chưa hoàn tất"}
                </p>
                <p>Điều dưỡng: {row.triageNurseId || "Chưa ghi nhận"}</p>
                <VitalSummary values={row.vital ?? undefined} />
                <p>Trạng thái gốc: {row.status}. Dữ liệu được giữ nguyên để đối soát.</p>
              </div>
            ),
          }}
        />
      </div>
    </section>
  );
}
