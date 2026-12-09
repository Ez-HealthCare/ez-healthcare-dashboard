import { Alert, Table } from "antd";
import type { LabResultInput } from "@/lib/types/lab";
import styles from "./lab-workspace.module.css";

export function LabResultPreview({ value }: { value: LabResultInput }) {
  const rows = Object.entries(value.quantitativeValues ?? {}).map(([name, item]) => ({
    name,
    ...item,
  }));
  return (
    <div className={styles.preview}>
      {rows.length > 0 && (
        <Table
          size="small"
          rowKey="name"
          pagination={false}
          scroll={{ x: 480 }}
          dataSource={rows}
          columns={[
            { title: "Chỉ số", dataIndex: "name" },
            { title: "Giá trị", dataIndex: "value" },
            { title: "Đơn vị", dataIndex: "unit", render: (v) => v || "—" },
            { title: "Khoảng tham chiếu", dataIndex: "referenceRange", render: (v) => v || "—" },
          ]}
        />
      )}
      {value.findings && (
        <section>
          <h3>Nhận xét kết quả</h3>
          <p className={styles.preserveLines}>{value.findings}</p>
        </section>
      )}
      {value.isPanicValue && (
        <Alert
          showIcon
          type="error"
          title="Kết quả có cảnh báo nguy cấp"
          description={value.panicAlertDetails}
        />
      )}
      {!!value.dicomImageUrls?.length && (
        <section>
          <h3>Liên kết tham chiếu</h3>
          <ul>
            {value.dicomImageUrls.map((url) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {url}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
