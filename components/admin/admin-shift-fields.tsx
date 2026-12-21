import { DatePicker, Form, Select } from "antd";
import { isPastAdminDate } from "@/lib/admin-schedule";

export function AdminShiftFields({ compact = false }: { compact?: boolean }) {
  return (
    <>
      <Form.Item
        name="shiftDate"
        label="Ngày trực"
        rules={[{ required: true, message: "Vui lòng chọn ngày trực" }]}
      >
        <DatePicker
          style={{ width: "100%" }}
          format="DD/MM/YYYY"
          disabledDate={(date) => isPastAdminDate(date.format("YYYY-MM-DD"))}
        />
      </Form.Item>
      <Form.Item
        name="shiftType"
        label="Ca trực"
        rules={[{ required: true, message: "Vui lòng chọn ca trực" }]}
      >
        <Select
          options={[
            { label: compact ? "Sáng · 07:00–11:30" : "Ca Sáng (07:00 - 11:30)", value: "MORNING" },
            {
              label: compact ? "Chiều · 13:00–17:00" : "Ca Chiều (13:00 - 17:00)",
              value: "AFTERNOON",
            },
          ]}
        />
      </Form.Item>
    </>
  );
}
