import type { EmbeddingProvider, GenerationRequest, GenerationResult, ModelProvider } from "../domain/types.js";
import type { OpenAIWireApi } from "../config/schema.js";

interface OpenAIProviderOptions {
  apiKey: string;
  generationModel: string;
  embeddingModel: string;
  baseUrl?: string;
  organizationId?: string;
  projectId?: string;
  disableResponseStorage?: boolean;
  exactUrl?: boolean;
  wireApi?: OpenAIWireApi;
  stream?: boolean;
}

function buildOpenAIHeaders(options: OpenAIProviderOptions): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${options.apiKey}`,
    "Content-Type": "application/json"
  };
  if (options.organizationId) headers["OpenAI-Organization"] = options.organizationId;
  if (options.projectId) headers["OpenAI-Project"] = options.projectId;
  return headers;
}

function joinOpenAIPath(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/$/, "")}${path}`;
}

function resolveOpenAIEndpoint(baseUrl: string, path: string, exactUrl: boolean | undefined): string {
  return exactUrl ? baseUrl : joinOpenAIPath(baseUrl, path);
}

function previewResponseBody(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 240);
}

async function postJson<T>(url: string, options: OpenAIProviderOptions, body: unknown): Promise<T> {
  const response = await postText(url, options, body);
  try {
    return JSON.parse(response.text) as T;
  } catch (error) {
    throw new Error(`OpenAI request to ${url} returned non-JSON response (${response.contentType}): ${previewResponseBody(response.text)}`);
  }
}

async function postText(url: string, options: OpenAIProviderOptions, body: unknown): Promise<{ text: string; contentType: string }> {
  const response = await fetch(url, {
    method: "POST",
    headers: buildOpenAIHeaders(options),
    body: JSON.stringify(body)
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`OpenAI request to ${url} failed ${response.status}: ${previewResponseBody(text)}`);
  }
  return { text, contentType: response.headers.get("content-type") ?? "unknown" };
}

function parseChatCompletionStream(text: string): string {
  let content = "";
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const payload = trimmed.slice("data:".length).trim();
    if (!payload || payload === "[DONE]") continue;
    const parsed = JSON.parse(payload) as {
      choices?: Array<{ delta?: { content?: string }; message?: { content?: string }; text?: string }>;
    };
    content += parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content ?? parsed.choices?.[0]?.text ?? "";
  }
  return content;
}

export class OpenAIResponsesProvider implements ModelProvider {
  name = "openai";
  kind = "openai" as const;
  capabilities = { generation: true, embeddings: true, jsonMode: true, streaming: false };
  private baseUrl: string;

  constructor(private readonly options: OpenAIProviderOptions) {
    this.baseUrl = options.baseUrl ?? "https://api.openai.com/v1";
  }

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    if (this.options.wireApi === "chat-completions") return this.generateChatCompletion(request);
    return this.generateResponse(request);
  }

  private async generateResponse(request: GenerationRequest): Promise<GenerationResult> {
    const body: Record<string, unknown> = {
      model: request.model ?? this.options.generationModel,
      instructions: request.system,
      input: request.prompt,
      temperature: request.temperature ?? 0.2,
      metadata: request.metadata
    };
    if (this.options.disableResponseStorage) body.store = false;

    const data = await postJson<{ output_text?: string; output?: Array<{ content?: Array<{ text?: string }> }> }>(
      resolveOpenAIEndpoint(this.baseUrl, "/responses", this.options.exactUrl),
      this.options,
      body
    );
    const text = data.output_text ?? data.output?.flatMap((item) => item.content ?? []).map((content) => content.text ?? "").join("\n") ?? "";
    return {
      text,
      confidence: 0.8,
      provider: this.name,
      model: request.model ?? this.options.generationModel,
      metadata: { endpoint: "responses" }
    };
  }

  private async generateChatCompletion(request: GenerationRequest): Promise<GenerationResult> {
    const body = {
      model: request.model ?? this.options.generationModel,
      messages: [
        ...(request.system ? [{ role: "system", content: request.system }] : []),
        { role: "user", content: request.prompt }
      ],
      temperature: request.temperature ?? 0.2,
      stream: this.options.stream ?? false,
      metadata: request.metadata
    };
    const endpoint = resolveOpenAIEndpoint(this.baseUrl, "/chat/completions", this.options.exactUrl);
    const text = this.options.stream
      ? parseChatCompletionStream((await postText(endpoint, this.options, body)).text)
      : (await postJson<{ choices?: Array<{ message?: { content?: string } }> }>(endpoint, this.options, body)).choices?.[0]?.message?.content ?? "";
    return {
      text,
      confidence: 0.8,
      provider: this.name,
      model: request.model ?? this.options.generationModel,
      metadata: { endpoint: "chat-completions" }
    };
  }
}

export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  name = "openai-embedding";
  kind = "openai" as const;
  dimensions = 1536;
  private baseUrl: string;

  constructor(private readonly options: OpenAIProviderOptions) {
    this.baseUrl = options.baseUrl ?? "https://api.openai.com/v1";
  }

  async embed(texts: string[]): Promise<number[][]> {
    const data = await postJson<{ data: Array<{ embedding: number[] }> }>(resolveOpenAIEndpoint(this.baseUrl, "/embeddings", this.options.exactUrl), this.options, {
      model: this.options.embeddingModel,
      input: texts
    });
    return data.data.map((item) => item.embedding);
  }
}
