import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig, loadDotEnv } from "../../src/config/load.js";

describe("configuration", () => {
  it("loads safe local defaults", () => {
    const config = loadConfig({});
    expect(config.postLimit).toBe(500);
    expect(config.uiHost).toBe("127.0.0.1");
    expect(config.browserProfileDir).toContain("browser-profile");
    expect(config.modelProvider).toBe("mock");
    expect(config.embeddingProvider).toBe("mock");
    expect(config.openaiBaseUrl).toBe("https://api.openai.com/v1");
    expect(config.openaiDisableResponseStorage).toBe(true);
    expect(config.openaiExactUrl).toBe(false);
    expect(config.openaiWireApi).toBe("responses");
    expect(config.openaiStream).toBe(false);
    expect(config.localStream).toBe(false);
  });

  it("loads OpenAI-compatible streaming mode", () => {
    const config = loadConfig({
      XBOT_MODEL_PROVIDER: "openai-compatible",
      XBOT_EMBEDDING_PROVIDER: "mock",
      XBOT_LOCAL_BASE_URL: "http://localhost:8080/v1",
      XBOT_LOCAL_API_KEY: "sk-test",
      XBOT_LOCAL_GENERATION_MODEL: "gpt-5.5",
      XBOT_LOCAL_STREAM: "true"
    });
    expect(config.localBaseUrl).toBe("http://localhost:8080/v1");
    expect(config.localGenerationModel).toBe("gpt-5.5");
    expect(config.localStream).toBe(true);
  });

  it("rejects post limits above v1 cap", () => {
    expect(() => loadConfig({ XBOT_POST_LIMIT: "501" })).toThrow(/must not exceed 500/);
  });

  it("rejects non-local UI binding", () => {
    expect(() => loadConfig({ XBOT_UI_HOST: "0.0.0.0" })).toThrow(/127\.0\.0\.1/);
  });

  it("requires OpenAI API key when OpenAI provider is selected", () => {
    expect(() => loadConfig({ XBOT_MODEL_PROVIDER: "openai" })).toThrow(/OPENAI_API_KEY/);
  });

  it("loads optional OpenAI project routing values", () => {
    const config = loadConfig({
      XBOT_MODEL_PROVIDER: "openai",
      OPENAI_API_KEY: "sk-test",
      OPENAI_BASE_URL: "http://localhost:8080",
      OPENAI_ORGANIZATION_ID: "org_test",
      OPENAI_PROJECT_ID: "proj_test",
      OPENAI_DISABLE_RESPONSE_STORAGE: "false",
      OPENAI_EXACT_URL: "true",
      OPENAI_WIRE_API: "chat-completions",
      OPENAI_STREAM: "true"
    });
    expect(config.openaiBaseUrl).toBe("http://localhost:8080");
    expect(config.embeddingProvider).toBe("openai");
    expect(config.openaiOrganizationId).toBe("org_test");
    expect(config.openaiProjectId).toBe("proj_test");
    expect(config.openaiDisableResponseStorage).toBe(false);
    expect(config.openaiExactUrl).toBe(true);
    expect(config.openaiWireApi).toBe("chat-completions");
    expect(config.openaiStream).toBe(true);
  });

  it("normalizes case-insensitive provider names", () => {
    const config = loadConfig({
      XBOT_MODEL_PROVIDER: "OpenAI",
      XBOT_EMBEDDING_PROVIDER: "Mock",
      OPENAI_API_KEY: "sk-test",
      XBOT_VECTOR_STORE: "Fallback"
    });
    expect(config.modelProvider).toBe("openai");
    expect(config.embeddingProvider).toBe("mock");
    expect(config.vectorStore).toBe("fallback");
  });

  it("allows OpenAI generation with mock embeddings when the gateway has no embedding endpoint", () => {
    const config = loadConfig({
      XBOT_MODEL_PROVIDER: "openai",
      XBOT_EMBEDDING_PROVIDER: "mock",
      OPENAI_API_KEY: "sk-test"
    });
    expect(config.modelProvider).toBe("openai");
    expect(config.embeddingProvider).toBe("mock");
  });

  it("supports xbot-scoped OpenAI base URL override", () => {
    const config = loadConfig({
      XBOT_MODEL_PROVIDER: "openai",
      OPENAI_API_KEY: "sk-test",
      OPENAI_BASE_URL: "https://api.openai.com/v1",
      XBOT_OPENAI_BASE_URL: "http://localhost:8080"
    });
    expect(config.openaiBaseUrl).toBe("http://localhost:8080");
  });

  it("parses .env files without requiring a shell-specific loader", () => {
    const dir = mkdtempSync(join(tmpdir(), "xbot-env-"));
    try {
      const path = join(dir, ".env");
      writeFileSync(
        path,
        [
          "# comment",
          "XBOT_MODEL_PROVIDER=openai",
          "XBOT_EMBEDDING_PROVIDER=mock",
          "XBOT_GENERATION_MODEL='gpt-5.5'",
          'OPENAI_BASE_URL="http://localhost:8080/v1"',
          "OPENAI_API_KEY=sk-test",
          "OPENAI_WIRE_API=chat-completions",
          "OPENAI_STREAM=true"
        ].join("\n")
      );
      const config = loadConfig(loadDotEnv(path));
      expect(config.modelProvider).toBe("openai");
      expect(config.embeddingProvider).toBe("mock");
      expect(config.generationModel).toBe("gpt-5.5");
      expect(config.openaiBaseUrl).toBe("http://localhost:8080/v1");
      expect(config.openaiWireApi).toBe("chat-completions");
      expect(config.openaiStream).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
