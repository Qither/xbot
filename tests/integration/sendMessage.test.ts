import { describe, expect, it } from "vitest";
import { SqliteAuditStore } from "../../src/audit/sqliteAudit.js";
import {
  createInitialConversationState,
  recordInboundReply,
  recordManualFirstDm,
  selectRecipient
} from "../../src/workflows/sendGate.js";
import { safetyGatedSend } from "../../src/workflows/sendMessage.js";
import { CooldownRateLimiter } from "../../src/safety/rateLimiter.js";
import type { SendAttempt } from "../../src/domain/types.js";

const evidence = [
  {
    documentId: "doc-1",
    chunkId: "chunk-1",
    sourceType: "chat" as const,
    snippet: "Known context",
    score: 0.9
  }
];

function state() {
  return recordInboundReply(
    recordManualFirstDm(selectRecipient(createInitialConversationState("conv-1"), "alice"), new Date("2026-01-01T00:00:00.000Z")),
    "in-1",
    new Date("2026-01-01T00:01:00.000Z")
  );
}

function attempt(overrides: Partial<SendAttempt> = {}): SendAttempt {
  return {
    conversationId: "conv-1",
    recipient: "alice",
    threadRecipient: "alice",
    draft: "Sensitive draft body should not persist",
    inboundText: "thanks",
    evidence,
    modelConfidence: 0.95,
    now: new Date("2026-01-01T00:02:00.000Z"),
    inboundMessageId: "in-1",
    inboundAt: "2026-01-01T00:01:00.000Z",
    ...overrides
  };
}

describe("safety gated send workflow", () => {
  it("audits before and after an approved browser click without retaining draft body", async () => {
    const audit = new SqliteAuditStore(":memory:");
    let clicked = false;
    const result = await safetyGatedSend({
      state: state(),
      attempt: attempt(),
      dmPage: {
        async sendApprovedDraft() {
          clicked = true;
        }
      },
      audit,
      options: {
        confidenceThreshold: 0.7,
        maxUnresolvedTurns: 3,
        rateLimiter: new CooldownRateLimiter(0)
      }
    });

    expect(result.clicked).toBe(true);
    expect(clicked).toBe(true);
    const events = audit.listAuditEvents();
    expect(events.filter((event) => event.type === "send_attempt").map((event) => event.status)).toEqual(["started", "completed"]);
    expect(JSON.stringify(events)).not.toContain("Sensitive draft body should not persist");
    expect(audit.getConversationState("conv-1")?.phase).toBe("awaitingInbound");
  });

  it("audits blocked sends and does not click", async () => {
    const audit = new SqliteAuditStore(":memory:");
    let clicked = false;
    const result = await safetyGatedSend({
      state: state(),
      attempt: attempt({ evidence: [] }),
      dmPage: {
        async sendApprovedDraft() {
          clicked = true;
        }
      },
      audit,
      options: {
        confidenceThreshold: 0.7,
        maxUnresolvedTurns: 3,
        rateLimiter: new CooldownRateLimiter(0)
      }
    });

    expect(result.clicked).toBe(false);
    expect(clicked).toBe(false);
    const sendEvents = audit.listAuditEvents().filter((event) => event.type === "send_attempt");
    expect(sendEvents).toHaveLength(1);
    expect(sendEvents[0]?.status).toBe("blocked");
    expect(sendEvents[0]?.reasons).toContain("missing-rag-evidence");
  });
});
