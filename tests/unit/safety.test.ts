import { describe, expect, it } from "vitest";
import { evaluateSafetyPolicy } from "../../src/safety/policy.js";

const evidence = [
  {
    documentId: "doc-1",
    chunkId: "chunk-1",
    sourceType: "chat" as const,
    snippet: "Prior context",
    score: 0.9
  }
];

function evaluate(overrides: Partial<Parameters<typeof evaluateSafetyPolicy>[0]> = {}) {
  return evaluateSafetyPolicy({
    inboundText: "Thanks for the details",
    draft: "Here is a grounded answer.",
    evidence,
    confidence: 0.9,
    confidenceThreshold: 0.7,
    unresolvedTurnCount: 0,
    maxUnresolvedTurns: 3,
    ...overrides
  });
}

describe("safety policy", () => {
  it("allows only when all safety predicates pass", () => {
    expect(evaluate()).toMatchObject({ action: "allow", reasons: [] });
  });

  it("blocks when RAG evidence is absent", () => {
    const decision = evaluate({ evidence: [] });
    expect(decision.action).toBe("block");
    expect(decision.reasons).toContain("missing-rag-evidence");
  });

  it("escalates when the person asks for a human", () => {
    const decision = evaluate({ inboundText: "请转人工" });
    expect(decision.action).toBe("escalate");
    expect(decision.reasons).toContain("human-request");
  });

  it("escalates for sensitive information", () => {
    const decision = evaluate({ inboundText: "my password is 123" });
    expect(decision.reasons).toContain("sensitive-information");
  });

  it("escalates for money, contract, or commitment language", () => {
    const decision = evaluate({ inboundText: "Can you promise the contract refund?" });
    expect(decision.reasons).toContain("money-contract-commitment");
  });

  it("escalates for abuse or dispute", () => {
    const decision = evaluate({ inboundText: "This is fraud, I want to complain" });
    expect(decision.reasons).toContain("abuse-dispute");
  });

  it("escalates on low confidence", () => {
    const decision = evaluate({ confidence: 0.2 });
    expect(decision.reasons).toContain("low-confidence");
  });

  it("escalates after repeated unresolved turns", () => {
    const decision = evaluate({ unresolvedTurnCount: 3 });
    expect(decision.reasons).toContain("repeated-unresolved-turns");
  });
});
