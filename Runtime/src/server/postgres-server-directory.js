const idPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;

function validateId(value, label, max = 96) {
  const pattern = max === 96 ? idPattern : /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
  if (typeof value !== "string" || !pattern.test(value)) throw new TypeError(`A valid ${label} is required`);
}

function validateEndpoint(value) {
  if (typeof value !== "string" || value.length > 512) throw new TypeError("A valid publicEndpoint is required");
  let url;
  try { url = new URL(value); } catch { throw new TypeError("publicEndpoint must be an absolute HTTP(S) URL"); }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new TypeError("publicEndpoint must be an absolute HTTP(S) URL");
  }
  if (url.username || url.password || url.hash) {
    throw new TypeError("publicEndpoint must be a public HTTP(S) URL without credentials or fragment");
  }
  return url.toString().replace(/\/$/, "");
}

function normalizeServer(row) {
  if (!row) return null;
  return Object.freeze({
    serverId: row.server_id,
    worldId: row.world_id,
    endpoint: row.public_endpoint,
    maxPlayers: Number(row.max_players),
    currentPlayers: Number(row.current_players),
    availableSlots: Math.max(0, Number(row.max_players) - Number(row.current_players) - Number(row.reserved_players ?? 0)),
    status: row.status,
    fencingToken: String(row.fencing_token),
    heartbeatAt: row.heartbeat_at
  });
}

/**
 * Server discovery backed by the same PostgreSQL fencing lease as world shards.
 * Capacity reservations are serialized per destination server.
 */
export class PostgresServerDirectory {
  #pool;
  #initialized = false;

  constructor({ pool, reservationTtlMs = 30_000, heartbeatMaxAgeMs = 15_000 } = {}) {
    if (!pool || typeof pool.query !== "function" || typeof pool.connect !== "function") {
      throw new TypeError("A PostgreSQL-compatible pool with connect() is required");
    }
    if (!Number.isSafeInteger(reservationTtlMs) || reservationTtlMs < 1_000 || reservationTtlMs > 5 * 60_000) {
      throw new RangeError("reservationTtlMs must be between 1 second and 5 minutes");
    }
    if (!Number.isSafeInteger(heartbeatMaxAgeMs) || heartbeatMaxAgeMs < 1_000 || heartbeatMaxAgeMs > 5 * 60_000) {
      throw new RangeError("heartbeatMaxAgeMs must be between 1 second and 5 minutes");
    }
    this.#pool = pool;
    this.reservationTtlMs = reservationTtlMs;
    this.heartbeatMaxAgeMs = heartbeatMaxAgeMs;
  }

  async initialize() {
    await this.#pool.query("SELECT 1 AS astrea_server_directory_ready");
    this.#initialized = true;
    return true;
  }

  async #transaction(work) {
    const client = await this.#pool.connect();
    try {
      await client.query("BEGIN");
      const value = await work(client);
      await client.query("COMMIT");
      return value;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* preserve original error */ }
      throw error;
    } finally { client.release(); }
  }

  async register({ serverId, worldId, endpoint, maxPlayers, currentPlayers = 0, fencingToken } = {}) {
    validateId(serverId, "serverId");
    validateId(worldId, "worldId");
    endpoint = validateEndpoint(endpoint);
    if (!Number.isSafeInteger(maxPlayers) || maxPlayers < 1 || maxPlayers > 1_000_000 ||
        !Number.isSafeInteger(currentPlayers) || currentPlayers < 0 || currentPlayers > maxPlayers) {
      throw new RangeError("Invalid server capacity");
    }
    if (!(typeof fencingToken === "string" && /^\d+$/.test(fencingToken)) &&
        !(Number.isSafeInteger(fencingToken) && fencingToken > 0)) throw new TypeError("A valid fencingToken is required");
    const result = await this.#pool.query(
      `INSERT INTO astrea_server_directory
         (server_id, world_id, public_endpoint, max_players, current_players, fencing_token, status)
       SELECT $1, $2, $3, $4, $5, $6, 'ready'
       WHERE EXISTS (
         SELECT 1 FROM astrea_world_shard_leases
         WHERE shard_id = $1 AND world_id = $2 AND fencing_token = $6
           AND owner_instance_id IS NOT NULL
           AND lease_expires_at_ms > floor(extract(epoch from clock_timestamp()) * 1000)::bigint
       )
       ON CONFLICT (server_id) DO UPDATE
         SET world_id = EXCLUDED.world_id, public_endpoint = EXCLUDED.public_endpoint,
             max_players = EXCLUDED.max_players, current_players = EXCLUDED.current_players,
             fencing_token = EXCLUDED.fencing_token, status = 'ready',
             heartbeat_at = clock_timestamp(), updated_at = clock_timestamp()
       WHERE astrea_server_directory.fencing_token <= EXCLUDED.fencing_token
       RETURNING server_id`,
      [serverId, worldId, endpoint, maxPlayers, currentPlayers, String(fencingToken)]
    );
    if (!result.rows?.[0]) throw new Error("server_lease_not_active_or_stale_fencing_token");
    return true;
  }

  async heartbeat({ serverId, fencingToken, currentPlayers } = {}) {
    validateId(serverId, "serverId");
    if (!Number.isSafeInteger(currentPlayers) || currentPlayers < 0) throw new RangeError("currentPlayers must be a non-negative integer");
    const result = await this.#pool.query(
      `UPDATE astrea_server_directory d
       SET current_players = $3, heartbeat_at = clock_timestamp(), updated_at = clock_timestamp()
       FROM astrea_world_shard_leases l
       WHERE d.server_id = $1 AND d.fencing_token = $2
         AND d.server_id = l.shard_id AND d.world_id = l.world_id
         AND l.fencing_token = d.fencing_token AND l.owner_instance_id IS NOT NULL
         AND l.lease_expires_at_ms > floor(extract(epoch from clock_timestamp()) * 1000)::bigint
         AND $3 <= d.max_players
       RETURNING d.server_id`,
      [serverId, String(fencingToken), currentPlayers]
    );
    return !!result.rows?.[0];
  }

  async markDraining({ serverId, fencingToken } = {}) {
    validateId(serverId, "serverId");
    const result = await this.#pool.query(
      `UPDATE astrea_server_directory SET status = 'draining', updated_at = clock_timestamp()
       WHERE server_id = $1 AND fencing_token = $2 RETURNING server_id`,
      [serverId, String(fencingToken)]
    );
    return !!result.rows?.[0];
  }

  async unregister({ serverId, fencingToken } = {}) {
    validateId(serverId, "serverId");
    const result = await this.#pool.query(
      "DELETE FROM astrea_server_directory WHERE server_id = $1 AND fencing_token = $2 RETURNING server_id",
      [serverId, String(fencingToken)]
    );
    return !!result.rows?.[0];
  }


  async getServer({ serverId } = {}) {
    validateId(serverId, "serverId");
    const result = await this.#pool.query(
      `SELECT d.server_id, d.world_id, d.public_endpoint, d.max_players, d.current_players,
              d.status, d.fencing_token, d.heartbeat_at, 0::int AS reserved_players
       FROM astrea_server_directory d
       JOIN astrea_world_shard_leases l
         ON l.shard_id = d.server_id AND l.world_id = d.world_id
        AND l.fencing_token = d.fencing_token AND l.owner_instance_id IS NOT NULL
        AND l.lease_expires_at_ms > floor(extract(epoch from clock_timestamp()) * 1000)::bigint
       WHERE d.server_id = $1 AND d.status = 'ready'
         AND d.heartbeat_at > clock_timestamp() - ($2 * interval '1 millisecond')
       LIMIT 1`,
      [serverId, this.heartbeatMaxAgeMs]
    );
    return normalizeServer(result.rows?.[0] ?? null);
  }

  async listAvailable({ worldId, excludeServerId } = {}) {
    if (worldId !== undefined) validateId(worldId, "worldId");
    if (excludeServerId !== undefined) validateId(excludeServerId, "excludeServerId");
    const result = await this.#pool.query(
      `SELECT d.server_id, d.world_id, d.public_endpoint, d.max_players, d.current_players,
              d.status, d.fencing_token, d.heartbeat_at,
              count(r.reservation_id)::int AS reserved_players
       FROM astrea_server_directory d
       JOIN astrea_world_shard_leases l
         ON l.shard_id = d.server_id AND l.world_id = d.world_id
        AND l.fencing_token = d.fencing_token AND l.owner_instance_id IS NOT NULL
        AND l.lease_expires_at_ms > floor(extract(epoch from clock_timestamp()) * 1000)::bigint
       LEFT JOIN astrea_server_capacity_reservations r
         ON r.server_id = d.server_id AND r.expires_at > clock_timestamp()
       WHERE d.status = 'ready' AND d.heartbeat_at > clock_timestamp() - ($1 * interval '1 millisecond')
         AND ($2::text IS NULL OR d.world_id = $2)
         AND ($3::text IS NULL OR d.server_id <> $3)
       GROUP BY d.server_id
       HAVING d.current_players + count(r.reservation_id) < d.max_players
       ORDER BY (d.max_players - d.current_players - count(r.reservation_id)) DESC, d.server_id`,
      [this.heartbeatMaxAgeMs, worldId ?? null, excludeServerId ?? null]
    );
    return (result.rows ?? []).map(normalizeServer);
  }

  async reserveCapacity({ reservationId, playerId, serverId } = {}) {
    validateId(reservationId, "reservationId", 128);
    validateId(playerId, "playerId");
    validateId(serverId, "serverId");
    return this.#transaction(async client => {
      const server = await client.query(
        `SELECT d.server_id, d.max_players, d.current_players, d.status
         FROM astrea_server_directory d
         JOIN astrea_world_shard_leases l
           ON l.shard_id = d.server_id AND l.world_id = d.world_id
          AND l.fencing_token = d.fencing_token AND l.owner_instance_id IS NOT NULL
          AND l.lease_expires_at_ms > floor(extract(epoch from clock_timestamp()) * 1000)::bigint
         WHERE d.server_id = $1 AND d.status = 'ready'
           AND d.heartbeat_at > clock_timestamp() - ($2 * interval '1 millisecond')
         FOR UPDATE OF d`,
        [serverId, this.heartbeatMaxAgeMs]
      );
      const row = server.rows?.[0];
      if (!row) return null;
      const count = await client.query(
        `SELECT count(*)::int AS reserved FROM astrea_server_capacity_reservations
         WHERE server_id = $1 AND expires_at > clock_timestamp()`,
        [serverId]
      );
      if (Number(row.current_players) + Number(count.rows?.[0]?.reserved ?? 0) >= Number(row.max_players)) return null;
      await client.query("DELETE FROM astrea_server_capacity_reservations WHERE expires_at <= clock_timestamp()");
      const inserted = await client.query(
        `INSERT INTO astrea_server_capacity_reservations (reservation_id, player_id, server_id, expires_at)
         VALUES ($1, $2, $3, clock_timestamp() + ($4 * interval '1 millisecond'))
         ON CONFLICT DO NOTHING RETURNING reservation_id, expires_at`,
        [reservationId, playerId, serverId, this.reservationTtlMs]
      );
      return inserted.rows?.[0] ? Object.freeze({
        reservationId: inserted.rows[0].reservation_id,
        playerId, serverId, expiresAt: inserted.rows[0].expires_at
      }) : null;
    });
  }

  async releaseReservation({ reservationId, playerId } = {}) {
    validateId(reservationId, "reservationId", 128);
    validateId(playerId, "playerId");
    const result = await this.#pool.query(
      `DELETE FROM astrea_server_capacity_reservations
       WHERE reservation_id = $1 AND player_id = $2 AND consumed_at IS NULL
       RETURNING reservation_id`,
      [reservationId, playerId]
    );
    return !!result.rows?.[0];
  }

  async consumeReservation({ reservationId, playerId, serverId } = {}) {
    validateId(reservationId, "reservationId", 128);
    validateId(playerId, "playerId");
    validateId(serverId, "serverId");
    const result = await this.#pool.query(
      `UPDATE astrea_server_capacity_reservations r
       SET consumed_at = clock_timestamp()
       FROM astrea_server_directory d, astrea_world_shard_leases l
       WHERE r.reservation_id = $1 AND r.player_id = $2 AND r.server_id = $3
         AND r.consumed_at IS NULL AND r.expires_at > clock_timestamp()
         AND d.server_id = r.server_id AND d.status = 'ready'
         AND d.heartbeat_at > clock_timestamp() - ($4 * interval '1 millisecond')
         AND d.current_players < d.max_players
         AND d.fencing_token = l.fencing_token AND d.server_id = l.shard_id
         AND d.world_id = l.world_id AND l.owner_instance_id IS NOT NULL
         AND l.lease_expires_at_ms > floor(extract(epoch from clock_timestamp()) * 1000)::bigint
       RETURNING r.reservation_id`,
      [reservationId, playerId, serverId, this.heartbeatMaxAgeMs]
    );
    return !!result.rows?.[0];
  }


  async consumePlayerReservation({ playerId, serverId } = {}) {
    validateId(playerId, "playerId");
    validateId(serverId, "serverId");
    const result = await this.#pool.query(
      `UPDATE astrea_server_capacity_reservations r
       SET consumed_at = clock_timestamp()
       FROM astrea_server_directory d, astrea_world_shard_leases l
       WHERE r.player_id = $1 AND r.server_id = $2
         AND r.consumed_at IS NULL AND r.expires_at > clock_timestamp()
         AND d.server_id = r.server_id AND d.status = 'ready'
         AND d.heartbeat_at > clock_timestamp() - ($3 * interval '1 millisecond')
         AND d.current_players < d.max_players
         AND d.fencing_token = l.fencing_token AND d.server_id = l.shard_id
         AND d.world_id = l.world_id AND l.owner_instance_id IS NOT NULL
         AND l.lease_expires_at_ms > floor(extract(epoch from clock_timestamp()) * 1000)::bigint
       RETURNING r.reservation_id`,
      [playerId, serverId, this.heartbeatMaxAgeMs]
    );
    return !!result.rows?.[0];
  }

  async releasePlayerReservation({ playerId, serverId } = {}) {
    validateId(playerId, "playerId");
    validateId(serverId, "serverId");
    const result = await this.#pool.query(
      `DELETE FROM astrea_server_capacity_reservations
       WHERE player_id = $1 AND server_id = $2 AND consumed_at IS NULL
       RETURNING reservation_id`,
      [playerId, serverId]
    );
    return !!result.rows?.[0];
  }

  get initialized() { return this.#initialized; }
}
