import type { ChatMessage, EmbeddingProvider, SourceDocument } from "../domain/types.js";
import type { SqliteAuditStore } from "../audit/sqliteAudit.js";
import { createAuditEvent } from "../audit/events.js";
import { chunksToVectorRecords, chunkText } from "../rag/chunker.js";
import type { VectorStore } from "../rag/store.js";

export async function ingestChat(input: {
  messages: ChatMessage[];
  conversationId: string;
  embeddingProvider: EmbeddingProvider;
  vectorStore: VectorStore;
  audit?: SqliteAuditStore;
}): Promise<{ ingested: number }> {
  for (const message of input.messages) {
    input.audit?.upsertChatMessage(message);
    const document: SourceDocument = {
      id: `chat:${input.conversationId}:${message.id}`,
      sourceType: "chat",
      text: `${message.direction}: ${message.text}`,
      author: message.participantHandle,
      target: input.conversationId,
      timestamp: message.timestamp,
      visibility: "authenticated-visible",
      metadata: { platformMessageId: message.platformMessageId }
    };
    input.audit?.upsertSource(document);
    const chunks = chunkText(document.id, document.text);
    const embeddings = await input.embeddingProvider.embed(chunks.map((chunk) => chunk.text));
    await input.vectorStore.upsert(chunksToVectorRecords(document, embeddings));
  }
  input.audit?.appendAuditEvent(
    createAuditEvent({
      type: "ingest",
      workflow: "chatIngest",
      actor: "system",
      status: "completed",
      sourceRefs: input.messages.map((message) => message.id),
      details: { conversationId: input.conversationId, count: input.messages.length }
    })
  );
  return { ingested: input.messages.length };
}
