import test from "node:test";
import assert from "node:assert/strict";
import {
  createWorldSnapshot,
  createWorldDelta,
  createResumeRequest,
  validateReplicationMessage
} from "../src/multiplayer/replication-protocol.js";

test("snapshot envelope validates and freezes a complete initial state", () => {
  const message = createWorldSnapshot({
    worldId: "astrea-starter",
    revision: 12,
    serverTick: 900,
    state: { players: [{ id: "p-1", x: 4, z: 8 }], entities: [] }
  });
  assert.equal(message.type, "world.snapshot");
  assert.equal(message.revision, 12);
  assert.equal(Object.isFrozen(message.state.players[0]), true);
  assert.throws(() => { message.state.players[0].x = 99; }, TypeError);
});

test("delta requires a strictly newer revision and event objects", () => {
  const delta = createWorldDelta({
    worldId: "astrea-starter",
    baseRevision: 12,
    revision: 13,
    serverTick: 901,
    events: [{ type: "player.moved", playerId: "p-1", x: 5, z: 8 }]
  });
  assert.equal(delta.baseRevision, 12);
  assert.equal(delta.revision, 13);
  assert.throws(() => createWorldDelta({
    worldId: "astrea-starter", baseRevision: 13, revision: 13, serverTick: 901, events: [{ type: "noop" }]
  }), /greater than/);
  assert.throws(() => createWorldDelta({
    worldId: "astrea-starter", baseRevision: 13, revision: 14, serverTick: 901, events: []
  }), /at least one event/);
});

test("resume request carries only the client's last applied revision", () => {
  const request = createResumeRequest({ worldId: "astrea-starter", lastRevision: 13 });
  assert.deepEqual(request, {
    protocolVersion: 1, type: "world.resume", worldId: "astrea-starter", lastRevision: 13
  });
});

test("replication messages reject unsupported versions, unknown fields and invalid identifiers", () => {
  const base = { protocolVersion: 1, type: "world.resume", worldId: "astrea-starter", lastRevision: 0 };
  assert.throws(() => validateReplicationMessage({ ...base, protocolVersion: 2 }), /Unsupported replication protocol/);
  assert.throws(() => validateReplicationMessage({ ...base, playerId: "forged" }), /Unknown replication message field/);
  assert.throws(() => validateReplicationMessage({ ...base, worldId: "" }), /worldId is required/);
});

test("snapshot and delta reject invalid revisions and malformed payloads", () => {
  assert.throws(() => createWorldSnapshot({
    worldId: "astrea-starter", revision: -1, serverTick: 0, state: {}
  }), /Snapshot revision/);
  assert.throws(() => createWorldSnapshot({
    worldId: "astrea-starter", revision: 0, serverTick: 0, state: []
  }), /state must be an object/);
  assert.throws(() => validateReplicationMessage({
    protocolVersion: 1, type: "world.delta", worldId: "astrea-starter",
    baseRevision: 1, revision: 2, serverTick: -1, events: [{ type: "x" }]
  }), /serverTick/);
});

test("replication message size is bounded before acceptance", () => {
  const oversized = {
    protocolVersion: 1, type: "world.snapshot", worldId: "astrea-starter",
    revision: 1, serverTick: 1, state: { payload: "x".repeat(200) }
  };
  assert.throws(() => validateReplicationMessage(oversized, { maxBytes: 100 }), /exceeds maximum size/);
});
