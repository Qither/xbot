import type { ConversationState, SendAttempt, SendGateResult } from "../domain/types.js";
import { createAuditEvent } from "../audit/events.js";
import type { SqliteAuditStore } from "../audit/sqliteAudit.js";
import { evidenceIds } from "../rag/evidence.js";
import { CooldownRateLimiter } from "../safety/rateLimiter.js";
import { evaluateSafetyPolicy } from "../safety/policy.js";

export interface SendGateOptions {
  confidenceThreshold: number;
  maxUnresolvedTurns: number;
  rateLimiter: CooldownRateLimiter;
  audit?: SqliteAuditStore;
}

export function createInitialConversationState(conversationId: string): ConversationState {
  return {
    conversationId,
    phase: "noRecipientSelected",
    unresolvedTurnCount: 0,
    escalated: false,
    escalationReasons: []
  };
}

export function selectRecipient(state: ConversationState, recipient: string): ConversationState {
  return {
    ...state,
    selectedRecipient: recipient,
    currentThreadRecipient: recipient,
    phase: "recipientSelected"
  };
}

export function recordManualFirstDm(state: ConversationState, at: Date = new Date()): ConversationState {
  if (!state.selectedRecipient) throw new Error("Cannot record first DM without selected recipient");
  return {
    ...state,
    firstManualDmAt: at.toISOString(),
    phase: "awaitingInbound"
  };
}

export function recordInboundReply(state: ConversationState, messageId: string, at: Date = new Date()): ConversationState {
  if (!state.firstManualDmAt) throw new Error("Inbound replies are not eligible before first manual DM");
  return {
    ...state,
    lastInboundMessageId: messageId,
    lastInboundAt: at.toISOString(),
    phase: "eligibleForAutoDraft"
  };
}

export async function evaluateSendGate(state: ConversationState, attempt: SendAttempt, options: SendGateOptions): Promise<SendGateResult> {
  const reasons = new Set<string>();
  if (!state.selectedRecipient) reasons.add("recipient-not-selected");
  if (!state.firstManualDmAt) reasons.add("first-dm-not-manual");
  if (!state.lastInboundMessageId || !state.lastInboundAt) reasons.add("no-inbound-reply");
  if (state.lastInboundMessageId && attempt.inboundMessageId && state.lastInboundMessageId !== attempt.inboundMessageId) {
    reasons.add("stale-inbound-reply");
  }
  if (attempt.recipient !== state.selectedRecipient) reasons.add("wrong-recipient");
  if (attempt.threadRecipient !== state.selectedRecipient || attempt.threadRecipient !== state.currentThreadRecipient) reasons.add("wrong-thread");
  if (state.escalated) reasons.add("conversation-escalated");

  const cooldown = options.rateLimiter.canSend(state.conversationId, attempt.now);
  if (!cooldown.allowed) reasons.add("cooldown-active");

  const safety = evaluateSafetyPolicy({
    inboundText: attempt.inboundText ?? "",
    draft: attempt.draft,
    evidence: attempt.evidence,
    confidence: attempt.modelConfidence,
    confidenceThreshold: options.confidenceThreshold,
    unresolvedTurnCount: state.unresolvedTurnCount,
    maxUnresolvedTurns: options.maxUnresolvedTurns
  });
  for (const reason of safety.reasons) reasons.add(reason);

  let nextState: ConversationState = { ...state, phase: "safetyGatedSendOrEscalate" };
  const escalated = safety.action === "escalate" || reasons.has("conversation-escalated");
  const allowed = reasons.size === 0 && safety.action === "allow";

  if (escalated || (!allowed && reasons.size > 0)) {
    nextState = {
      ...nextState,
      escalated: escalated || reasons.has("human-request") || reasons.has("sensitive-information"),
      escalationReasons: [...new Set([...state.escalationReasons, ...reasons])]
    };
  }
  if (allowed) {
    nextState = {
      ...nextState,
      lastAutoReplyAt: attempt.now.toISOString(),
      lastInboundMessageId: undefined,
      lastInboundAt: undefined,
      unresolvedTurnCount: 0,
      phase: "awaitingInbound"
    };
    options.rateLimiter.recordSend(state.conversationId, attempt.now);
  }

  options.audit?.appendAuditEvent(
    createAuditEvent({
      type: "safety_decision",
      workflow: "sendGate",
      actor: "system",
      status: allowed ? "completed" : "blocked",
      evidenceIds: evidenceIds(attempt.evidence),
      reasons: [...reasons],
      details: {
        recipient: attempt.recipient,
        threadRecipient: attempt.threadRecipient,
        confidence: attempt.modelConfidence,
        draft: attempt.draft
      }
    })
  );

  return {
    allowed,
    escalated: nextState.escalated,
    reasons: [...reasons],
    nextState
  };
}
