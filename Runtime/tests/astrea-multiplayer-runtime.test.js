import test from "node:test";
import assert from "node:assert/strict";
import { createAstreaMultiplayerRuntime } from "../src/server/astrea-multiplayer-runtime.js";

test("composed multiplayer runtime starts HTTP transport and fixed server simulation", async () => {
  const runtime = createAstreaMultiplayerRuntime({
    tickRateHz: 20,
    sessions: undefined,
    onError(error) { throw error; },
    resolveCharacterProfile(context) {
      return { characterId: "char-01", name: "Kael", race: "human", sex: "male", level: 85, appearanceKey: "human-male-01", equipment: { weapon: "longsword" } };
    }
  });
  try {
    const address = await runtime.start({ port: 0, host: "127.0.0.1" });
    assert.equal(runtime.listening, true);
    assert.equal(runtime.simulation.running, true);
    const session = runtime.sessions.createFromVerifiedIdentity({ playerId: "boni", ttlMs: 60_000 });
    const base = `http://127.0.0.1:${address.port}`;
    const health = await fetch(`${base}/health`);
    assert.equal(health.status, 200);
    const join = await fetch(`${base}/world/join`, {
      method: "POST",
      headers: { authorization: `Bearer ${session.sessionId}`, "content-type": "application/json" },
      body: "{}"
    });
    assert.equal(join.status, 200);
    const snapshot = await join.json();
    assert.equal(snapshot.state.players[0].id, "boni");
    assert.equal(snapshot.state.players[0].character.characterId, "char-01");
    assert.equal(snapshot.state.players[0].character.equipment.weapon, "longsword");
    assert.equal(runtime.room.playerCount, 1);
  } finally {
    await runtime.stop();
  }
  assert.equal(runtime.listening, false);
  assert.equal(runtime.simulation.running, false);
});

test("runtime rejects invalid startup configuration and duplicate starts", async () => {
  const runtime = createAstreaMultiplayerRuntime();
  await assert.rejects(runtime.start({ port: 70000 }), /valid host and TCP port/);
  await runtime.start({ port: 0 });
  try {
    await assert.rejects(runtime.start({ port: 0 }), /already listening/);
  } finally {
    await runtime.stop();
  }
});

test("runtime resolves the selected owned character profile without accepting a client profile", async () => {
  const runtime = createAstreaMultiplayerRuntime();
  runtime.characterProfiles.registerCharacter("boni", {
    characterId: "char-owned", name: "Lyssia", race: "elf", sex: "female", level: 92,
    appearanceKey: "elf-female-01", equipment: { weapon: "elven-staff" }
  });
  runtime.characterProfiles.selectCharacter("boni", "char-owned");
  const session = runtime.sessions.createFromVerifiedIdentity({ playerId: "boni", ttlMs: 60_000 });
  const address = await runtime.start({ port: 0, host: "127.0.0.1" });
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/world/join`, {
      method: "POST",
      headers: { authorization: `Bearer ${session.sessionId}`, "content-type": "application/json" },
      body: JSON.stringify({ character: { characterId: "forged", race: "demon" } })
    });
    const snapshot = await response.json();
    assert.equal(response.status, 200);
    assert.equal(snapshot.state.players[0].character.characterId, "char-owned");
    assert.equal(snapshot.state.players[0].character.race, "elf");
  } finally {
    await runtime.stop();
  }
});


test("runtime HTTP character switching is ownership checked and updates the live room", async () => {
  const runtime = createAstreaMultiplayerRuntime();
  runtime.characterProfiles.registerCharacter("boni", {
    characterId: "human-01", name: "Kael", race: "human", sex: "male", level: 20,
    appearanceKey: "human-male-01", equipment: {}
  });
  runtime.characterProfiles.registerCharacter("boni", {
    characterId: "angel-01", name: "Aelys", race: "angel", sex: "female", level: 40,
    appearanceKey: "angel-female-01", equipment: { weapon: "light-blade" }
  });
  runtime.characterProfiles.selectCharacter("boni", "human-01");
  const session = runtime.sessions.createFromVerifiedIdentity({ playerId: "boni", ttlMs: 60_000 });
  const address = await runtime.start({ port: 0, host: "127.0.0.1" });
  try {
    const base = `http://127.0.0.1:${address.port}`;
    const headers = { authorization: `Bearer ${session.sessionId}`, "content-type": "application/json" };
    await fetch(`${base}/world/join`, { method: "POST", headers, body: "{}" });
    const response = await fetch(`${base}/world/character/select`, {
      method: "POST", headers, body: JSON.stringify({ characterId: "angel-01" })
    });
    assert.equal(response.status, 200);
    const delta = await response.json();
    assert.equal(delta.events[0].player.character.race, "angel");
    assert.equal(runtime.room.snapshot().state.players[0].character.characterId, "angel-01");
  } finally {
    await runtime.stop();
  }
});


test("runtime restores durable character selection before accepting world joins", async t => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { PersistentCharacterProfileStore } = await import("../src/server/persistent-character-profile-store.js");
  const directory = await mkdtemp(join(tmpdir(), "astrea-runtime-persistence-"));
  const filePath = join(directory, "characters.json");
  try {
    const firstStore = await new PersistentCharacterProfileStore({ filePath }).initialize();
    firstStore.registerCharacter("boni", {
      characterId: "saved-elf", name: "Lyssia", race: "elf", sex: "female", level: 92,
      appearanceKey: "elf-female-01", equipment: { weapon: "elven-staff" }
    });
    firstStore.selectCharacter("boni", "saved-elf");
    await firstStore.flush();

    const runtime = createAstreaMultiplayerRuntime({ characterProfileFilePath: filePath });
    const address = await runtime.start({ port: 0, host: "127.0.0.1" });
    try {
      const session = runtime.sessions.createFromVerifiedIdentity({ playerId: "boni", ttlMs: 60_000 });
      const response = await fetch(`http://127.0.0.1:${address.port}/world/join`, {
        method: "POST",
        headers: { authorization: `Bearer ${session.sessionId}`, "content-type": "application/json" },
        body: "{}"
      });
      assert.equal(response.status, 200);
      const snapshot = await response.json();
      assert.equal(snapshot.state.players[0].character.characterId, "saved-elf");
      assert.equal(snapshot.state.players[0].character.equipment.weapon, "elven-staff");
    } finally {
      await runtime.stop();
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});


test("runtime exposes a trusted provider verifier without adding a public login route", async () => {
  const runtime = createAstreaMultiplayerRuntime();
  const issuer = runtime.createIdentitySessionIssuer({
    verifyIdentityToken: async token => {
      assert.equal(token, "verified-by-provider");
      return { playerId: "account-from-provider" };
    }
  });
  const issued = await issuer.issue("verified-by-provider");
  assert.equal(issued.playerId, "account-from-provider");
  assert.equal(runtime.sessions.requireAuthenticatedContext(issued.sessionToken).playerId, "account-from-provider");
});


test("runtime rejects ambiguous or empty durable character store configuration", () => {
  const store = createAstreaMultiplayerRuntime().characterProfiles;
  assert.throws(() => createAstreaMultiplayerRuntime({
    characterProfiles: store,
    characterProfileFilePath: "/tmp/astrea-characters.json"
  }), /only one of characterProfiles, characterProfileFilePath, or postgresPool/);
  assert.throws(() => createAstreaMultiplayerRuntime({
    characterProfileFilePath: "   "
  }), /non-empty path/);
});


test("runtime awaits asynchronous character repositories for join and character switching", async () => {
  const profiles = new Map([
    ["char-async-1", {
      characterId: "char-async-1", name: "Kael", race: "human", sex: "male",
      level: 20, appearanceKey: "human-male-01", equipment: {}
    }],
    ["char-async-2", {
      characterId: "char-async-2", name: "Aelys", race: "angel", sex: "female",
      level: 40, appearanceKey: "angel-female-01", equipment: { weapon: "light-blade" }
    }]
  ]);
  let selectedId = "char-async-1";
  const asyncProfiles = {
    async initialize() {},
    async getSelectedCharacter(playerId) {
      assert.equal(playerId, "boni");
      return profiles.get(selectedId) ?? null;
    },
    async selectCharacter(playerId, characterId) {
      assert.equal(playerId, "boni");
      if (!profiles.has(characterId)) throw new Error("Character does not belong to this player");
      selectedId = characterId;
      return profiles.get(characterId);
    },
    async flush() {}
  };
  const runtime = createAstreaMultiplayerRuntime({ characterProfiles: asyncProfiles });
  const address = await runtime.start({ port: 0, host: "127.0.0.1" });
  const session = runtime.sessions.createFromVerifiedIdentity({ playerId: "boni", ttlMs: 60_000 });
  const base = `http://127.0.0.1:${address.port}`;
  const headers = { authorization: `Bearer ${session.sessionId}`, "content-type": "application/json" };
  try {
    const joined = await fetch(`${base}/world/join`, { method: "POST", headers, body: "{}" });
    assert.equal(joined.status, 200);
    assert.equal((await joined.json()).state.players[0].character.characterId, "char-async-1");

    const switched = await fetch(`${base}/world/character/select`, {
      method: "POST", headers, body: JSON.stringify({ characterId: "char-async-2" })
    });
    assert.equal(switched.status, 200);
    assert.equal((await switched.json()).events[0].player.character.characterId, "char-async-2");
  } finally {
    await runtime.stop();
  }
});


test("runtime initializes an injected PostgreSQL pool before opening its HTTP listener", async () => {
  const statements = [];
  const pool = {
    async query(sql, values = []) {
      statements.push({ sql, values });
      return { rowCount: 1, rows: [{ astrea_ready: 1 }] };
    },
    async connect() { throw new Error("No manual transaction expected during startup"); }
  };
  const runtime = createAstreaMultiplayerRuntime({ postgresPool: pool });
  assert.equal(typeof runtime.characterProfiles.getSelectedCharacter, "function");
  const address = await runtime.start({ port: 0, host: "127.0.0.1" });
  try {
    assert.ok(address.port > 0);
    assert.equal(statements.length, 3);
    assert.ok(statements.some(statement => /SELECT 1 AS astrea_ready/.test(statement.sql)));
    assert.ok(statements.some(statement => /SELECT 1 AS astrea_sessions_ready/.test(statement.sql)));
    assert.ok(statements.some(statement => /SELECT 1 AS astrea_shards_ready/.test(statement.sql)));
    assert.ok(runtime.worldShards);
    assert.ok(runtime.sessions instanceof (await import("../src/server/postgres-session-registry.js")).PostgresSessionRegistry);
  } finally {
    await runtime.stop();
  }
});

test("runtime rejects invalid or ambiguous PostgreSQL profile storage configuration", () => {
  assert.throws(() => createAstreaMultiplayerRuntime({ worldShard: { shardId: "s1", worldId: "astrea", instanceId: "server-a" } }), /worldShard requires postgresPool/);
  assert.throws(() => createAstreaMultiplayerRuntime({ postgresPool: {} }), /PostgreSQL-compatible pool/);
  assert.throws(() => createAstreaMultiplayerRuntime({
    postgresPool: { query() {}, connect() {} },
    characterProfileFilePath: "/tmp/characters.json"
  }), /only one of characterProfiles, characterProfileFilePath, or postgresPool/);
});


test("runtime never accepts a caller-supplied registry in worldShard configuration", async () => {
  const statements = [];
  let injectedRegistryCalls = 0;
  const pool = {
    async query(sql, values = []) {
      statements.push(sql);
      if (/INSERT INTO astrea_world_shard_leases/.test(sql)) {
        return { rowCount: 1, rows: [{
          shard_id: values[0], world_id: values[1], owner_instance_id: values[2],
          lease_expires_at_ms: values[3], fencing_token: "1"
        }] };
      }
      return { rowCount: 1, rows: [] };
    },
    async connect() { throw new Error("No transaction expected"); }
  };
  const runtime = createAstreaMultiplayerRuntime({
    postgresPool: pool,
    worldShard: {
      shardId: "astrea-01", worldId: "astrea", instanceId: "server-a",
      registry: {
        async acquire() { injectedRegistryCalls++; return { leaseExpiresAtMs: Date.now() + 30_000 }; },
        async renew() { injectedRegistryCalls++; return null; },
        async release() { injectedRegistryCalls++; return true; }
      }
    }
  });
  await runtime.start({ port: 0, host: "127.0.0.1" });
  try {
    assert.equal(injectedRegistryCalls, 0);
    assert.ok(statements.some(sql => /INSERT INTO astrea_world_shard_leases/.test(sql)));
    assert.equal(runtime.worldShardGuard.active, true);
  } finally {
    await runtime.stop();
  }
});
