import type { EtaPerformanceReport } from "@/services/admin.service";

const buckets = [
  ["under3Min", "Sai số ≤ 3 phút", "#059669"],
  ["from3To5Min", "Sai số 3 - 5 phút", "#2563eb"],
  ["from5To10Min", "Sai số 5 - 10 phút", "#f59e0b"],
  ["over10Min", "Sai số > 10 phút", "#ef4444"],
] as const;

export function etaHistogram(report?: EtaPerformanceReport) {
  const total = report?.evaluatedCount ?? 0;
  return buckets.map(([key, label, color]) => {
    const count = report?.distribution[key] ?? 0;
    return { key, label, color, count, percent: total > 0 ? (count / total) * 100 : 0 };
  });
}
