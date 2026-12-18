import test from "node:test";
import assert from "node:assert/strict";
import { SessionRegistry } from "../src/server/session-registry.js";
import { AuthoritativeWorldRoom } from "../src/server/authoritative-world-room.js";
import { createAstreaHttpServer } from "../src/server/http-multiplayer-server.js";

async function setup() {
  const sessions = new SessionRegistry({ createId: (() => { let id = 0; return () => `session-${++id}`; })() });
  const first = sessions.createFromVerifiedIdentity({ playerId: "boni", ttlMs: 60_000 });
  const second = sessions.createFromVerifiedIdentity({ playerId: "player-2", ttlMs: 60_000 });
  const room = new AuthoritativeWorldRoom({ worldId: "astrea-starter" });
  const server = createAstreaHttpServer({ sessions, room });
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
  return { server, sessions, first, second, room, request };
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
