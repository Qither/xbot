import { randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";

export interface LocalSecurity {
  sessionToken: string;
  csrfToken: string;
}

export function createLocalSecurity(): LocalSecurity {
  return {
    sessionToken: randomBytes(24).toString("hex"),
    csrfToken: randomBytes(24).toString("hex")
  };
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function assertLocalWriteAuthorized(request: IncomingMessage, security: LocalSecurity): void {
  const token = request.headers["x-xbot-token"];
  const csrf = request.headers["x-csrf-token"];
  if (typeof token !== "string" || !safeEqual(token, security.sessionToken)) {
    throw Object.assign(new Error("Missing or invalid local session token"), { statusCode: 401 });
  }
  if (typeof csrf !== "string" || !safeEqual(csrf, security.csrfToken)) {
    throw Object.assign(new Error("Missing or invalid CSRF token"), { statusCode: 403 });
  }
}
