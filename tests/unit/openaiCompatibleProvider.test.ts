import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenAICompatibleProvider } from "../../src/models/openaiCompatibleProvider.js";

describe("OpenAI-compatible provider", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends chat completions requests with messages and stream=false by default", async () => {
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

    const provider = new OpenAICompatibleProvider({
      baseUrl: "http://localhost:8080/v1",
      apiKey: "sk-test",
      generationModel: "gpt-5.5",
      embeddingModel: "unused"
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

  it("parses streaming chat completion SSE chunks", async () => {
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

    const provider = new OpenAICompatibleProvider({
      baseUrl: "http://localhost:8080/v1",
      apiKey: "sk-test",
      generationModel: "gpt-5.5",
      embeddingModel: "unused",
      stream: true
    });

    const result = await provider.generate({ prompt: "Hello" });

    expect(requestBody?.stream).toBe(true);
    expect(result.text).toBe("hello");
  });
});
