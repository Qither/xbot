import { createHash } from "node:crypto";
import type { EmbeddingProvider, GenerationRequest, GenerationResult, ModelProvider } from "../domain/types.js";

export class MockModelProvider implements ModelProvider {
  name = "mock";
  kind = "mock" as const;
  capabilities = { generation: true, embeddings: true, jsonMode: true, streaming: false };

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const text = request.prompt.includes("No retrieved chat evidence")
      ? "Insufficient evidence in indexed chat history."
      : `Mock response grounded in provided evidence.\n\n${request.prompt.slice(0, 240)}`;
    return {
      text,
      confidence: 0.9,
      provider: this.name,
      model: request.model ?? "mock-generation"
    };
  }
}

export class MockEmbeddingProvider implements EmbeddingProvider {
  name = "mock-embedding";
  kind = "mock" as const;
  dimensions = 16;

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const hash = createHash("sha256").update(text).digest();
      const vector: number[] = [];
      for (let i = 0; i < this.dimensions; i += 1) {
        vector.push((hash[i] - 128) / 128);
      }
      return vector;
    });
  }
}
