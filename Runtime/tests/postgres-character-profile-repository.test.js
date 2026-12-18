import test from "node:test";
import assert from "node:assert/strict";
import { PostgresCharacterProfileRepository } from "../src/server/persistence/postgres-character-profile-repository.js";

const profile = (characterId, name = "Kael") => ({
  characterId, name, race: "human", sex: "male", level: 20,
  appearanceKey: "human-male-01", equipment: { weapon: "shortsword" }
});

function createFakePool() {
  const characters = new Map();
  const selections = new Map();
  const statements = [];
  return {
    statements,
    async query(sql, values = []) {
      statements.push({ sql, values });
      if (sql.includes("SELECT 1 AS astrea_ready")) return { rowCount: 1, rows: [{ astrea_ready: 1 }] };
      if (sql.includes("INSERT INTO astrea_character_profiles")) {
        const [ownerId, characterId, serialized] = values;
        const existing = characters.get(characterId);
        if (existing && existing.ownerId !== ownerId) return { rowCount: 0, rows: [] };
        const saved = { ownerId, profile: JSON.parse(serialized) };
        characters.set(characterId, saved);
        return { rowCount: 1, rows: [{ profile: saved.profile }] };
      }
      if (sql.includes("INSERT INTO astrea_player_character_selection")) {
        const [playerId, characterId] = values;
        const owned = characters.get(characterId);
        if (!owned || owned.ownerId !== playerId) return { rowCount: 0, rows: [] };
        selections.set(playerId, characterId);
        return { rowCount: 1, rows: [{ player_id: playerId, character_id: characterId }] };
      }
      if (sql.includes("DELETE FROM astrea_character_profiles")) {
        const [playerId, characterId] = values;
        const owned = characters.get(characterId);
        if (!owned || owned.ownerId !== playerId) return { rowCount: 0, rows: [] };
        characters.delete(characterId);
        if (selections.get(playerId) === characterId) selections.delete(playerId);
        return { rowCount: 1, rows: [{ character_id: characterId }] };
      }
      if (sql.includes("FROM astrea_player_character_selection s")) {
        const characterId = selections.get(values[0]);
        const owned = characterId ? characters.get(characterId) : null;
        return owned ? { rowCount: 1, rows: [{ profile: owned.profile }] } : { rowCount: 0, rows: [] };
      }
      if (sql.includes("FROM astrea_character_profiles") && sql.includes("ORDER BY")) {
        const rows = [...characters.values()]
          .filter(entry => entry.ownerId === values[0])
          .map(entry => ({ profile: entry.profile }));
        return { rowCount: rows.length, rows };
      }
      if (sql.includes("FROM astrea_character_profiles")) {
        const [playerId, characterId] = values;
        const owned = characters.get(characterId);
        return owned && owned.ownerId === playerId
          ? { rowCount: 1, rows: [{ profile: owned.profile }] }
          : { rowCount: 0, rows: [] };
      }
      throw new Error("Unexpected SQL statement in fake pool");
    },
    async connect() { throw new Error("This repository should not open manual transactions"); }
  };
}

test("PostgreSQL repository checks database connectivity once before use", async () => {
  const pool = createFakePool();
  const repository = new PostgresCharacterProfileRepository({ pool });
  assert.equal(await repository.initialize(), repository);
  await repository.initialize();
  assert.equal(pool.statements.length, 1);
  assert.match(pool.statements[0].sql, /SELECT 1/);
});

test("PostgreSQL repository validates profiles and persists ownership through parameterized SQL", async () => {
  const pool = createFakePool();
  const repository = new PostgresCharacterProfileRepository({ pool });
  const saved = await repository.registerCharacter("player-1", profile("char-1"));
  assert.equal(saved.characterId, "char-1");
  assert.equal((await repository.getCharacter("player-1", "char-1")).name, "Kael");
  assert.equal((await repository.getCharacter("player-2", "char-1")), null);
  assert.ok(pool.statements.every(statement => statement.sql.includes("$1")));
  assert.deepEqual(pool.statements[0].values.slice(0, 2), ["player-1", "char-1"]);
});

test("PostgreSQL repository prevents another player from claiming a character", async () => {
  const repository = new PostgresCharacterProfileRepository({ pool: createFakePool() });
  await repository.registerCharacter("player-1", profile("char-1"));
  await assert.rejects(
    repository.registerCharacter("player-2", profile("char-1", "Forged")),
    /already registered to another player/
  );
});

test("PostgreSQL repository only selects owned characters and returns the selected profile", async () => {
  const repository = new PostgresCharacterProfileRepository({ pool: createFakePool() });
  await repository.registerCharacter("player-1", profile("char-1"));
  await assert.rejects(repository.selectCharacter("player-2", "char-1"), /does not belong/);
  const selected = await repository.selectCharacter("player-1", "char-1");
  assert.equal(selected.characterId, "char-1");
  assert.equal((await repository.getSelectedCharacter("player-1")).characterId, "char-1");
});

test("PostgreSQL repository lists and removes only the authenticated owner's characters", async () => {
  const repository = new PostgresCharacterProfileRepository({ pool: createFakePool() });
  await repository.registerCharacter("player-1", profile("char-1"));
  await repository.registerCharacter("player-1", profile("char-2", "Lyssia"));
  assert.deepEqual((await repository.getOwnedCharacters("player-1")).map(item => item.characterId), ["char-1", "char-2"]);
  assert.equal(await repository.removeCharacter("player-2", "char-1"), false);
  assert.equal(await repository.removeCharacter("player-1", "char-1"), true);
  assert.equal((await repository.getSelectedCharacter("player-1")), null);
});

test("PostgreSQL repository requires a compatible pool and rejects malformed profiles", async () => {
  assert.throws(() => new PostgresCharacterProfileRepository(), /pool/);
  const repository = new PostgresCharacterProfileRepository({ pool: createFakePool() });
  await assert.rejects(repository.registerCharacter("player-1", { characterId: "bad" }));
});
