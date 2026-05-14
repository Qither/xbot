import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chunkText } from "../../src/rag/chunker.js";
import { FallbackVectorStore } from "../../src/rag/fallbackStore.js";
import { MockEmbeddingProvider, MockModelProvider } from "../../src/models/mockProvider.js";
import { retrieveEvidence } from "../../src/rag/retriever.js";
import { answerChatQuestion, buildChatQuestionPrompt } from "../../src/rag/summarizer.js";

describe("RAG utilities", () => {
  it("creates stable chunk ids", () => {
    expect(chunkText("doc", "hello world")).toEqual(chunkText("doc", "hello world"));
  });

  it("searches fallback vector records", async () => {
    const embedder = new MockEmbeddingProvider();
    const store = new FallbackVectorStore();
    const [embedding] = await embedder.embed(["hello world"]);
    await store.upsert([
      {
        id: "chunk-1",
        documentId: "doc-1",
        chunkId: "chunk-1",
        sourceType: "post",
        text: "hello world",
        embedding,
        target: "alice"
      }
    ]);
    const evidence = await retrieveEvidence("hello", embedder, store, { sourceType: "post", target: "alice" });
    expect(evidence[0]?.chunkId).toBe("chunk-1");
  });

  it("persists fallback vector records when a path is supplied", async () => {
    const dir = mkdtempSync(join(tmpdir(), "xbot-vector-"));
    try {
      const path = join(dir, "vectors.json");
      const embedder = new MockEmbeddingProvider();
      const [embedding] = await embedder.embed(["persistent context"]);
      const first = new FallbackVectorStore(path);
      await first.upsert([
        {
          id: "chunk-1",
          documentId: "doc-1",
          chunkId: "chunk-1",
          sourceType: "chat",
          text: "persistent context",
          embedding,
          conversationId: "conv-1"
        }
      ]);
      const second = new FallbackVectorStore(path);
      const evidence = await second.search(embedding, { sourceType: "chat", conversationId: "conv-1" });
      expect(evidence[0]?.chunkId).toBe("chunk-1");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses chat answers without evidence", async () => {
    expect(buildChatQuestionPrompt("What happened?", [])).toContain("No retrieved chat evidence");
    await expect(answerChatQuestion("What happened?", [], new MockModelProvider())).resolves.toMatch(/Insufficient evidence/);
  });
});
