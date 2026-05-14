import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { SourceType } from "../domain/types.js";
import type { VectorRecord, VectorStore, VectorStoreHealth } from "./store.js";
import { cosineSimilarity } from "./store.js";

export class FallbackVectorStore implements VectorStore {
  provider = "fallback";
  private records = new Map<string, VectorRecord>();

  constructor(private readonly persistencePath?: string) {
    if (persistencePath && existsSync(persistencePath)) {
      const records = JSON.parse(readFileSync(persistencePath, "utf8")) as VectorRecord[];
      for (const record of records) this.records.set(record.id, record);
    }
  }

  async health(): Promise<VectorStoreHealth> {
    return {
      ok: true,
      provider: this.provider,
      message: this.persistencePath ? `persistent fallback vector store at ${this.persistencePath}` : "in-memory fallback vector store"
    };
  }

  async upsert(records: VectorRecord[]): Promise<void> {
    for (const record of records) this.records.set(record.id, record);
    this.persist();
  }

  async search(
    queryEmbedding: number[],
    options: { topK?: number; sourceType?: SourceType; target?: string; conversationId?: string } = {}
  ) {
    const topK = options.topK ?? 5;
    return [...this.records.values()]
      .filter((record) => (options.sourceType ? record.sourceType === options.sourceType : true))
      .filter((record) => (options.target ? record.target === options.target : true))
      .filter((record) => (options.conversationId ? record.conversationId === options.conversationId : true))
      .map((record) => ({ record, score: cosineSimilarity(queryEmbedding, record.embedding) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map(({ record, score }) => ({
        documentId: record.documentId,
        chunkId: record.chunkId,
        sourceType: record.sourceType,
        snippet: record.text.slice(0, 500),
        score,
        timestamp: record.timestamp,
        url: record.url
      }));
  }

  async deleteByTarget(target: string): Promise<void> {
    for (const [id, record] of this.records.entries()) {
      if (record.target === target) this.records.delete(id);
    }
    this.persist();
  }

  async deleteByConversation(conversationId: string): Promise<void> {
    for (const [id, record] of this.records.entries()) {
      if (record.conversationId === conversationId) this.records.delete(id);
    }
    this.persist();
  }

  async clearAll(): Promise<void> {
    this.records.clear();
    this.persist();
  }

  count(): number {
    return this.records.size;
  }

  private persist(): void {
    if (!this.persistencePath) return;
    mkdirSync(dirname(this.persistencePath), { recursive: true });
    writeFileSync(this.persistencePath, JSON.stringify([...this.records.values()], null, 2));
  }
}
