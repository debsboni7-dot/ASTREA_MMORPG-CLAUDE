import { createHash, randomUUID } from "node:crypto";

const idPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;
const tokenHash = token => createHash("sha256").update(token, "utf8").digest("hex");

/**
 * Shared PostgreSQL-backed ASTREA session registry.
 * Only SHA-256 hashes of bearer tokens are stored in the database.
 * All methods are asynchronous so multiple runtime instances can share
 * revocation and expiry state through the same transactional database.
 */
export class PostgresSessionRegistry {
  #pool;
  #now;
  #createId;
  #initialized = false;

  constructor({ pool, now = () => Date.now(), createId = randomUUID } = {}) {
    if (!pool || typeof pool.query !== "function") {
      throw new TypeError("A PostgreSQL-compatible query pool is required");
    }
    if (typeof now !== "function" || typeof createId !== "function") {
      throw new TypeError("Session clock and ID factory must be functions");
    }
    this.#pool = pool;
    this.#now = now;
    this.#createId = createId;
  }

  async initialize() {
    await this.#pool.query("SELECT 1 AS astrea_sessions_ready");
    this.#initialized = true;
    return true;
  }

  #nowMs() {
    const value = this.#now();
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError("Session clock must return a non-negative safe integer");
    }
    return value;
  }

  async createFromVerifiedIdentity({ playerId, ttlMs } = {}) {
    if (typeof playerId !== "string" || !idPattern.test(playerId)) {
      throw new TypeError("A verified playerId is required");
    }
    if (!Number.isSafeInteger(ttlMs) || ttlMs < 1 || ttlMs > 60 * 60 * 1000) {
      throw new RangeError("ttlMs must be between 1 ms and 1 hour");
    }
    const createdAtMs = this.#nowMs();
    const expiresAtMs = createdAtMs + ttlMs;
    if (!Number.isSafeInteger(expiresAtMs)) throw new RangeError("Session expiry exceeds safe integer range");
    const sessionId = this.#createId();
    if (typeof sessionId !== "string" || !idPattern.test(sessionId)) {
      throw new TypeError("Session ID factory returned an invalid ID");
    }
    await this.#pool.query(
      `INSERT INTO astrea_player_sessions (session_token_hash, player_id, created_at_ms, expires_at_ms)
       VALUES ($1, $2, $3, $4)`,
      [tokenHash(sessionId), playerId, createdAtMs, expiresAtMs]
    );
    return Object.freeze({ sessionId, playerId, createdAtMs, expiresAtMs });
  }

  async getAuthenticatedContext(sessionId) {
    if (typeof sessionId !== "string" || sessionId.length < 1 || sessionId.length > 96) return null;
    const result = await this.#pool.query(
      `SELECT player_id
       FROM astrea_player_sessions
       WHERE session_token_hash = $1 AND expires_at_ms > $2`,
      [tokenHash(sessionId), this.#nowMs()]
    );
    const playerId = result.rows?.[0]?.player_id;
    return typeof playerId === "string" && idPattern.test(playerId)
      ? Object.freeze({ playerId })
      : null;
  }

  async requireAuthenticatedContext(sessionId) {
    const context = await this.getAuthenticatedContext(sessionId);
    if (!context) throw new Error("Authenticated session is missing or expired");
    return context;
  }

  async revoke(sessionId) {
    if (typeof sessionId !== "string" || sessionId.length < 1 || sessionId.length > 96) return false;
    const result = await this.#pool.query(
      "DELETE FROM astrea_player_sessions WHERE session_token_hash = $1 RETURNING session_token_hash",
      [tokenHash(sessionId)]
    );
    return (result.rowCount ?? result.rows?.length ?? 0) > 0;
  }

  async pruneExpired() {
    const result = await this.#pool.query(
      "DELETE FROM astrea_player_sessions WHERE expires_at_ms <= $1",
      [this.#nowMs()]
    );
    return result.rowCount ?? 0;
  }

  get initialized() { return this.#initialized; }
}
