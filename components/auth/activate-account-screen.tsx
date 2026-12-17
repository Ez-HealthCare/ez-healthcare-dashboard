"use client";

import { Alert, Button, Card, Descriptions, Form, Input, Typography } from "antd";
import type { UserProfile } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/auth";
import { useActivateAccount, type ActivateAccountFormValues } from "@/hooks/use-activate-account";

const { Title, Paragraph } = Typography;

export function ActivateAccountScreen({ user }: { user: UserProfile }) {
  const [form] = Form.useForm<ActivateAccountFormValues>();
  const { loading, loggingOut, error, submit, logout } = useActivateAccount(user);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "#f8fafc",
      }}
    >
      <Card style={{ width: "100%", maxWidth: 520, borderRadius: 12 }}>
        <Title level={3} style={{ marginTop: 0, marginBottom: 8 }}>
          Đổi mật khẩu lần đầu để kích hoạt tài khoản
        </Title>
        <Paragraph type="secondary" style={{ marginBottom: 20 }}>
          Tài khoản nhân viên của bạn vừa được khởi tạo. Vui lòng đổi mật khẩu tạm thời nhận qua
          email sang mật khẩu cá nhân mới để bắt đầu sử dụng hệ thống.
        </Paragraph>

        <Descriptions
          size="small"
          column={1}
          bordered
          style={{ marginBottom: 20 }}
          items={[
            { key: "name", label: "Họ và tên", children: user.name || "—" },
            { key: "email", label: "Email", children: user.email },
            { key: "role", label: "Vai trò", children: ROLE_LABELS[user.role] || user.role },
          ]}
        />

        {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}

        <Form
          form={form}
          layout="vertical"
          onFinish={(vals) => void submit(vals)}
          requiredMark="optional"
        >
          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: "Vui lòng nhập mật khẩu mới." },
              { min: 8, message: "Mật khẩu mới phải có ít nhất 8 ký tự." },
              {
                pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,
                message: "Cần ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số.",
              },
            ]}
          >
            <Input.Password
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự (chữ hoa, chữ thường, số)"
            />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="Xác nhận mật khẩu mới"
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "Vui lòng xác nhận mật khẩu mới." },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("newPassword") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("Mật khẩu xác nhận không khớp."));
                },
              }),
            ]}
          >
            <Input.Password autoComplete="new-password" placeholder="Nhập lại mật khẩu mới" />
          </Form.Item>

          <div style={{ display: "flex", gap: 12, justifyContent: "space-between", marginTop: 24 }}>
            <Button onClick={() => void logout()} loading={loggingOut} disabled={loading}>
              Đăng xuất
            </Button>
            <Button type="primary" htmlType="submit" loading={loading}>
              Đổi mật khẩu & Kích hoạt
            </Button>
          </div>
        </Form>
      </Card>
    </main>
  );
}
