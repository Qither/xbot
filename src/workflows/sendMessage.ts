import type { ConversationState, SendAttempt, SendGateResult } from "../domain/types.js";
import { createAuditEvent } from "../audit/events.js";
import type { SqliteAuditStore } from "../audit/sqliteAudit.js";
import { evidenceIds } from "../rag/evidence.js";
import type { DmPage } from "../x/dm.js";
import { evaluateSendGate, type SendGateOptions } from "./sendGate.js";

export interface SendWorkflowResult {
  gate: SendGateResult;
  clicked: boolean;
}

export async function safetyGatedSend(input: {
  state: ConversationState;
  attempt: SendAttempt;
  dmPage: Pick<DmPage, "sendApprovedDraft">;
  options: SendGateOptions;
  audit: SqliteAuditStore;
}): Promise<SendWorkflowResult> {
  const gate = await evaluateSendGate(input.state, input.attempt, { ...input.options, audit: input.audit });
  input.audit.appendAuditEvent(
    createAuditEvent({
      type: "send_attempt",
      workflow: "safetyGatedSend",
      actor: "system",
      status: gate.allowed ? "started" : "blocked",
      evidenceIds: evidenceIds(input.attempt.evidence),
      reasons: gate.reasons,
      details: {
        conversationId: input.attempt.conversationId,
        recipient: input.attempt.recipient,
        threadRecipient: input.attempt.threadRecipient,
        draft: input.attempt.draft,
        gateAllowed: gate.allowed
      }
    })
  );

  if (!gate.allowed) {
    input.audit.saveConversationState(gate.nextState);
    return { gate, clicked: false };
  }

  try {
    await input.dmPage.sendApprovedDraft(gate);
    input.audit.saveConversationState(gate.nextState);
    input.audit.appendAuditEvent(
      createAuditEvent({
        type: "send_attempt",
        workflow: "safetyGatedSend",
        actor: "system",
        status: "completed",
        evidenceIds: evidenceIds(input.attempt.evidence),
        details: {
          conversationId: input.attempt.conversationId,
          recipient: input.attempt.recipient,
          threadRecipient: input.attempt.threadRecipient,
          result: "browser-click-completed"
        }
      })
    );
    return { gate, clicked: true };
  } catch (error) {
    input.audit.appendAuditEvent(
      createAuditEvent({
        type: "send_attempt",
        workflow: "safetyGatedSend",
        actor: "system",
        status: "failed",
        evidenceIds: evidenceIds(input.attempt.evidence),
        reasons: [error instanceof Error ? error.message : String(error)],
        details: {
          conversationId: input.attempt.conversationId,
          recipient: input.attempt.recipient,
          threadRecipient: input.attempt.threadRecipient,
          result: "browser-click-failed"
        }
      })
    );
    throw error;
  }
}
