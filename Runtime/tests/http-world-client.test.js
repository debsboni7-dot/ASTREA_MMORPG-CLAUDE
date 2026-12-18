import test from "node:test";
import assert from "node:assert/strict";
import { createHttpWorldClient } from "../src/multiplayer/http-world-client.js";

const snapshot = (revision = 1, players = [{ id: "boni", x: 0, z: 0, moving: false }]) => ({
  type: "world.snapshot", worldId: "astrea-starter", revision, serverTick: revision,
  state: { players }
});
const delta = (baseRevision, revision, events, serverTick = revision) => ({
  type: "world.delta", worldId: "astrea-starter", baseRevision, revision, serverTick, events
});

function mockFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    const route = routes.shift();
    if (!route) throw new Error("Unexpected request");
    return { ok: route.status !== 401, status: route.status ?? 200, async json() { return route.body; } };
  };
  return { fetchImpl, calls };
}

test("browser client joins and exposes a read-only replicated world state", async () => {
  const mock = mockFetch([{ body: snapshot() }]);
  const client = createHttpWorldClient({ baseUrl: "http://localhost:3000/", sessionToken: "session-1", fetchImpl: mock.fetchImpl });
  const state = await client.connect();
  assert.equal(state.connected, true);
  assert.equal(state.players[0].id, "boni");
  assert.equal(mock.calls[0].url, "http://localhost:3000/world/join");
  assert.equal(mock.calls[0].options.method, "POST");
  assert.equal(mock.calls[0].options.headers.authorization, "Bearer session-1");
  assert.throws(() => { state.players[0].x = 99; }, TypeError);
});

test("browser client sends movement intent then applies authoritative movement deltas", async () => {
  const mock = mockFetch([
    { body: snapshot() },
    { body: delta(1, 2, [{ type: "player.movement-intent", playerId: "boni", direction: { x: 1, z: 0 }, sprint: false }]) },
    { body: { type: "deltas", deltas: [delta(2, 3, [{ type: "player.moved", player: { id: "boni", x: 0.25, z: 0, moving: true } }])] } }
  ]);
  const client = createHttpWorldClient({ baseUrl: "http://localhost:3000", sessionToken: "session-1", fetchImpl: mock.fetchImpl });
  await client.connect();
  const intentState = await client.move({ x: 1, z: 0 });
  assert.equal(intentState.revision, 2);
  const movedState = await client.sync();
  assert.equal(movedState.revision, 3);
  assert.equal(movedState.players[0].x, 0.25);
});

test("browser client replaces stale state when server history has expired", async () => {
  const mock = mockFetch([
    { body: snapshot() },
    { body: { type: "snapshot-required", reason: "history-expired", snapshot: snapshot(20, [{ id: "other", x: 4, z: 2, moving: false }]) } }
  ]);
  const client = createHttpWorldClient({ baseUrl: "https://astrea.test", sessionToken: "session-1", fetchImpl: mock.fetchImpl });
  await client.connect();
  const state = await client.sync();
  assert.equal(state.revision, 20);
  assert.deepEqual(state.players.map(player => player.id), ["other"]);
});

test("browser client validates lifecycle, authentication errors and delta ordering", async () => {
  const unauthorized = mockFetch([{ status: 401, body: { error: "unauthorized" } }]);
  const client = createHttpWorldClient({ baseUrl: "http://localhost:3000", sessionToken: "session-1", fetchImpl: unauthorized.fetchImpl });
  await assert.rejects(client.connect(), /unauthorized/);
  await assert.rejects(client.move({ x: 1, z: 0 }), /not connected/);
  const mock = mockFetch([
    { body: snapshot() },
    { body: { type: "deltas", deltas: [delta(0, 2, [{ type: "player.left", playerId: "boni" }])] } }
  ]);
  const connected = createHttpWorldClient({ baseUrl: "http://localhost:3000", sessionToken: "session-1", fetchImpl: mock.fetchImpl });
  await connected.connect();
  await assert.rejects(connected.sync(), /out of sequence/);
  assert.throws(() => createHttpWorldClient({ baseUrl: "localhost:3000", sessionToken: "x", fetchImpl: mock.fetchImpl }), /baseUrl/);
});

test("browser client preserves replicated character appearance and equipment across movement deltas", async () => {
  const character = {
    characterId: "char-01", name: "Kael", race: "human", sex: "male", level: 85,
    appearanceKey: "human-male-01",
    equipment: { head: "iron-helm", chest: "starter-chest", weapon: "longsword" }
  };
  const mock = mockFetch([
    { body: snapshot(1, [{ id: "other", x: 0, z: 0, moving: false, character }]) },
    { body: { type: "deltas", deltas: [delta(1, 2, [{
      type: "player.moved", player: { id: "other", x: 1, z: 0, moving: true }
    }])] } }
  ]);
  const client = createHttpWorldClient({ baseUrl: "http://localhost:3000", sessionToken: "session-1", fetchImpl: mock.fetchImpl });
  await client.connect();
  const state = await client.sync();
  assert.equal(state.players[0].x, 1);
  assert.equal(state.players[0].character.characterId, "char-01");
  assert.equal(state.players[0].character.race, "human");
  assert.equal(state.players[0].character.equipment.weapon, "longsword");
});


test("browser client sends only characterId and applies the authoritative appearance update", async () => {
  const character = {
    characterId: "char-elf", name: "Lyssia", race: "elf", sex: "female", level: 92,
    appearanceKey: "elf-female-01", equipment: { weapon: "elven-staff" }
  };
  const mock = mockFetch([
    { body: snapshot(1, [{ id: "boni", x: 0, z: 0, moving: false, character: {
      characterId: "char-human", name: "Kael", race: "human", sex: "male", level: 85,
      appearanceKey: "human-male-01", equipment: {}
    } }]) },
    { body: delta(1, 2, [{ type: "player.character-updated", player: {
      id: "boni", x: 0, z: 0, moving: false, character
    } }]) }
  ]);
  const client = createHttpWorldClient({ baseUrl: "http://localhost:3000", sessionToken: "session-1", fetchImpl: mock.fetchImpl });
  await client.connect();
  const state = await client.selectCharacter("char-elf");
  assert.equal(state.players[0].character.race, "elf");
  assert.equal(mock.calls[1].url, "http://localhost:3000/world/character/select");
  assert.deepEqual(JSON.parse(mock.calls[1].options.body), { characterId: "char-elf" });
});
