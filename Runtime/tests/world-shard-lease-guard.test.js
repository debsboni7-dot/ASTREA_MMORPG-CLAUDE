import test from "node:test";
import assert from "node:assert/strict";
import { WorldShardLeaseGuard } from "../src/server/world-shard-lease-guard.js";

function createRegistry(now) {
  let lease = null;
  return {
    get lease() { return lease; },
    async acquire(input) {
      if (lease && lease.leaseExpiresAtMs > now()) return null;
      lease = {
        shardId: input.shardId, worldId: input.worldId, instanceId: input.instanceId,
        fencingToken: lease ? String(Number(lease.fencingToken) + 1) : "1",
        leaseExpiresAtMs: now() + input.leaseMs
      };
      return lease;
    },
    async renew(input) {
      if (!lease || lease.instanceId !== input.instanceId ||
          lease.fencingToken !== input.fencingToken || lease.leaseExpiresAtMs <= now()) return null;
      lease = { ...lease, leaseExpiresAtMs: now() + input.leaseMs };
      return lease;
    },
    async release(input) {
      if (!lease || lease.instanceId !== input.instanceId ||
          lease.fencingToken !== input.fencingToken || lease.leaseExpiresAtMs <= now()) return false;
      lease = null;
      return true;
    }
  };
}

test("world shard guard acquires, renews and releases a single-writer lease", async () => {
  let now = 1_000;
  const registry = createRegistry(() => now);
  const guard = new WorldShardLeaseGuard({
    registry, shardId: "astrea-01", worldId: "astrea", instanceId: "server-a",
    leaseMs: 3_000, renewEveryMs: 500, now: () => now
  });
  const lease = await guard.acquire();
  assert.equal(lease.fencingToken, "1");
  assert.equal(guard.assertWritable().instanceId, "server-a");
  assert.equal(guard.active, true);
  assert.equal(await guard.release(), true);
  assert.equal(guard.active, false);
});

test("world shard guard fails closed when renewal is lost and stops its timer", async () => {
  let now = 1_000;
  const registry = createRegistry(() => now);
  let callback;
  const cancelled = [];
  let lostCalls = 0;
  const guard = new WorldShardLeaseGuard({
    registry, shardId: "astrea-01", worldId: "astrea", instanceId: "server-a",
    leaseMs: 3_000, renewEveryMs: 500, now: () => now,
    schedule(fn) { callback = fn; return "timer"; },
    cancel(handle) { cancelled.push(handle); },
    onLeaseLost() { lostCalls++; }
  });
  await guard.acquire();
  guard.startRenewal();
  registry.lease.leaseExpiresAtMs = 1_000;
  await callback();
  assert.equal(guard.lost, true);
  assert.equal(guard.active, false);
  assert.equal(lostCalls, 1);
  assert.deepEqual(cancelled, ["timer"]);
  assert.throws(() => guard.assertWritable(), error => error.code === "world_shard_lease_lost" && error.statusCode === 503);
});

test("world shard guard expires locally before allowing stale world writes", async () => {
  let now = 1_000;
  const registry = createRegistry(() => now);
  let lost = 0;
  const guard = new WorldShardLeaseGuard({
    registry, shardId: "astrea-01", worldId: "astrea", instanceId: "server-a",
    leaseMs: 1_000, renewEveryMs: 300, now: () => now,
    onLeaseLost() { lost++; }
  });
  await guard.acquire();
  now = 2_000;
  assert.throws(() => guard.assertWritable(), error => error.code === "world_shard_lease_lost");
  assert.equal(guard.lost, true);
  assert.equal(lost, 1);
});


test("world shard guard uses elapsed local time, not database wall-clock timestamps", async () => {
  let now = 10;
  const registry = {
    async acquire(input) {
      now += 1_100;
      return {
        shardId: input.shardId, worldId: input.worldId, instanceId: input.instanceId,
        fencingToken: "1", leaseExpiresAtMs: 9_999_999
      };
    },
    async renew() { return null; },
    async release() { return true; }
  };
  const guard = new WorldShardLeaseGuard({
    registry, shardId: "astrea-01", worldId: "astrea", instanceId: "server-a",
    leaseMs: 1_000, renewEveryMs: 300, now: () => now
  });
  await assert.rejects(guard.acquire(), /expired before acquisition completed/);
  assert.equal(guard.active, false);
});
