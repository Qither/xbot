import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_CONFIG, parseBoolean, parseNumber, validateConfig, type AppConfig, type OpenAIWireApi } from "./schema.js";
import type { ProviderKind, VectorStoreKind } from "../domain/types.js";

function parseDotEnv(text: string): NodeJS.ProcessEnv {
  const parsed: NodeJS.ProcessEnv = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator <= 0) continue;
    const key = line.slice(0, separator).trim();
    const rawValue = line.slice(separator + 1).trim();
    parsed[key] = rawValue.replace(/^(['"])(.*)\1$/, "$2");
  }
  return parsed;
}

export function loadDotEnv(path = join(process.cwd(), ".env")): NodeJS.ProcessEnv {
  if (!existsSync(path)) return {};
  return parseDotEnv(readFileSync(path, "utf8"));
}

function resolveEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  if (env !== process.env) return env;
  return { ...loadDotEnv(), ...env };
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const resolvedEnv = resolveEnv(env);
  const config: AppConfig = {
    dataDir: resolvedEnv.XBOT_DATA_DIR ?? DEFAULT_CONFIG.dataDir,
    browserProfileDir: resolvedEnv.XBOT_BROWSER_PROFILE_DIR ?? DEFAULT_CONFIG.browserProfileDir,
    postLimit: parseNumber(resolvedEnv.XBOT_POST_LIMIT, DEFAULT_CONFIG.postLimit),
    modelProvider: (resolvedEnv.XBOT_MODEL_PROVIDER ?? DEFAULT_CONFIG.modelProvider).toLowerCase() as ProviderKind,
    embeddingProvider: (resolvedEnv.XBOT_EMBEDDING_PROVIDER ?? resolvedEnv.XBOT_MODEL_PROVIDER ?? DEFAULT_CONFIG.embeddingProvider).toLowerCase() as ProviderKind,
    generationModel: resolvedEnv.XBOT_GENERATION_MODEL ?? DEFAULT_CONFIG.generationModel,
    embeddingModel: resolvedEnv.XBOT_EMBEDDING_MODEL ?? DEFAULT_CONFIG.embeddingModel,
    openaiBaseUrl: resolvedEnv.XBOT_OPENAI_BASE_URL ?? resolvedEnv.OPENAI_BASE_URL ?? DEFAULT_CONFIG.openaiBaseUrl,
    openaiApiKey: resolvedEnv.OPENAI_API_KEY,
    openaiOrganizationId: resolvedEnv.OPENAI_ORGANIZATION_ID,
    openaiProjectId: resolvedEnv.OPENAI_PROJECT_ID,
    openaiDisableResponseStorage: parseBoolean(resolvedEnv.OPENAI_DISABLE_RESPONSE_STORAGE, DEFAULT_CONFIG.openaiDisableResponseStorage),
    openaiExactUrl: parseBoolean(resolvedEnv.XBOT_OPENAI_EXACT_URL ?? resolvedEnv.OPENAI_EXACT_URL, DEFAULT_CONFIG.openaiExactUrl),
    openaiWireApi: (resolvedEnv.XBOT_OPENAI_WIRE_API ?? resolvedEnv.OPENAI_WIRE_API ?? DEFAULT_CONFIG.openaiWireApi).toLowerCase() as OpenAIWireApi,
    openaiStream: parseBoolean(resolvedEnv.XBOT_OPENAI_STREAM ?? resolvedEnv.OPENAI_STREAM, DEFAULT_CONFIG.openaiStream),
    localBaseUrl: resolvedEnv.XBOT_LOCAL_BASE_URL ?? DEFAULT_CONFIG.localBaseUrl,
    localApiKey: resolvedEnv.XBOT_LOCAL_API_KEY ?? DEFAULT_CONFIG.localApiKey,
    localGenerationModel: resolvedEnv.XBOT_LOCAL_GENERATION_MODEL ?? DEFAULT_CONFIG.localGenerationModel,
    localEmbeddingModel: resolvedEnv.XBOT_LOCAL_EMBEDDING_MODEL ?? DEFAULT_CONFIG.localEmbeddingModel,
    localStream: parseBoolean(resolvedEnv.XBOT_LOCAL_STREAM, DEFAULT_CONFIG.localStream),
    vectorStore: (resolvedEnv.XBOT_VECTOR_STORE ?? DEFAULT_CONFIG.vectorStore).toLowerCase() as VectorStoreKind,
    uiHost: resolvedEnv.XBOT_UI_HOST ?? DEFAULT_CONFIG.uiHost,
    uiPort: parseNumber(resolvedEnv.XBOT_UI_PORT, DEFAULT_CONFIG.uiPort),
    confidenceThreshold: parseNumber(resolvedEnv.XBOT_CONFIDENCE_THRESHOLD, DEFAULT_CONFIG.confidenceThreshold),
    cooldownMs: parseNumber(resolvedEnv.XBOT_COOLDOWN_MS, DEFAULT_CONFIG.cooldownMs),
    maxUnresolvedTurns: parseNumber(resolvedEnv.XBOT_MAX_UNRESOLVED_TURNS, DEFAULT_CONFIG.maxUnresolvedTurns)
  };
  const errors = validateConfig(config);
  if (errors.length > 0) {
    throw new Error(`Invalid configuration:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  }
  return config;
}
