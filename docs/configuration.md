# Configuration

Copy `.env.example` to `.env` and adjust values locally.

The CLI and local server automatically read `.env` from the current working directory. Shell environment variables still take precedence over `.env` values.

Important values:

- `XBOT_BROWSER_PROFILE_DIR`: dedicated Playwright profile directory. Never point this at a default Chrome user profile.
- `XBOT_POST_LIMIT`: defaults to `500` and must not exceed `500` in v1.
- `XBOT_MODEL_PROVIDER`: `mock`, `openai`, or `openai-compatible`.
- `XBOT_EMBEDDING_PROVIDER`: `mock`, `openai`, or `openai-compatible`. Defaults to the model provider when omitted. Use `mock` when your generation gateway does not expose `/embeddings`; this is enough for connectivity tests but not production-quality semantic retrieval.
- `OPENAI_BASE_URL`: base URL for the `openai` provider. Defaults to `https://api.openai.com/v1`; set it to a Responses-compatible gateway such as `http://localhost:8080` when your gateway exposes `/responses` at the root, or `http://localhost:8080/v1` when it exposes `/v1/responses`. `XBOT_OPENAI_BASE_URL` is also supported and takes precedence.
- `OPENAI_EXACT_URL`: defaults to `false`. Set to `true` when your gateway expects the configured `OPENAI_BASE_URL` to be used exactly, without appending `/responses` or `/embeddings`.
- `OPENAI_WIRE_API`: `responses` or `chat-completions`. Use `chat-completions` for gateways that expect `/v1/chat/completions` with `messages`.
- `OPENAI_STREAM`: defaults to `false`. Set to `true` with `OPENAI_WIRE_API=chat-completions` when your gateway returns `text/event-stream`.
- `OPENAI_API_KEY`: official API key for the selected OpenAI project. ChatGPT web login cookies are not used for API calls.
- `OPENAI_PROJECT_ID`: optional project id. When set, OpenAI API requests include the `OpenAI-Project` header.
- `OPENAI_ORGANIZATION_ID`: optional organization id. Use this when your key can access multiple organizations or legacy project routing needs an explicit org.
- `OPENAI_DISABLE_RESPONSE_STORAGE`: defaults to `true`; OpenAI Responses requests include `store: false`. Set to `false` only for a compatible gateway that rejects this field.
- `XBOT_VECTOR_STORE`: `fallback` for a persistent local JSON vector store or `lancedb` when the optional LanceDB package is available. If LanceDB is unavailable, the adapter reports that through health checks and uses the persistent fallback file.
- `XBOT_LOCAL_STREAM`: set to `true` when `XBOT_MODEL_PROVIDER=openai-compatible` and your gateway returns `text/event-stream` chunks from `/chat/completions`.
- `XBOT_UI_HOST`: must stay `127.0.0.1` in v1.

Local data, browser profiles, traces, screenshots, logs, and databases are gitignored.

The local server prints the session token and CSRF token to the startup console. Write endpoints require those headers and the app does not expose a token-discovery HTTP route.

To verify model gateway connectivity without relying on indexed RAG data:

```bash
npm run cli -- model-health
```
