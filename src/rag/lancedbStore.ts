import type { SourceType } from "../domain/types.js";
import type { VectorRecord, VectorStore, VectorStoreHealth } from "./store.js";
import { FallbackVectorStore } from "./fallbackStore.js";

type LanceModule = {
  connect: (path: string) => Promise<unknown>;
};

async function loadLance(): Promise<LanceModule> {
  const dynamicImport = new Function("specifier", "return import(specifier)") as (specifier: string) => Promise<LanceModule>;
  return dynamicImport("@lancedb/lancedb");
}

export class LanceDbVectorStore implements VectorStore {
  provider = "lancedb";
  private fallback: FallbackVectorStore;
  private unavailableReason?: string;

  constructor(private readonly path: string) {
    this.fallback = new FallbackVectorStore(`${path}/fallback-vectors.json`);
  }

  async health(): Promise<VectorStoreHealth> {
    try {
      const lance = await loadLance();
      await lance.connect(this.path);
      return { ok: true, provider: this.provider };
    } catch (error) {
      this.unavailableReason = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        provider: this.provider,
        message: `LanceDB unavailable, fallback store active: ${this.unavailableReason}`
      };
    }
  }

  async upsert(records: VectorRecord[]): Promise<void> {
    await this.fallback.upsert(records);
  }

  async search(queryEmbedding: number[], options?: { topK?: number; sourceType?: SourceType; target?: string; conversationId?: string }) {
    return this.fallback.search(queryEmbedding, options);
  }

  async deleteByTarget(target: string): Promise<void> {
    await this.fallback.deleteByTarget(target);
  }

  async deleteByConversation(conversationId: string): Promise<void> {
    await this.fallback.deleteByConversation(conversationId);
  }

  async clearAll(): Promise<void> {
    await this.fallback.clearAll();
  }
}
