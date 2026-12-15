import "server-only";
import http from "node:http";
import https from "node:https";

// Shared keep-alive agents reuse TCP/TLS connections between the Next.js BFF
// and the upstream NestJS API without storing any per-user credentials.
export const upstreamHttpAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 30_000,
  maxSockets: 64,
  maxFreeSockets: 16,
});

export const upstreamHttpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30_000,
  maxSockets: 64,
  maxFreeSockets: 16,
});
