import { normalizeCharacterProfile } from "../character-profile.js";

const playerIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;

/**
 * PostgreSQL-backed asynchronous character repository.
 *
 * The supplied pool must implement the node-postgres Pool interface:
 * query(text, values) and connect() returning a client with query() and release().
 * Apply Runtime/migrations/001_character_profiles.sql before using this adapter.
 */
export class PostgresCharacterProfileRepository {
  #pool;
  #initialized = false;

  constructor({ pool } = {}) {
    if (!pool || typeof pool.query !== "function" || typeof pool.connect !== "function") {
      throw new TypeError("A PostgreSQL-compatible pool with query() and connect() is required");
    }
    this.#pool = pool;
  }

  async initialize() {
    if (this.#initialized) return this;
    await this.#pool.query("SELECT 1 AS astrea_ready");
    this.#initialized = true;
    return this;
  }

  async registerCharacter(playerId, input) {
    if (typeof playerId !== "string" || !playerIdPattern.test(playerId)) {
      throw new TypeError("A valid authenticated owner playerId is required");
    }
    const profile = normalizeCharacterProfile(input);
    if (!profile) throw new TypeError("A character profile is required");

    const result = await this.#pool.query(
      `INSERT INTO astrea_character_profiles (owner_player_id, character_id, profile)
       VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (character_id) DO UPDATE
         SET profile = EXCLUDED.profile, updated_at = now()
         WHERE astrea_character_profiles.owner_player_id = EXCLUDED.owner_player_id
       RETURNING profile`,
      [playerId, profile.characterId, JSON.stringify(profile)]
    );
    if (result.rowCount !== 1) {
      throw new Error("Character is already registered to another player");
    }
    return normalizeCharacterProfile(result.rows[0].profile);
  }

  async selectCharacter(playerId, characterId) {
    if (typeof playerId !== "string" || !playerIdPattern.test(playerId)) {
      throw new TypeError("A valid authenticated owner playerId is required");
    }
    if (typeof characterId !== "string" || !playerIdPattern.test(characterId)) {
      throw new TypeError("A valid characterId is required");
    }
    const result = await this.#pool.query(
      `INSERT INTO astrea_player_character_selection (player_id, character_id)
       SELECT owner_player_id, character_id
       FROM astrea_character_profiles
       WHERE owner_player_id = $1 AND character_id = $2
       ON CONFLICT (player_id) DO UPDATE
         SET character_id = EXCLUDED.character_id, updated_at = now()
       RETURNING player_id, character_id`,
      [playerId, characterId]
    );
    if (result.rowCount !== 1) throw new Error("Character does not belong to this player");
    return this.getCharacter(playerId, characterId);
  }

  async getCharacter(playerId, characterId) {
    const result = await this.#pool.query(
      `SELECT profile FROM astrea_character_profiles
       WHERE owner_player_id = $1 AND character_id = $2`,
      [playerId, characterId]
    );
    return result.rowCount === 1 ? normalizeCharacterProfile(result.rows[0].profile) : null;
  }

  async getSelectedCharacter(playerId) {
    const result = await this.#pool.query(
      `SELECT profile
       FROM astrea_player_character_selection s
       JOIN astrea_character_profiles c
         ON c.owner_player_id = s.player_id AND c.character_id = s.character_id
       WHERE s.player_id = $1`,
      [playerId]
    );
    return result.rowCount === 1 ? normalizeCharacterProfile(result.rows[0].profile) : null;
  }

  async getOwnedCharacters(playerId) {
    const result = await this.#pool.query(
      `SELECT profile FROM astrea_character_profiles
       WHERE owner_player_id = $1
       ORDER BY created_at ASC, character_id ASC`,
      [playerId]
    );
    return Object.freeze(result.rows.map(row => normalizeCharacterProfile(row.profile)));
  }

  async removeCharacter(playerId, characterId) {
    const result = await this.#pool.query(
      `DELETE FROM astrea_character_profiles
       WHERE owner_player_id = $1 AND character_id = $2
       RETURNING character_id`,
      [playerId, characterId]
    );
    return result.rowCount === 1;
  }

  async close() {
    if (typeof this.#pool.end === "function") await this.#pool.end();
  }
}
