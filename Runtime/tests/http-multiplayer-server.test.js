import test from "node:test";
import assert from "node:assert/strict";
import { SessionRegistry } from "../src/server/session-registry.js";
import { AuthoritativeWorldRoom } from "../src/server/authoritative-world-room.js";
import { createAstreaHttpServer } from "../src/server/http-multiplayer-server.js";
import { CharacterProfileStore } from "../src/server/character-profile-store.js";

async function setup({ allowedOrigins = [], assertWorldWriteAuthority = () => {} } = {}) {
  const sessions = new SessionRegistry({ createId: (() => { let id = 0; return () => `session-${++id}`; })() });
  const first = sessions.createFromVerifiedIdentity({ playerId: "boni", ttlMs: 60_000 });
  const second = sessions.createFromVerifiedIdentity({ playerId: "player-2", ttlMs: 60_000 });
  const room = new AuthoritativeWorldRoom({
    worldId: "astrea-starter",
    resolveCharacterProfile: context => characterProfiles.getSelectedCharacter(context.playerId)
  });
  const characterProfiles = new CharacterProfileStore();
  const server = createAstreaHttpServer({ sessions, room, characterProfiles, allowedOrigins, assertWorldWriteAuthority });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (path, session, options = {}) => fetch(base + path, {
    ...options,
    headers: {
      ...(session ? { authorization: `Bearer ${session.sessionId}` } : {}),
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...options.headers
    }
  });
  return { server, sessions, first, second, room, characterProfiles, request };
}

test("HTTP transport exposes health without authentication", async t => {
  const env = await setup(); t.after(() => env.server.close());
  const response = await env.request("/health");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", worldId: "astrea-starter", revision: 0 });
});

test("two authenticated clients join the same world and see each other", async t => {
  const env = await setup(); t.after(() => env.server.close());
  const a = await env.request("/world/join", env.first, { method: "POST" });
  const b = await env.request("/world/join", env.second, { method: "POST" });
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  const snapshot = await b.json();
  assert.equal(snapshot.state.players.length, 2);
  assert.deepEqual(snapshot.state.players.map(player => player.id), ["boni", "player-2"]);
});

test("movement from one client is visible through another client's resume feed", async t => {
  const env = await setup(); t.after(() => env.server.close());
  await env.request("/world/join", env.first, { method: "POST" });
  await env.request("/world/join", env.second, { method: "POST" });
  const moved = await env.request("/world/move", env.first, {
    method: "POST", body: JSON.stringify({ direction: { x: 1, z: 0 }, sprint: true })
  });
  assert.equal(moved.status, 200);
  const feed = await env.request("/world/resume?revision=2", env.second);
  const plan = await feed.json();
  assert.equal(plan.type, "deltas");
  assert.equal(plan.deltas[0].events[0].playerId, "boni");
});

test("unauthenticated and expired sessions are rejected", async t => {
  const env = await setup(); t.after(() => env.server.close());
  assert.equal((await env.request("/world/snapshot")).status, 401);
  env.sessions.revoke(env.first.sessionId);
  assert.equal((await env.request("/world/snapshot", env.first)).status, 401);
});

test("invalid movement payload is rejected without mutating world revision", async t => {
  const env = await setup(); t.after(() => env.server.close());
  await env.request("/world/join", env.first, { method: "POST" });
  const before = env.room.revision;
  const response = await env.request("/world/move", env.first, {
    method: "POST", body: JSON.stringify({ direction: { x: 9, z: 0 } })
  });
  assert.equal(response.status, 400);
  assert.equal(env.room.revision, before);
});

test("resume returns a fresh snapshot when the client is ahead", async t => {
  const env = await setup(); t.after(() => env.server.close());
  await env.request("/world/join", env.first, { method: "POST" });
  const response = await env.request("/world/resume?revision=99", env.first);
  const result = await response.json();
  assert.equal(result.type, "snapshot-required");
  assert.equal(result.snapshot.revision, 1);
});

test("leave removes the authenticated player from the shared world", async t => {
  const env = await setup(); t.after(() => env.server.close());
  await env.request("/world/join", env.first, { method: "POST" });
  const response = await env.request("/world/leave", env.first, { method: "POST" });
  assert.equal(response.status, 200);
  assert.equal(env.room.playerCount, 0);
});


test("character selection accepts only an owned character ID and replicates the new profile", async t => {
  const env = await setup(); t.after(() => env.server.close());
  env.characterProfiles.registerCharacter("boni", {
    characterId: "boni-human", name: "Kael", race: "human", sex: "male", level: 10,
    appearanceKey: "human-male-01", equipment: { weapon: "iron-sword" }
  });
  env.characterProfiles.registerCharacter("boni", {
    characterId: "boni-elf", name: "Lyssia", race: "elf", sex: "female", level: 25,
    appearanceKey: "elf-female-01", equipment: { weapon: "elven-staff" }
  });
  env.characterProfiles.selectCharacter("boni", "boni-human");
  await env.request("/world/join", env.first, { method: "POST" });
  const response = await env.request("/world/character/select", env.first, {
    method: "POST", body: JSON.stringify({ characterId: "boni-elf" })
  });
  assert.equal(response.status, 200);
  const delta = await response.json();
  assert.equal(delta.events[0].type, "player.character-updated");
  assert.equal(delta.events[0].player.character.race, "elf");
  assert.equal(env.room.snapshot().state.players[0].character.characterId, "boni-elf");
});

test("character selection rejects forged profiles, extra fields and characters owned by another player", async t => {
  const env = await setup(); t.after(() => env.server.close());
  env.characterProfiles.registerCharacter("player-2", {
    characterId: "other-owner-char", name: "Darian", race: "dwarf", sex: "male", level: 5,
    appearanceKey: "dwarf-male-01", equipment: {}
  });
  await env.request("/world/join", env.first, { method: "POST" });
  const forged = await env.request("/world/character/select", env.first, {
    method: "POST", body: JSON.stringify({ characterId: "other-owner-char", race: "demon" })
  });
  assert.equal(forged.status, 400);
  const foreign = await env.request("/world/character/select", env.first, {
    method: "POST", body: JSON.stringify({ characterId: "other-owner-char" })
  });
  assert.equal(foreign.status, 409);
  assert.equal(env.room.snapshot().state.players[0].character, null);
});


test("browser preflight accepts only an explicitly allowed origin and required headers", async t => {
  const env = await setup({ allowedOrigins: ["https://astrea.example"] });
  t.after(() => env.server.close());
  const response = await env.request("/world/join", null, {
    method: "OPTIONS",
    headers: {
      origin: "https://astrea.example",
      "access-control-request-method": "POST",
      "access-control-request-headers": "authorization,content-type"
    }
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://astrea.example");
  assert.equal(response.headers.get("access-control-allow-methods"), "GET, POST, OPTIONS");
});

test("browser requests from unlisted origins and wildcard CORS configuration are rejected", async t => {
  const env = await setup({ allowedOrigins: ["https://astrea.example"] });
  t.after(() => env.server.close());
  const response = await env.request("/world/snapshot", env.first, {
    headers: { origin: "https://untrusted.example" }
  });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("access-control-allow-origin"), null);
  assert.throws(() => createAstreaHttpServer({
    sessions: env.sessions,
    room: env.room,
    allowedOrigins: ["*"]
  }), /wildcard origins are forbidden/);
  assert.throws(() => createAstreaHttpServer({
    sessions: env.sessions,
    room: env.room,
    allowedOrigins: ["http://astrea.example"]
  }), /wildcard origins are forbidden/);
});


test("HTTP transport awaits asynchronous shared session registries", async t => {
  const env = await setup();
  t.after(() => env.server.close());
  const asyncSessions = {
    async getAuthenticatedContext(sessionId) {
      return env.sessions.getAuthenticatedContext(sessionId);
    }
  };
  const server = createAstreaHttpServer({
    sessions: asyncSessions,
    room: env.room,
    characterProfiles: env.characterProfiles
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const response = await fetch(`http://127.0.0.1:${server.address().port}/world/join`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.first.sessionId}` }
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).state.players[0].id, "boni");
});


test("HTTP transport rejects world access when this process loses its shard lease", async t => {
  const env = await setup({
    assertWorldWriteAuthority() {
      const error = new Error("world_shard_lease_lost");
      error.code = "world_shard_lease_lost";
      error.statusCode = 503;
      throw error;
    }
  });
  t.after(() => env.server.close());
  const response = await env.request("/world/join", env.first, { method: "POST" });
  assert.equal(response.status, 503);
  assert.equal(env.room.playerCount, 0);
});
