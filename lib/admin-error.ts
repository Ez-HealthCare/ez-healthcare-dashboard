export function adminErrorText(
  error: unknown,
  fallback = "Không thực hiện được thay đổi. Vui lòng thử lại."
): string {
  const e = error as {
    data?: { message?: string | string[] };
    response?: { data?: { message?: string | string[] } };
    message?: string;
  };
  const value = e?.data?.message || e?.response?.data?.message;
  if (value) return Array.isArray(value) ? value.join("; ") : value;
  return e?.message &&
    !["API request failed", "API connection failed", "Network Error"].includes(e.message)
    ? e.message
    : fallback;
}
