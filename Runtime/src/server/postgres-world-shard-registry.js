const idPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;
const MAX_LEASE_MS = 5 * 60 * 1000;

function validateId(value, label) {
  if (typeof value !== "string" || !idPattern.test(value)) {
    throw new TypeError(`A valid ${label} is required`);
  }
}

function normalizeLease(row) {
  if (!row) return null;
  const fencingToken = String(row.fencing_token);
  const leaseExpiresAtMs = Number(row.lease_expires_at_ms);
  if (!/^\d+$/.test(fencingToken) || !Number.isSafeInteger(leaseExpiresAtMs)) {
    throw new TypeError("PostgreSQL returned an invalid shard lease");
  }
  return Object.freeze({
    shardId: row.shard_id,
    worldId: row.world_id,
    instanceId: row.owner_instance_id,
    fencingToken,
    leaseExpiresAtMs
  });
}

/**
 * PostgreSQL lease coordinator for single-writer world-shard ownership.
 * Fencing tokens increase on each successful acquisition, so a former owner
 * can be rejected by downstream systems after its lease expires.
 */
export class PostgresWorldShardRegistry {
  #pool;
  #now;
  #initialized = false;

  constructor({ pool, now = () => Date.now() } = {}) {
    if (!pool || typeof pool.query !== "function") {
      throw new TypeError("A PostgreSQL-compatible query pool is required");
    }
    if (typeof now !== "function") throw new TypeError("Shard lease clock must be a function");
    this.#pool = pool;
    this.#now = now;
  }

  #nowMs() {
    const value = this.#now();
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError("Shard lease clock must return a non-negative safe integer");
    }
    return value;
  }

  async initialize() {
    await this.#pool.query("SELECT 1 AS astrea_shards_ready");
    this.#initialized = true;
    return true;
  }

  async acquire({ shardId, worldId, instanceId, leaseMs = 30_000 } = {}) {
    validateId(shardId, "shardId");
    validateId(worldId, "worldId");
    validateId(instanceId, "instanceId");
    if (!Number.isSafeInteger(leaseMs) || leaseMs < 1_000 || leaseMs > MAX_LEASE_MS) {
      throw new RangeError("leaseMs must be between 1 second and 5 minutes");
    }
    const nowMs = this.#nowMs();
    const expiresAt = nowMs + leaseMs;
    if (!Number.isSafeInteger(expiresAt)) throw new RangeError("Shard lease expiry exceeds safe integer range");
    const result = await this.#pool.query(
      `INSERT INTO astrea_world_shard_leases
         (shard_id, world_id, owner_instance_id, lease_expires_at_ms, fencing_token)
       VALUES ($1, $2, $3, $4, 1)
       ON CONFLICT (shard_id) DO UPDATE
         SET owner_instance_id = EXCLUDED.owner_instance_id,
             lease_expires_at_ms = EXCLUDED.lease_expires_at_ms,
             fencing_token = astrea_world_shard_leases.fencing_token + 1,
             updated_at = now()
       WHERE astrea_world_shard_leases.world_id = EXCLUDED.world_id
         AND astrea_world_shard_leases.lease_expires_at_ms <= $5
       RETURNING shard_id, world_id, owner_instance_id, lease_expires_at_ms, fencing_token`,
      [shardId, worldId, instanceId, expiresAt, nowMs]
    );
    return normalizeLease(result.rows?.[0]);
  }

  async renew({ shardId, worldId, instanceId, fencingToken, leaseMs = 30_000 } = {}) {
    validateId(shardId, "shardId");
    validateId(worldId, "worldId");
    validateId(instanceId, "instanceId");
    if (!(typeof fencingToken === "string" && /^\d+$/.test(fencingToken)) &&
        !(Number.isSafeInteger(fencingToken) && fencingToken > 0)) {
      throw new TypeError("A valid fencingToken is required");
    }
    if (!Number.isSafeInteger(leaseMs) || leaseMs < 1_000 || leaseMs > MAX_LEASE_MS) {
      throw new RangeError("leaseMs must be between 1 second and 5 minutes");
    }
    const nowMs = this.#nowMs();
    const expiresAt = nowMs + leaseMs;
    if (!Number.isSafeInteger(expiresAt)) throw new RangeError("Shard lease expiry exceeds safe integer range");
    const result = await this.#pool.query(
      `UPDATE astrea_world_shard_leases
       SET lease_expires_at_ms = $5, updated_at = now()
       WHERE shard_id = $1 AND world_id = $2 AND owner_instance_id = $3
         AND fencing_token = $4 AND lease_expires_at_ms > $6
       RETURNING shard_id, world_id, owner_instance_id, lease_expires_at_ms, fencing_token`,
      [shardId, worldId, instanceId, String(fencingToken), expiresAt, nowMs]
    );
    return normalizeLease(result.rows?.[0]);
  }

  async release({ shardId, worldId, instanceId, fencingToken } = {}) {
    validateId(shardId, "shardId");
    validateId(worldId, "worldId");
    validateId(instanceId, "instanceId");
    if (!(typeof fencingToken === "string" && /^\d+$/.test(fencingToken)) &&
        !(Number.isSafeInteger(fencingToken) && fencingToken > 0)) {
      throw new TypeError("A valid fencingToken is required");
    }
    const result = await this.#pool.query(
      `UPDATE astrea_world_shard_leases
       SET owner_instance_id = NULL, lease_expires_at_ms = 0, updated_at = now()
       WHERE shard_id = $1 AND world_id = $2 AND owner_instance_id = $3
         AND fencing_token = $4 AND lease_expires_at_ms > $5
       RETURNING shard_id`,
      [shardId, worldId, instanceId, String(fencingToken), this.#nowMs()]
    );
    return (result.rowCount ?? result.rows?.length ?? 0) > 0;
  }

  async getActiveLease(shardId) {
    validateId(shardId, "shardId");
    const result = await this.#pool.query(
      `SELECT shard_id, world_id, owner_instance_id, lease_expires_at_ms, fencing_token
       FROM astrea_world_shard_leases
       WHERE shard_id = $1 AND owner_instance_id IS NOT NULL AND lease_expires_at_ms > $2`,
      [shardId, this.#nowMs()]
    );
    return normalizeLease(result.rows?.[0]);
  }

  get initialized() { return this.#initialized; }
}
