import type { AppConfig } from "../config/schema.js";
import type { VectorStore } from "./store.js";
import { FallbackVectorStore } from "./fallbackStore.js";
import { LanceDbVectorStore } from "./lancedbStore.js";

export function createVectorStore(config: AppConfig): VectorStore {
  if (config.vectorStore === "lancedb") return new LanceDbVectorStore(`${config.dataDir}/vectors`);
  return new FallbackVectorStore(`${config.dataDir}/vectors-fallback.json`);
}
