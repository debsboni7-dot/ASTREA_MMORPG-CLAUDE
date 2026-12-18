const idPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;

function validateId(value, label) {
  if (typeof value !== "string" || !idPattern.test(value)) {
    throw new TypeError(`A valid ${label} is required`);
  }
}

function normalizeRoute(row) {
  if (!row) return null;
  return Object.freeze({
    playerId: row.player_id,
    originServerId: row.origin_server_id,
    currentServerId: row.current_server_id,
    transferStatus: row.transfer_status,
    transferReturnServerId: row.transfer_return_server_id,
    transferTargetServerId: row.transfer_target_server_id
  });
}

/**
 * Durable player routing. The origin server is assigned once and never
 * overwritten; temporary visits are explicit, serialized state transitions.
 */
export class PostgresPlayerServerRouteStore {
  #pool;
  #initialized = false;

  constructor({ pool } = {}) {
    if (!pool || typeof pool.query !== "function" || typeof pool.connect !== "function") {
      throw new TypeError("A PostgreSQL-compatible pool with connect() is required");
    }
    this.#pool = pool;
  }

  async initialize() {
    await this.#pool.query("SELECT 1 AS astrea_player_routes_ready");
    this.#initialized = true;
    return true;
  }

  async #transaction(work) {
    const client = await this.#pool.connect();
    try {
      await client.query("BEGIN");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* preserve original failure */ }
      throw error;
    } finally {
      client.release();
    }
  }

  async getOrAssignOrigin({ playerId, candidateServerId } = {}) {
    validateId(playerId, "playerId");
    validateId(candidateServerId, "candidateServerId");
    return this.#transaction(async client => {
      await client.query(
        `INSERT INTO astrea_player_server_routes
           (player_id, origin_server_id, current_server_id)
         VALUES ($1, $2, $2)
         ON CONFLICT (player_id) DO NOTHING`,
        [playerId, candidateServerId]
      );
      const result = await client.query(
        `SELECT player_id, origin_server_id, current_server_id, transfer_status,
                transfer_return_server_id, transfer_target_server_id
         FROM astrea_player_server_routes
         WHERE player_id = $1
         FOR UPDATE`,
        [playerId]
      );
      return normalizeRoute(result.rows?.[0]);
    });
  }

  async beginTemporaryTransfer({ playerId, targetServerId } = {}) {
    validateId(playerId, "playerId");
    validateId(targetServerId, "targetServerId");
    return this.#transaction(async client => {
      const result = await client.query(
        `UPDATE astrea_player_server_routes
         SET transfer_status = 'pending',
             transfer_return_server_id = origin_server_id,
             transfer_target_server_id = $2,
             updated_at = clock_timestamp()
         WHERE player_id = $1
           AND transfer_status = 'home'
           AND origin_server_id <> $2
         RETURNING player_id, origin_server_id, current_server_id, transfer_status,
                   transfer_return_server_id, transfer_target_server_id`,
        [playerId, targetServerId]
      );
      return normalizeRoute(result.rows?.[0]);
    });
  }

  async completeTemporaryTransfer({ playerId, targetServerId } = {}) {
    validateId(playerId, "playerId");
    validateId(targetServerId, "targetServerId");
    const result = await this.#pool.query(
      `UPDATE astrea_player_server_routes
       SET transfer_status = 'visiting',
           current_server_id = transfer_target_server_id,
           updated_at = clock_timestamp()
       WHERE player_id = $1
         AND transfer_status = 'pending'
         AND transfer_target_server_id = $2
       RETURNING player_id, origin_server_id, current_server_id, transfer_status,
                 transfer_return_server_id, transfer_target_server_id`,
      [playerId, targetServerId]
    );
    return normalizeRoute(result.rows?.[0]);
  }

  async returnToOrigin({ playerId } = {}) {
    validateId(playerId, "playerId");
    const result = await this.#pool.query(
      `UPDATE astrea_player_server_routes
       SET current_server_id = origin_server_id,
           transfer_status = 'home',
           transfer_return_server_id = NULL,
           transfer_target_server_id = NULL,
           updated_at = clock_timestamp()
       WHERE player_id = $1 AND transfer_status IN ('pending', 'visiting')
       RETURNING player_id, origin_server_id, current_server_id, transfer_status,
                 transfer_return_server_id, transfer_target_server_id`,
      [playerId]
    );
    return normalizeRoute(result.rows?.[0]);
  }

  /**
   * Normal login always resolves to the permanent origin. An interrupted
   * temporary transfer is discarded before a new world session is routed.
   */
  async resolveLogin({ playerId, candidateServerId } = {}) {
    validateId(playerId, "playerId");
    validateId(candidateServerId, "candidateServerId");
    return this.#transaction(async client => {
      await client.query(
        `INSERT INTO astrea_player_server_routes
           (player_id, origin_server_id, current_server_id)
         VALUES ($1, $2, $2)
         ON CONFLICT (player_id) DO NOTHING`,
        [playerId, candidateServerId]
      );
      const result = await client.query(
        `UPDATE astrea_player_server_routes
         SET current_server_id = origin_server_id,
             transfer_status = 'home',
             transfer_return_server_id = NULL,
             transfer_target_server_id = NULL,
             updated_at = clock_timestamp()
         WHERE player_id = $1
         RETURNING player_id, origin_server_id, current_server_id, transfer_status,
                   transfer_return_server_id, transfer_target_server_id`,
        [playerId]
      );
      return normalizeRoute(result.rows?.[0]);
    });
  }

  async getRoute(playerId) {
    validateId(playerId, "playerId");
    const result = await this.#pool.query(
      `SELECT player_id, origin_server_id, current_server_id, transfer_status,
              transfer_return_server_id, transfer_target_server_id
       FROM astrea_player_server_routes WHERE player_id = $1`,
      [playerId]
    );
    return normalizeRoute(result.rows?.[0]);
  }

  get initialized() { return this.#initialized; }
}
