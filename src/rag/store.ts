import type { EvidenceRef, SourceType } from "../domain/types.js";

export interface VectorRecord {
  id: string;
  documentId: string;
  chunkId: string;
  sourceType: SourceType;
  text: string;
  embedding: number[];
  target?: string;
  conversationId?: string;
  timestamp?: string;
  url?: string;
  metadata?: Record<string, unknown>;
}

export interface VectorStoreHealth {
  ok: boolean;
  provider: string;
  message?: string;
}

export interface VectorStore {
  provider: string;
  health(): Promise<VectorStoreHealth>;
  upsert(records: VectorRecord[]): Promise<void>;
  search(queryEmbedding: number[], options?: { topK?: number; sourceType?: SourceType; target?: string; conversationId?: string }): Promise<EvidenceRef[]>;
  deleteByTarget(target: string): Promise<void>;
  deleteByConversation(conversationId: string): Promise<void>;
  clearAll(): Promise<void>;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let aMag = 0;
  let bMag = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    aMag += a[i] * a[i];
    bMag += b[i] * b[i];
  }
  if (aMag === 0 || bMag === 0) return 0;
  return dot / (Math.sqrt(aMag) * Math.sqrt(bMag));
}
