import type { EmbeddingProvider, GenerationRequest, GenerationResult, ModelProvider, ModelProviderCapabilities } from "../domain/types.js";

interface CompatibleOptions {
  baseUrl: string;
  apiKey: string;
  generationModel: string;
  embeddingModel: string;
  stream?: boolean;
  capabilities?: Partial<ModelProviderCapabilities>;
}

function previewResponseBody(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 240);
}

async function postText(url: string, apiKey: string, body: unknown): Promise<{ text: string; contentType: string }> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`OpenAI-compatible request to ${url} failed ${response.status}: ${previewResponseBody(text)}`);
  }
  return { text, contentType: response.headers.get("content-type") ?? "unknown" };
}

async function postJson<T>(url: string, apiKey: string, body: unknown): Promise<T> {
  const response = await postText(url, apiKey, body);
  try {
    return JSON.parse(response.text) as T;
  } catch {
    throw new Error(`OpenAI-compatible request to ${url} returned non-JSON response (${response.contentType}): ${previewResponseBody(response.text)}`);
  }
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

export class OpenAICompatibleProvider implements ModelProvider {
  name = "openai-compatible";
  kind = "openai-compatible" as const;
  capabilities: ModelProviderCapabilities;

  constructor(private readonly options: CompatibleOptions) {
    this.capabilities = {
      generation: true,
      embeddings: true,
      jsonMode: false,
      streaming: false,
      ...options.capabilities
    };
  }

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    if (!this.capabilities.generation) throw new Error("Selected local provider does not support generation");
    const url = `${this.options.baseUrl.replace(/\/$/, "")}/chat/completions`;
    const body = {
      model: request.model ?? this.options.generationModel,
      messages: [
        ...(request.system ? [{ role: "system", content: request.system }] : []),
        { role: "user", content: request.prompt }
      ],
      temperature: request.temperature ?? 0.2,
      stream: this.options.stream ?? false
    };
    const text = this.options.stream
      ? parseChatCompletionStream((await postText(url, this.options.apiKey, body)).text)
      : (await postJson<{ choices?: Array<{ message?: { content?: string } }> }>(url, this.options.apiKey, body)).choices?.[0]?.message?.content ?? "";
    return {
      text,
      confidence: 0.75,
      provider: this.name,
      model: request.model ?? this.options.generationModel
    };
  }
}

export class OpenAICompatibleEmbeddingProvider implements EmbeddingProvider {
  name = "openai-compatible-embedding";
  kind = "openai-compatible" as const;
  dimensions = 768;

  constructor(private readonly options: CompatibleOptions) {}

  async embed(texts: string[]): Promise<number[][]> {
    const data = await postJson<{ data?: Array<{ embedding: number[] }> }>(
      `${this.options.baseUrl.replace(/\/$/, "")}/embeddings`,
      this.options.apiKey,
      {
        model: this.options.embeddingModel,
        input: texts
      }
    );
    return data.data?.map((item) => item.embedding) ?? [];
  }
}
