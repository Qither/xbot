export class CooldownRateLimiter {
  private lastSendAt = new Map<string, number>();

  constructor(private readonly cooldownMs: number) {}

  canSend(key: string, now: Date = new Date()): { allowed: boolean; retryAfterMs: number } {
    const last = this.lastSendAt.get(key);
    if (last === undefined) return { allowed: true, retryAfterMs: 0 };
    const elapsed = now.getTime() - last;
    if (elapsed >= this.cooldownMs) return { allowed: true, retryAfterMs: 0 };
    return { allowed: false, retryAfterMs: this.cooldownMs - elapsed };
  }

  recordSend(key: string, now: Date = new Date()): void {
    this.lastSendAt.set(key, now.getTime());
  }
}
