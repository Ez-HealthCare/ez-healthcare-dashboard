"use client";

import { Button, Form, Select } from "antd";
import { adminActions, useAdminData } from "@/hooks/use-admin";

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Quản trị viên",
  DOCTOR: "Bác sĩ",
  NURSE: "Điều dưỡng",
  RECEPTIONIST: "Lễ tân tiếp đón",
  LAB_TECHNICIAN: "KTV Cận lâm sàng",
  EMERGENCY_STAFF: "Nhân viên Cấp cứu",
  PATIENT: "Bệnh nhân",
};

export function SpecialtyField({ room = false }: { room?: boolean }) {
  const { data, loading, error, refresh } = useAdminData(adminActions.getSpecialties, 0);
  return (
    <Form.Item noStyle shouldUpdate>
      {({ getFieldValue }) => {
        if (
          room ? getFieldValue("roomType") !== "CONSULTATION" : getFieldValue("role") !== "DOCTOR"
        )
          return null;
        return (
          <Form.Item
            name="specialtyId"
            label="Chuyên khoa"
            preserve={false}
            rules={[{ required: true, message: "Vui lòng chọn chuyên khoa" }]}
            extra={
              error ? (
                <Button type="link" onClick={() => void refresh()}>
                  Không tải được chuyên khoa. Thử lại
                </Button>
              ) : undefined
            }
          >
            <Select
              placeholder="Chọn chuyên khoa"
              loading={loading}
              disabled={!!error}
              options={data?.map((s) => ({ value: s.id, label: s.name }))}
            />
          </Form.Item>
        );
      }}
    </Form.Item>
  );
}
