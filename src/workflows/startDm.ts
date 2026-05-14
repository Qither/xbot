import type { ConversationState } from "../domain/types.js";
import { recordManualFirstDm, selectRecipient } from "./sendGate.js";

export function startManualDm(state: ConversationState, recipient: string, at: Date = new Date()): ConversationState {
  const selected = selectRecipient(state, recipient);
  return recordManualFirstDm(selected, at);
}
