# Manual X/Twitter Smoke Checklist

Run this only after `npm run typecheck`, `npm run lint`, `npm test`, and `npm run test:e2e` pass.

1. Configure a dedicated automation profile directory. Do not use the default Chrome profile.
2. Start `npm run server` and verify it binds to `127.0.0.1`.
3. Open the dedicated Playwright browser profile and log into X/Twitter manually.
4. Ingest one target user's visible timeline.
5. Confirm no more than 500 posts are stored.
6. Generate a topic/viewpoint summary and inspect evidence ids.
7. Manually select one DM recipient before sending any first message.
8. Confirm auto-reply stays disabled until the recipient replies.
9. Run auto-reply in dry-run first.
10. Trigger an escalation case, such as asking for a human, and confirm no send occurs.
11. Clear chat data and verify message bodies and vector chunks are removed.

Do not add anti-detection plugins, stealth flags, or platform-limit bypass behavior.
