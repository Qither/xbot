import type { SourceType } from "../domain/types.js";
import type { EmbeddingProvider } from "../domain/types.js";
import type { VectorStore } from "./store.js";

export async function retrieveEvidence(
  query: string,
  embeddingProvider: EmbeddingProvider,
  store: VectorStore,
  options: { topK?: number; sourceType?: SourceType; target?: string; conversationId?: string } = {}
) {
  const [embedding] = await embeddingProvider.embed([query]);
  return store.search(embedding, options);
}
