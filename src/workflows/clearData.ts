import type { SqliteAuditStore } from "../audit/sqliteAudit.js";
import type { VectorStore } from "../rag/store.js";
import { createAuditEvent } from "../audit/events.js";

export async function clearTargetPosts(audit: SqliteAuditStore, vectorStore: VectorStore, targetHandle: string): Promise<void> {
  audit.clearTargetPosts(targetHandle);
  await vectorStore.deleteByTarget(targetHandle);
  audit.appendAuditEvent(createAuditEvent({ type: "clear", workflow: "clearTargetPosts", actor: "operator", status: "completed", details: { targetHandle } }));
}

export async function clearConversation(audit: SqliteAuditStore, vectorStore: VectorStore, conversationId: string): Promise<void> {
  audit.clearChat(conversationId);
  await vectorStore.deleteByConversation(conversationId);
  audit.appendAuditEvent(createAuditEvent({ type: "clear", workflow: "clearConversation", actor: "operator", status: "completed", details: { conversationId } }));
}

export async function clearAllLocalState(audit: SqliteAuditStore, vectorStore: VectorStore): Promise<void> {
  audit.clearAllLocalState();
  await vectorStore.clearAll();
  audit.appendAuditEvent(createAuditEvent({ type: "clear", workflow: "clearAllLocalState", actor: "operator", status: "completed" }));
}
