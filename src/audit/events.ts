import { randomUUID } from "node:crypto";
import type { AuditEvent, AuditEventType } from "../domain/types.js";

export function createAuditEvent(input: Omit<AuditEvent, "id" | "timestamp"> & { id?: string; timestamp?: string }): AuditEvent {
  return {
    id: input.id ?? randomUUID(),
    timestamp: input.timestamp ?? new Date().toISOString(),
    type: input.type,
    workflow: input.workflow,
    actor: input.actor,
    status: input.status,
    sourceRefs: input.sourceRefs,
    evidenceIds: input.evidenceIds,
    reasons: input.reasons,
    details: input.details
  };
}

export function redactDetails(details: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!details) return undefined;
  const redacted: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    if (/api[_-]?key|token|secret|message|prompt|body|draft|content|text/i.test(key)) {
      redacted[key] = "[redacted]";
    } else {
      redacted[key] = value;
    }
  }
  return redacted;
}

export function eventTypeRequiresRedaction(type: AuditEventType): boolean {
  return type === "model_call" || type === "safety_decision" || type === "send_attempt" || type === "clear";
}
