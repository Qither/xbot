import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenAIEmbeddingProvider, OpenAIResponsesProvider } from "../../src/models/openaiProvider.js";

describe("OpenAI provider", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("routes Responses requests to the configured OpenAI organization and project", async () => {
    let headers: HeadersInit | undefined;
    let requestUrl = "";
    let requestBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        requestUrl = String(_url);
        headers = init?.headers;
        requestBody = JSON.parse(String(init?.body));
        return new Response(JSON.stringify({ output_text: "ok" }), { status: 200 });
      })
    );

    const provider = new OpenAIResponsesProvider({
      apiKey: "sk-test",
      generationModel: "gpt-test",
      embeddingModel: "embed-test",
      baseUrl: "http://localhost:8080",
      organizationId: "org_test",
      projectId: "proj_test",
      disableResponseStorage: true
    });

    await provider.generate({ prompt: "Summarize", system: "Use evidence only." });

    expect(headers).toMatchObject({
      Authorization: "Bearer sk-test",
      "OpenAI-Organization": "org_test",
      "OpenAI-Project": "proj_test"
    });
    expect(requestUrl).toBe("http://localhost:8080/responses");
    expect(requestBody?.store).toBe(false);
  });

  it("routes embedding requests to the configured OpenAI organization and project", async () => {
    let headers: HeadersInit | undefined;
    let requestUrl = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        requestUrl = String(_url);
        headers = init?.headers;
        return new Response(JSON.stringify({ data: [{ embedding: [0.1, 0.2] }] }), { status: 200 });
      })
    );

    const provider = new OpenAIEmbeddingProvider({
      apiKey: "sk-test",
      generationModel: "gpt-test",
      embeddingModel: "embed-test",
      baseUrl: "http://localhost:8080/",
      organizationId: "org_test",
      projectId: "proj_test"
    });

    await provider.embed(["hello"]);

    expect(headers).toMatchObject({
      Authorization: "Bearer sk-test",
      "OpenAI-Organization": "org_test",
      "OpenAI-Project": "proj_test"
    });
    expect(requestUrl).toBe("http://localhost:8080/embeddings");
  });

  it("uses the configured URL exactly when exactUrl is enabled for Responses", async () => {
    let requestUrl = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL | Request) => {
        requestUrl = String(_url);
        return new Response(JSON.stringify({ output_text: "ok" }), { status: 200 });
      })
    );

    const provider = new OpenAIResponsesProvider({
      apiKey: "sk-test",
      generationModel: "gpt-test",
      embeddingModel: "embed-test",
      baseUrl: "http://localhost:8080",
      exactUrl: true
    });

    await provider.generate({ prompt: "hello" });

    expect(requestUrl).toBe("http://localhost:8080");
  });

  it("uses the configured URL exactly when exactUrl is enabled for embeddings", async () => {
    let requestUrl = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL | Request) => {
        requestUrl = String(_url);
        return new Response(JSON.stringify({ data: [{ embedding: [0.1, 0.2] }] }), { status: 200 });
      })
    );

    const provider = new OpenAIEmbeddingProvider({
      apiKey: "sk-test",
      generationModel: "gpt-test",
      embeddingModel: "embed-test",
      baseUrl: "http://localhost:8080",
      exactUrl: true
    });

    await provider.embed(["hello"]);

    expect(requestUrl).toBe("http://localhost:8080");
  });

  it("routes OpenAI provider chat-completions requests through OpenAI settings", async () => {
    let requestUrl = "";
    let requestBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        requestUrl = String(_url);
        requestBody = JSON.parse(String(init?.body));
        return new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), { status: 200 });
      })
    );

    const provider = new OpenAIResponsesProvider({
      apiKey: "sk-test",
      generationModel: "gpt-5.5",
      embeddingModel: "embed-test",
      baseUrl: "http://localhost:8080/v1",
      wireApi: "chat-completions"
    });

    const result = await provider.generate({ prompt: "Hello" });

    expect(requestUrl).toBe("http://localhost:8080/v1/chat/completions");
    expect(requestBody).toMatchObject({
      model: "gpt-5.5",
      messages: [{ role: "user", content: "Hello" }],
      stream: false
    });
    expect(result.text).toBe("ok");
  });

  it("parses OpenAI provider streaming chat-completions chunks", async () => {
    let requestBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        requestBody = JSON.parse(String(init?.body));
        return new Response(
          ['data: {"choices":[{"delta":{"content":"hel"}}]}', 'data: {"choices":[{"delta":{"content":"lo"}}]}', "data: [DONE]"].join(
            "\n\n"
          ),
          { status: 200, headers: { "content-type": "text/event-stream" } }
        );
      })
    );

    const provider = new OpenAIResponsesProvider({
      apiKey: "sk-test",
      generationModel: "gpt-5.5",
      embeddingModel: "embed-test",
      baseUrl: "http://localhost:8080/v1",
      wireApi: "chat-completions",
      stream: true
    });

    const result = await provider.generate({ prompt: "Hello" });

    expect(requestBody?.stream).toBe(true);
    expect(result.text).toBe("hello");
  });

  it("reports the endpoint when a gateway returns HTML instead of JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<!doctype html><html>wrong service</html>", { status: 200, headers: { "content-type": "text/html" } }))
    );

    const provider = new OpenAIEmbeddingProvider({
      apiKey: "sk-test",
      generationModel: "gpt-test",
      embeddingModel: "embed-test",
      baseUrl: "http://localhost:8080"
    });

    await expect(provider.embed(["hello"])).rejects.toThrow(
      "OpenAI request to http://localhost:8080/embeddings returned non-JSON response (text/html)"
    );
  });
});
