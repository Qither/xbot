import { randomUUID } from "node:crypto";
import type { EmbeddingProvider, SourceDocument, XPost } from "../domain/types.js";
import type { SqliteAuditStore } from "../audit/sqliteAudit.js";
import { createAuditEvent } from "../audit/events.js";
import { chunksToVectorRecords, chunkText, stableHash } from "../rag/chunker.js";
import type { VectorStore } from "../rag/store.js";
import { dedupeByIdOrHash } from "./dedupe.js";

export async function ingestPosts(input: {
  posts: XPost[];
  targetHandle: string;
  embeddingProvider: EmbeddingProvider;
  vectorStore: VectorStore;
  audit?: SqliteAuditStore;
  limit?: number;
}): Promise<{ ingested: number; skippedDuplicates: number }> {
  const limit = Math.min(input.limit ?? 500, 500);
  const limited = input.posts.slice(0, limit);
  const deduped = dedupeByIdOrHash(limited);
  const ingestionRunId = randomUUID();
  for (const post of deduped) {
    const document: SourceDocument = {
      id: `post:${input.targetHandle}:${post.id || stableHash(post.text)}`,
      sourceType: "post",
      text: post.text,
      author: post.author,
      target: input.targetHandle,
      url: post.url,
      timestamp: post.timestamp,
      visibility: "authenticated-visible",
      metadata: { ingestionRunId, dedupeHash: stableHash(post.text) }
    };
    input.audit?.upsertSource(document);
    const chunks = chunkText(document.id, document.text);
    const embeddings = await input.embeddingProvider.embed(chunks.map((chunk) => chunk.text));
    await input.vectorStore.upsert(chunksToVectorRecords(document, embeddings));
  }
  input.audit?.appendAuditEvent(
    createAuditEvent({
      type: "ingest",
      workflow: "postIngest",
      actor: "system",
      status: "completed",
      sourceRefs: deduped.map((post) => post.id),
      details: { targetHandle: input.targetHandle, count: deduped.length, limit }
    })
  );
  return { ingested: deduped.length, skippedDuplicates: limited.length - deduped.length };
}
