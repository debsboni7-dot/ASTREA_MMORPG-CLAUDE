import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { PostgresSessionRegistry } from "../src/server/postgres-session-registry.js";

function createPool() {
  const rows = new Map();
  const calls = [];
  return {
    rows,
    calls,
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (/^SELECT 1 AS astrea_sessions_ready/.test(sql.trim())) {
        return { rowCount: 1, rows: [{ astrea_sessions_ready: 1 }] };
      }
      if (/^INSERT INTO astrea_player_sessions/.test(sql.trim())) {
        const [hash, playerId, createdAtMs, expiresAtMs] = values;
        if (rows.has(hash)) {
          const error = new Error("duplicate session");
          error.code = "23505";
          throw error;
        }
        rows.set(hash, { player_id: playerId, created_at_ms: createdAtMs, expires_at_ms: expiresAtMs });
        return { rowCount: 1, rows: [] };
      }
      if (/^SELECT player_id/.test(sql.trim())) {
        const [hash, now] = values;
        const row = rows.get(hash);
        return { rowCount: row && row.expires_at_ms > now ? 1 : 0, rows: row && row.expires_at_ms > now ? [{ player_id: row.player_id }] : [] };
      }
      if (/^DELETE FROM astrea_player_sessions WHERE session_token_hash/.test(sql.trim())) {
        const [hash] = values;
        const existed = rows.delete(hash);
        return { rowCount: existed ? 1 : 0, rows: [] };
      }
      if (/^DELETE FROM astrea_player_sessions WHERE expires_at_ms/.test(sql.trim())) {
        const [now] = values;
        let count = 0;
        for (const [hash, row] of rows) {
          if (row.expires_at_ms <= now) {
            rows.delete(hash);
            count++;
          }
        }
        return { rowCount: count, rows: [] };
      }
      throw new Error("Unexpected SQL: " + sql);
    }
  };
}

test("PostgreSQL session registry stores only token hashes and supports shared lookup and revocation", async () => {
  let now = 1_000;
  const pool = createPool();
  const registry = new PostgresSessionRegistry({
    pool,
    now: () => now,
    createId: () => "astrea-session-001"
  });
  assert.equal(await registry.initialize(), true);
  const session = await registry.createFromVerifiedIdentity({ playerId: "player-1", ttlMs: 5_000 });
  const expectedHash = createHash("sha256").update(session.sessionId).digest("hex");
  assert.equal(pool.rows.has(expectedHash), true);
  assert.equal(pool.rows.has(session.sessionId), false);
  assert.deepEqual(pool.rows.get(expectedHash), {
    player_id: "player-1", created_at_ms: 1_000, expires_at_ms: 6_000
  });
  assert.deepEqual(await registry.getAuthenticatedContext(session.sessionId), { playerId: "player-1" });

  now = 6_000;
  assert.equal(await registry.getAuthenticatedContext(session.sessionId), null);
  assert.equal(await registry.pruneExpired(), 1);

  const second = await registry.createFromVerifiedIdentity({ playerId: "player-2", ttlMs: 5_000 });
  assert.deepEqual(await registry.getAuthenticatedContext(second.sessionId), { playerId: "player-2" });
  assert.equal(await registry.revoke(second.sessionId), true);
  assert.equal(await registry.getAuthenticatedContext(second.sessionId), null);
  assert.equal(await registry.revoke(second.sessionId), false);
});

test("PostgreSQL session registry validates identity, lifetime and token input", async () => {
  const registry = new PostgresSessionRegistry({ pool: createPool(), createId: () => "session-1" });
  await assert.rejects(registry.createFromVerifiedIdentity({ playerId: "", ttlMs: 1 }), /verified playerId/);
  await assert.rejects(registry.createFromVerifiedIdentity({ playerId: "player-1", ttlMs: 3_600_001 }), /1 hour/);
  assert.equal(await registry.getAuthenticatedContext(""), null);
  assert.equal(await registry.getAuthenticatedContext("x".repeat(97)), null);
  assert.equal(await registry.revoke(""), false);
});
