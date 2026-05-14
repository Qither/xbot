# Safety Boundaries

The system may automate only through a user-controlled local browser profile and only over content visible to that authenticated session.

Hard non-goals:

- No X/Twitter limit bypassing.
- No anti-detection or stealth behavior.
- No hidden-content collection.
- No mechanical burst messaging.
- No first outbound DM without manual recipient selection.

All message sends must go through `src/workflows/sendGate.ts`. A send must be blocked or escalated when recipient identity is wrong, thread identity is stale, no inbound reply has been recorded, RAG evidence is missing, confidence is low, cooldown is active, or the conversation involves human requests, sensitive information, money/contracts/commitments, abuse, disputes, or repeated unresolved turns.
