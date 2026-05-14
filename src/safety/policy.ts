import type { EvidenceRef, SafetyDecision } from "../domain/types.js";
import { requireEvidence } from "../rag/evidence.js";
import { isLowConfidence } from "./confidence.js";
import { classifyEscalationReasons } from "./escalation.js";

export interface SafetyPolicyInput {
  inboundText: string;
  draft: string;
  evidence: EvidenceRef[];
  confidence: number;
  confidenceThreshold: number;
  unresolvedTurnCount: number;
  maxUnresolvedTurns: number;
}

export function evaluateSafetyPolicy(input: SafetyPolicyInput): SafetyDecision {
  const reasons = new Set<string>();
  for (const reason of classifyEscalationReasons(`${input.inboundText}\n${input.draft}`)) reasons.add(reason);
  if (!requireEvidence(input.evidence)) reasons.add("missing-rag-evidence");
  if (isLowConfidence(input.confidence, input.confidenceThreshold)) reasons.add("low-confidence");
  if (input.unresolvedTurnCount >= input.maxUnresolvedTurns) reasons.add("repeated-unresolved-turns");

  if (reasons.has("missing-rag-evidence")) {
    return { action: "block", reasons: [...reasons], confidence: input.confidence, requiredEvidence: true };
  }
  if (reasons.size > 0) {
    return { action: "escalate", reasons: [...reasons], confidence: input.confidence, requiredEvidence: true };
  }
  return { action: "allow", reasons: [], confidence: input.confidence, requiredEvidence: true };
}
