import { randomUUID } from "node:crypto";

const idPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;

export class SessionRegistry {
  #sessions = new Map();
  #now;
  #createId;

  constructor({ now = () => Date.now(), createId = randomUUID } = {}) {
    if (typeof now !== "function") throw new TypeError("Session clock must be a function");
    if (typeof createId !== "function") throw new TypeError("Session ID factory must be a function");
    this.#now = now;
    this.#createId = createId;
  }

  // Call only after an authentication provider has verified the player's identity.
  createFromVerifiedIdentity({ playerId, ttlMs } = {}) {
    if (typeof playerId !== "string" || !idPattern.test(playerId)) {
      throw new TypeError("A verified playerId is required");
    }
    if (!Number.isSafeInteger(ttlMs) || ttlMs < 1) {
      throw new RangeError("ttlMs must be a positive safe integer");
    }

    const createdAtMs = this.#now();
    if (!Number.isSafeInteger(createdAtMs) || createdAtMs < 0) {
      throw new RangeError("Session clock must return a non-negative safe integer");
    }
    const expiresAtMs = createdAtMs + ttlMs;
    if (!Number.isSafeInteger(expiresAtMs)) throw new RangeError("Session expiry exceeds safe integer range");

    const sessionId = this.#createId();
    if (typeof sessionId !== "string" || !idPattern.test(sessionId)) {
      throw new TypeError("Session ID factory returned an invalid ID");
    }
    if (this.#sessions.has(sessionId)) throw new Error("Session ID collision");

    this.#sessions.set(sessionId, Object.freeze({ playerId, createdAtMs, expiresAtMs }));
    return Object.freeze({ sessionId, playerId, createdAtMs, expiresAtMs });
  }

  getAuthenticatedContext(sessionId) {
    const session = this.#sessions.get(sessionId);
    if (!session) return null;
    const now = this.#now();
    if (!Number.isSafeInteger(now) || now < 0) throw new RangeError("Session clock must return a non-negative safe integer");
    if (now >= session.expiresAtMs) {
      this.#sessions.delete(sessionId);
      return null;
    }
    return Object.freeze({ playerId: session.playerId });
  }

  requireAuthenticatedContext(sessionId) {
    const context = this.getAuthenticatedContext(sessionId);
    if (!context) throw new Error("Authenticated session is missing or expired");
    return context;
  }

  revoke(sessionId) {
    return this.#sessions.delete(sessionId);
  }

  pruneExpired() {
    const now = this.#now();
    if (!Number.isSafeInteger(now) || now < 0) throw new RangeError("Session clock must return a non-negative safe integer");
    let removed = 0;
    for (const [sessionId, session] of this.#sessions) {
      if (now >= session.expiresAtMs) {
        this.#sessions.delete(sessionId);
        removed++;
      }
    }
    return removed;
  }

  get size() {
    return this.#sessions.size;
  }
}
