import "server-only";
import { DEFAULT_UPSTREAM_API_URL } from "@/lib/constants/api";
import { http } from "@/lib/api/http";

const API_URL = (
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  DEFAULT_UPSTREAM_API_URL
).replace(/\/$/, "");

const ALLOWED = [
  /^paraclinical\/worklist$/,
  /^visits\/me\/reception-live$/,
  /^visits\/triage\/(queue|history)$/,
  /^visits\/me\/history$/,
  /^visits\/doctor\/history(\/[0-9a-f-]{36})?$/i,
  /^visits\/(hall-ticket|me\/current|reception\/(queue|records|expired|call-next)|doctor\/rooms)$/,
  /^visits\/queue\/[A-Za-z0-9.-]+$/,
  /^visits\/[0-9a-f-]+(\/.*)?$/i,
  /^appointments\/reception\/today$/,
  /^appointments\/[0-9a-f-]+(\/(cancel|reception\/check-in))?$/i,
  /^departments$/,
  /^paraclinical\/[0-9a-f-]+\/result$/i,
  /^users\/me\/profile$/,
  /^users\/audit\/national-id\/[A-Za-z0-9-]+$/,
  /^visits\/reception\/walk-in$/,
  /^reception-requests\/me\/(current|draft|submit|cancel)$/,
  /^reception-requests\/reception\/pending$/,
  /^reception-requests\/reception\/[0-9a-f-]+\/(confirm|reject)$/i,
  /^notifications(\/page|\/[0-9a-f-]+\/read|\/read-all)?$/i,
  /^admin\/.+$/i,
];

export function isClinicalProxyDeletePath(path: string) {
  return /^admin\/(schedules|reception-shifts|triage-rules|departments)\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(
    path
  );
}

export function isClinicalProxyPath(path: string) {
  if (/^(reception-requests|appointments)(\/|$)/.test(path) || path === "visits/reception/walk-in")
    return false;
  return path === "visits/symptom-options" || ALLOWED.some((pattern) => pattern.test(path));
}

export async function proxyClinicalRequest(
  path: string,
  method: string,
  cookie: string,
  body?: string,
  idempotencyKey?: string,
  query = ""
) {
  const response = await http.request({
    baseURL: API_URL,
    url: path + query,
    method,
    data: body || undefined,
    adapter: "http",
    timeout: 15_000,
    signal: AbortSignal.timeout(15_000),
    validateStatus: () => true,
    headers: {
      Cookie: cookie,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
  });
  return {
    status: response.status,
    data: response.data,
  };
}
