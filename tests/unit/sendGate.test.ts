import { describe, expect, it } from "vitest";
import {
  createInitialConversationState,
  evaluateSendGate,
  recordInboundReply,
  recordManualFirstDm,
  selectRecipient
} from "../../src/workflows/sendGate.js";
import { CooldownRateLimiter } from "../../src/safety/rateLimiter.js";
import type { ConversationState, SendAttempt } from "../../src/domain/types.js";

const evidence = [
  {
    documentId: "doc-1",
    chunkId: "chunk-1",
    sourceType: "chat" as const,
    snippet: "Known context",
    score: 0.9
  }
];

function readyState(): ConversationState {
  const selected = selectRecipient(createInitialConversationState("conv-1"), "alice");
  const manual = recordManualFirstDm(selected, new Date("2026-01-01T00:00:00.000Z"));
  return recordInboundReply(manual, "in-1", new Date("2026-01-01T00:01:00.000Z"));
}

function attempt(overrides: Partial<SendAttempt> = {}): SendAttempt {
  return {
    conversationId: "conv-1",
    recipient: "alice",
    threadRecipient: "alice",
    draft: "Grounded reply",
    inboundText: "Thanks",
    evidence,
    modelConfidence: 0.9,
    now: new Date("2026-01-01T00:02:00.000Z"),
    inboundMessageId: "in-1",
    inboundAt: "2026-01-01T00:01:00.000Z",
    ...overrides
  };
}

function options(cooldownMs = 0) {
  return {
    confidenceThreshold: 0.7,
    maxUnresolvedTurns: 3,
    rateLimiter: new CooldownRateLimiter(cooldownMs)
  };
}

describe("send gate", () => {
  it("starts with no selected recipient", () => {
    expect(createInitialConversationState("conv-1").phase).toBe("noRecipientSelected");
  });

  it("allows an eligible auto-reply after manual first DM and inbound reply", async () => {
    const result = await evaluateSendGate(readyState(), attempt(), options());
    expect(result.allowed).toBe(true);
    expect(result.nextState.phase).toBe("awaitingInbound");
  });

  it("blocks first outbound DM when recipient was not manually selected", async () => {
    const state = createInitialConversationState("conv-1");
    const result = await evaluateSendGate(state, attempt(), options());
    expect(result.allowed).toBe(false);
    expect(result.reasons).toContain("recipient-not-selected");
    expect(result.reasons).toContain("first-dm-not-manual");
  });

  it("blocks wrong recipient", async () => {
    const result = await evaluateSendGate(readyState(), attempt({ recipient: "mallory" }), options());
    expect(result.allowed).toBe(false);
    expect(result.reasons).toContain("wrong-recipient");
  });

  it("blocks wrong thread", async () => {
    const result = await evaluateSendGate(readyState(), attempt({ threadRecipient: "mallory" }), options());
    expect(result.allowed).toBe(false);
    expect(result.reasons).toContain("wrong-thread");
  });

  it("blocks stale inbound reply", async () => {
    const result = await evaluateSendGate(readyState(), attempt({ inboundMessageId: "old" }), options());
    expect(result.allowed).toBe(false);
    expect(result.reasons).toContain("stale-inbound-reply");
  });

  it("blocks missing evidence", async () => {
    const result = await evaluateSendGate(readyState(), attempt({ evidence: [] }), options());
    expect(result.allowed).toBe(false);
    expect(result.reasons).toContain("missing-rag-evidence");
  });

  it("blocks cooldown bursts", async () => {
    const gateOptions = options(60_000);
    const first = await evaluateSendGate(readyState(), attempt(), gateOptions);
    expect(first.allowed).toBe(true);
    const second = await evaluateSendGate(first.nextState, attempt({ now: new Date("2026-01-01T00:02:10.000Z") }), gateOptions);
    expect(second.allowed).toBe(false);
    expect(second.reasons).toContain("no-inbound-reply");
    expect(second.reasons).toContain("cooldown-active");
  });

  it("escalates human requests", async () => {
    const result = await evaluateSendGate(readyState(), attempt({ inboundText: "human please" }), options());
    expect(result.allowed).toBe(false);
    expect(result.escalated).toBe(true);
    expect(result.reasons).toContain("human-request");
  });
});
