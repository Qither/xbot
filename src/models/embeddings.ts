import type { AppConfig } from "../config/schema.js";
import type { EmbeddingProvider, ModelProvider } from "../domain/types.js";
import { MockEmbeddingProvider, MockModelProvider } from "./mockProvider.js";
import { OpenAIEmbeddingProvider, OpenAIResponsesProvider } from "./openaiProvider.js";
import { OpenAICompatibleEmbeddingProvider, OpenAICompatibleProvider } from "./openaiCompatibleProvider.js";

export function createModelProvider(config: AppConfig): ModelProvider {
  if (config.modelProvider === "openai") {
    return new OpenAIResponsesProvider({
      apiKey: config.openaiApiKey ?? "",
      generationModel: config.generationModel,
      embeddingModel: config.embeddingModel,
      baseUrl: config.openaiBaseUrl,
      organizationId: config.openaiOrganizationId,
      projectId: config.openaiProjectId,
      disableResponseStorage: config.openaiDisableResponseStorage,
      exactUrl: config.openaiExactUrl,
      wireApi: config.openaiWireApi,
      stream: config.openaiStream
    });
  }
  if (config.modelProvider === "openai-compatible") {
    return new OpenAICompatibleProvider({
      baseUrl: config.localBaseUrl,
      apiKey: config.localApiKey,
      generationModel: config.localGenerationModel,
      embeddingModel: config.localEmbeddingModel,
      stream: config.localStream
    });
  }
  return new MockModelProvider();
}

export function createEmbeddingProvider(config: AppConfig): EmbeddingProvider {
  if (config.embeddingProvider === "openai") {
    return new OpenAIEmbeddingProvider({
      apiKey: config.openaiApiKey ?? "",
      generationModel: config.generationModel,
      embeddingModel: config.embeddingModel,
      baseUrl: config.openaiBaseUrl,
      organizationId: config.openaiOrganizationId,
      projectId: config.openaiProjectId,
      disableResponseStorage: config.openaiDisableResponseStorage,
      exactUrl: config.openaiExactUrl,
      wireApi: config.openaiWireApi,
      stream: config.openaiStream
    });
  }
  if (config.embeddingProvider === "openai-compatible") {
    return new OpenAICompatibleEmbeddingProvider({
      baseUrl: config.localBaseUrl,
      apiKey: config.localApiKey,
      generationModel: config.localGenerationModel,
      embeddingModel: config.localEmbeddingModel
    });
  }
  return new MockEmbeddingProvider();
}
