import type { ProviderKind, VectorStoreKind } from "../domain/types.js";

export type OpenAIWireApi = "responses" | "chat-completions";

export interface AppConfig {
  dataDir: string;
  browserProfileDir: string;
  postLimit: number;
  modelProvider: ProviderKind;
  embeddingProvider: ProviderKind;
  generationModel: string;
  embeddingModel: string;
  openaiBaseUrl: string;
  openaiApiKey?: string;
  openaiOrganizationId?: string;
  openaiProjectId?: string;
  openaiDisableResponseStorage: boolean;
  openaiExactUrl: boolean;
  openaiWireApi: OpenAIWireApi;
  openaiStream: boolean;
  localBaseUrl: string;
  localApiKey: string;
  localGenerationModel: string;
  localEmbeddingModel: string;
  localStream: boolean;
  vectorStore: VectorStoreKind;
  uiHost: string;
  uiPort: number;
  confidenceThreshold: number;
  cooldownMs: number;
  maxUnresolvedTurns: number;
}

export const DEFAULT_CONFIG: AppConfig = {
  dataDir: ".local/xbot",
  browserProfileDir: ".local/xbot/browser-profile",
  postLimit: 500,
  modelProvider: "mock",
  embeddingProvider: "mock",
  generationModel: "gpt-4.1-mini",
  embeddingModel: "text-embedding-3-small",
  openaiBaseUrl: "https://api.openai.com/v1",
  openaiDisableResponseStorage: true,
  openaiExactUrl: false,
  openaiWireApi: "responses",
  openaiStream: false,
  localBaseUrl: "http://127.0.0.1:11434/v1",
  localApiKey: "ollama",
  localGenerationModel: "llama3.1",
  localEmbeddingModel: "nomic-embed-text",
  localStream: false,
  vectorStore: "fallback",
  uiHost: "127.0.0.1",
  uiPort: 8787,
  confidenceThreshold: 0.7,
  cooldownMs: 30000,
  maxUnresolvedTurns: 3
};

export function parseNumber(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return Number.NaN;
  return parsed;
}

export function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

export function validateConfig(config: AppConfig): string[] {
  const errors: string[] = [];
  if (!config.browserProfileDir.trim()) errors.push("XBOT_BROWSER_PROFILE_DIR is required");
  if (!Number.isInteger(config.postLimit) || config.postLimit <= 0) {
    errors.push("XBOT_POST_LIMIT must be a positive integer");
  }
  if (config.postLimit > 500) errors.push("XBOT_POST_LIMIT must not exceed 500 in v1");
  if (!["openai", "openai-compatible", "mock"].includes(config.modelProvider)) {
    errors.push("XBOT_MODEL_PROVIDER must be openai, openai-compatible, or mock");
  }
  if (!["openai", "openai-compatible", "mock"].includes(config.embeddingProvider)) {
    errors.push("XBOT_EMBEDDING_PROVIDER must be openai, openai-compatible, or mock");
  }
  try {
    new URL(config.openaiBaseUrl);
  } catch {
    errors.push("OPENAI_BASE_URL must be a valid URL");
  }
  if (!["responses", "chat-completions"].includes(config.openaiWireApi)) {
    errors.push("OPENAI_WIRE_API must be responses or chat-completions");
  }
  if (!["lancedb", "fallback"].includes(config.vectorStore)) {
    errors.push("XBOT_VECTOR_STORE must be lancedb or fallback");
  }
  if (config.uiHost !== "127.0.0.1") {
    errors.push("XBOT_UI_HOST must be 127.0.0.1 in v1");
  }
  if (!Number.isInteger(config.uiPort) || config.uiPort <= 0 || config.uiPort > 65535) {
    errors.push("XBOT_UI_PORT must be a valid TCP port");
  }
  if (config.confidenceThreshold < 0 || config.confidenceThreshold > 1) {
    errors.push("XBOT_CONFIDENCE_THRESHOLD must be between 0 and 1");
  }
  if (config.cooldownMs < 0) errors.push("XBOT_COOLDOWN_MS must be non-negative");
  if (config.maxUnresolvedTurns < 1) errors.push("XBOT_MAX_UNRESOLVED_TURNS must be >= 1");
  if ((config.modelProvider === "openai" || config.embeddingProvider === "openai") && !config.openaiApiKey) {
    errors.push("OPENAI_API_KEY is required when XBOT_MODEL_PROVIDER or XBOT_EMBEDDING_PROVIDER is openai");
  }
  return errors;
}
