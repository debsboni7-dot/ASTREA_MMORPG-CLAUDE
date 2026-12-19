import test from "node:test";
import assert from "node:assert/strict";
import { PostgresWorldShardRegistry } from "../src/server/postgres-world-shard-registry.js";

function createPool() {
  const shards = new Map();
  const calls = [];
  let databaseNow = 10_000;
  return {
    shards,
    calls,
    setNow(value) { databaseNow = value; },
    async query(sql, values = []) {
      calls.push({ sql, values });
      const query = sql.trim();
      if (query.startsWith("SELECT 1 AS astrea_shards_ready")) {
        return { rowCount: 1, rows: [{ astrea_shards_ready: 1 }] };
      }
      if (query.startsWith("INSERT INTO astrea_world_shard_leases")) {
        const [shardId, worldId, instanceId, leaseMs] = values;
        const expiresAt = databaseNow + leaseMs;
        const existing = shards.get(shardId);
        if (!existing) {
          const row = { shard_id: shardId, world_id: worldId, owner_instance_id: instanceId, lease_expires_at_ms: expiresAt, fencing_token: "1" };
          shards.set(shardId, row);
          return { rowCount: 1, rows: [{ ...row }] };
        }
        if (existing.world_id !== worldId || existing.lease_expires_at_ms > databaseNow) {
          return { rowCount: 0, rows: [] };
        }
        existing.owner_instance_id = instanceId;
        existing.lease_expires_at_ms = expiresAt;
        existing.fencing_token = String(BigInt(existing.fencing_token) + 1n);
        return { rowCount: 1, rows: [{ ...existing }] };
      }
      if (query.startsWith("UPDATE astrea_world_shard_leases") && query.includes("SET lease_expires_at_ms")) {
        const [shardId, worldId, instanceId, token, leaseMs] = values;
        const expiresAt = databaseNow + leaseMs;
        const row = shards.get(shardId);
        if (!row || row.world_id !== worldId || row.owner_instance_id !== instanceId ||
            row.fencing_token !== String(token) || row.lease_expires_at_ms <= databaseNow) {
          return { rowCount: 0, rows: [] };
        }
        row.lease_expires_at_ms = expiresAt;
        return { rowCount: 1, rows: [{ ...row }] };
      }
      if (query.startsWith("UPDATE astrea_world_shard_leases") && query.includes("SET owner_instance_id = NULL")) {
        const [shardId, worldId, instanceId, token] = values;
        const row = shards.get(shardId);
        if (!row || row.world_id !== worldId || row.owner_instance_id !== instanceId ||
            row.fencing_token !== String(token) || row.lease_expires_at_ms <= databaseNow) {
          return { rowCount: 0, rows: [] };
        }
        row.owner_instance_id = null;
        row.lease_expires_at_ms = 0;
        return { rowCount: 1, rows: [{ shard_id: shardId }] };
      }
      if (query.startsWith("SELECT shard_id")) {
        const [shardId] = values;
        const row = shards.get(shardId);
        return { rowCount: row && row.owner_instance_id && row.lease_expires_at_ms > databaseNow ? 1 : 0,
          rows: row && row.owner_instance_id && row.lease_expires_at_ms > databaseNow ? [{ ...row }] : [] };
      }
      throw new Error("Unexpected SQL: " + query);
    }
  };
}

test("PostgreSQL shard leases provide exclusive ownership and monotonic fencing tokens", async () => {
  const pool = createPool();
  const registry = new PostgresWorldShardRegistry({ pool });
  const competingProcess = new PostgresWorldShardRegistry({ pool });
  await registry.initialize();
  await competingProcess.initialize();

  const first = await registry.acquire({ shardId: "astrea-01", worldId: "astrea", instanceId: "server-a", leaseMs: 5_000 });
  assert.equal(first.instanceId, "server-a");
  assert.equal(first.fencingToken, "1");
  assert.equal(await competingProcess.acquire({ shardId: "astrea-01", worldId: "astrea", instanceId: "server-b", leaseMs: 5_000 }), null);
  assert.equal((await registry.getActiveLease("astrea-01")).instanceId, "server-a");

  const renewed = await registry.renew({ ...first, leaseMs: 8_000 });
  assert.equal(renewed.leaseExpiresAtMs, 18_000);
  assert.equal(await registry.release({ ...first, instanceId: "server-b" }), false);

  pool.setNow(18_000);
  const second = await competingProcess.acquire({ shardId: "astrea-01", worldId: "astrea", instanceId: "server-b", leaseMs: 5_000 });
  assert.equal(second.instanceId, "server-b");
  assert.equal(second.fencingToken, "2");
  assert.equal(await registry.renew({ ...first, leaseMs: 5_000 }), null);
  assert.equal(await registry.release({ ...first }), false);
  assert.equal(await registry.release({ ...second }), true);
  assert.equal(await registry.getActiveLease("astrea-01"), null);
  assert.ok(pool.calls.filter(call => call.sql.includes("astrea_world_shard_leases"))
    .every(call => call.sql.includes("clock_timestamp()")));
});

test("PostgreSQL shard lease registry validates lease identity and duration", async () => {
  const registry = new PostgresWorldShardRegistry({ pool: createPool() });
  await assert.rejects(registry.acquire({ shardId: "", worldId: "astrea", instanceId: "server-a" }), /shardId/);
  await assert.rejects(registry.acquire({ shardId: "s1", worldId: "astrea", instanceId: "server-a", leaseMs: 999 }), /1 second/);
  await assert.rejects(registry.renew({ shardId: "s1", worldId: "astrea", instanceId: "server-a", fencingToken: "bad" }), /fencingToken/);
});
