import { createHash } from "node:crypto";
import type { SourceDocument } from "../domain/types.js";
import type { VectorRecord } from "./store.js";

export interface TextChunk {
  documentId: string;
  chunkId: string;
  text: string;
  index: number;
}

export function stableHash(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function chunkText(documentId: string, text: string, maxChars = 900): TextChunk[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  const chunks: TextChunk[] = [];
  for (let start = 0, index = 0; start < normalized.length; start += maxChars, index += 1) {
    const chunkTextValue = normalized.slice(start, start + maxChars);
    chunks.push({
      documentId,
      chunkId: `${documentId}:${index}:${stableHash(chunkTextValue).slice(0, 12)}`,
      text: chunkTextValue,
      index
    });
  }
  return chunks;
}

export function chunksToVectorRecords(document: SourceDocument, embeddings: number[][]): VectorRecord[] {
  const chunks = chunkText(document.id, document.text);
  return chunks.map((chunk, index) => ({
    id: chunk.chunkId,
    documentId: document.id,
    chunkId: chunk.chunkId,
    sourceType: document.sourceType,
    text: chunk.text,
    embedding: embeddings[index] ?? [],
    target: document.target,
    conversationId: document.sourceType === "chat" ? document.target : undefined,
    timestamp: document.timestamp,
    url: document.url,
    metadata: document.metadata
  }));
}
