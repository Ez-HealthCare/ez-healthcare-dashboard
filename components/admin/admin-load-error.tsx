"use client";
import { useState, useRef } from "react";
import { Alert, Button } from "antd";

export function AdminLoadError({
  error,
  refresh,
}: {
  error: string;
  refresh: () => Promise<void>;
}) {
  const [retrying, setRetrying] = useState(false);
  const lock = useRef(false);
  const retry = async () => {
    if (lock.current) return;
    lock.current = true;
    setRetrying(true);
    try {
      await refresh();
    } finally {
      lock.current = false;
      setRetrying(false);
    }
  };
  if (!error) return null;

  return (
    <Alert
      type="error"
      showIcon
      title="Không tải được dữ liệu"
      description={
        error === "API request failed" || error === "Network Error"
          ? "Chưa tải được dữ liệu mới. Vui lòng thử lại."
          : error
      }
      action={
        <Button loading={retrying} disabled={retrying} onClick={() => void retry()}>
          Thử lại
        </Button>
      }
    />
  );
}
