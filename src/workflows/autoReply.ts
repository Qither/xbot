import type { ConversationState, EvidenceRef, ModelProvider } from "../domain/types.js";
import { formatEvidence } from "../rag/evidence.js";
import { evaluateSendGate, type SendGateOptions } from "./sendGate.js";
import type { SqliteAuditStore } from "../audit/sqliteAudit.js";
import type { DmPage } from "../x/dm.js";
import { safetyGatedSend } from "./sendMessage.js";

export async function draftAutoReply(input: {
  inboundText: string;
  evidence: EvidenceRef[];
  modelProvider: ModelProvider;
}): Promise<{ draft: string; confidence: number }> {
  const result = await input.modelProvider.generate({
    system: "Draft a concise DM reply using only the supplied evidence. Do not make commitments.",
    prompt: [`Inbound message: ${input.inboundText}`, "Evidence:", formatEvidence(input.evidence)].join("\n\n")
  });
  return { draft: result.text, confidence: result.confidence };
}

export async function evaluateAutoReply(input: {
  state: ConversationState;
  recipient: string;
  threadRecipient: string;
  inboundText: string;
  inboundMessageId: string;
  inboundAt: string;
  evidence: EvidenceRef[];
  modelProvider: ModelProvider;
  options: SendGateOptions;
}) {
  const draft = await draftAutoReply({
    inboundText: input.inboundText,
    evidence: input.evidence,
    modelProvider: input.modelProvider
  });
  return evaluateSendGate(
    input.state,
    {
      conversationId: input.state.conversationId,
      recipient: input.recipient,
      threadRecipient: input.threadRecipient,
      draft: draft.draft,
      inboundText: input.inboundText,
      evidence: input.evidence,
      modelConfidence: draft.confidence,
      now: new Date(),
      inboundMessageId: input.inboundMessageId,
      inboundAt: input.inboundAt
    },
    input.options
  );
}

export async function sendAutoReply(input: {
  state: ConversationState;
  recipient: string;
  threadRecipient: string;
  inboundText: string;
  inboundMessageId: string;
  inboundAt: string;
  evidence: EvidenceRef[];
  modelProvider: ModelProvider;
  options: SendGateOptions;
  dmPage: Pick<DmPage, "sendApprovedDraft">;
  audit: SqliteAuditStore;
}) {
  const draft = await draftAutoReply({
    inboundText: input.inboundText,
    evidence: input.evidence,
    modelProvider: input.modelProvider
  });
  return safetyGatedSend({
    state: input.state,
    dmPage: input.dmPage,
    audit: input.audit,
    options: input.options,
    attempt: {
      conversationId: input.state.conversationId,
      recipient: input.recipient,
      threadRecipient: input.threadRecipient,
      draft: draft.draft,
      inboundText: input.inboundText,
      evidence: input.evidence,
      modelConfidence: draft.confidence,
      now: new Date(),
      inboundMessageId: input.inboundMessageId,
      inboundAt: input.inboundAt
    }
  });
}
