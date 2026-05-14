import { describe, expect, it } from "vitest";
import { SqliteAuditStore } from "../../src/audit/sqliteAudit.js";
import { MockEmbeddingProvider } from "../../src/models/mockProvider.js";
import { FallbackVectorStore } from "../../src/rag/fallbackStore.js";
import { ingestPosts } from "../../src/ingest/postIngest.js";
import { ingestChat } from "../../src/ingest/chatIngest.js";

describe("ingestion workflows", () => {
  it("caps posts at 500 and dedupes records", async () => {
    const posts = Array.from({ length: 505 }, (_, index) => ({
      id: index === 1 ? "0" : String(index),
      text: index === 1 ? "post 0" : `post ${index}`,
      author: "alice"
    }));
    const audit = new SqliteAuditStore(":memory:");
    const vectorStore = new FallbackVectorStore();
    const result = await ingestPosts({
      posts,
      targetHandle: "alice",
      embeddingProvider: new MockEmbeddingProvider(),
      vectorStore,
      audit
    });
    expect(result.ingested).toBe(499);
    expect(result.skippedDuplicates).toBe(1);
    expect(audit.listSources()).toHaveLength(499);
  });

  it("ingests chat messages into local RAG", async () => {
    const audit = new SqliteAuditStore(":memory:");
    const vectorStore = new FallbackVectorStore();
    const result = await ingestChat({
      conversationId: "c1",
      messages: [
        {
          id: "m1",
          conversationId: "c1",
          participantHandle: "alice",
          direction: "inbound",
          text: "hello",
          timestamp: "2026-01-01T00:00:00.000Z"
        }
      ],
      embeddingProvider: new MockEmbeddingProvider(),
      vectorStore,
      audit
    });
    expect(result.ingested).toBe(1);
    expect(audit.listChatMessages("c1")).toHaveLength(1);
    expect(vectorStore.count()).toBeGreaterThan(0);
  });
});
