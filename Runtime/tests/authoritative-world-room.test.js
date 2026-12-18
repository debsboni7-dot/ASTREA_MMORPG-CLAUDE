import test from "node:test";
import assert from "node:assert/strict";
import { AuthoritativeWorldRoom } from "../src/server/authoritative-world-room.js";

const player = playerId => Object.freeze({ playerId });

test("room joins two authenticated players and publishes one shared snapshot", () => {
  const room = new AuthoritativeWorldRoom({ worldId: "astrea-starter" });
  const first = room.join(player("boni"));
  const second = room.join(player("player-2"));
  assert.equal(first.type, "world.snapshot");
  assert.equal(second.state.players.length, 2);
  assert.deepEqual(second.state.players.map(item => item.id), ["boni", "player-2"]);
  assert.equal(second.revision, 2);
});

test("room rejects missing or invalid trusted identity and duplicate joins do not duplicate players", () => {
  const room = new AuthoritativeWorldRoom();
  assert.throws(() => room.join({ playerId: "" }), /authenticated/);
  room.join(player("boni"));
  const snapshot = room.join(player("boni"));
  assert.equal(snapshot.state.players.length, 1);
  assert.equal(snapshot.revision, 1);
});

test("movement intent is normalized and client coordinates cannot be supplied", () => {
  const room = new AuthoritativeWorldRoom();
  room.join(player("boni"));
  const delta = room.move(player("boni"), { x: 1, z: 1 }, { sprint: true, serverTick: 8 });
  assert.equal(delta.events[0].type, "player.movement-intent");
  assert.ok(Math.abs(Math.hypot(delta.events[0].direction.x, delta.events[0].direction.z) - 1) < 1e-10);
  assert.equal(delta.events[0].sprint, true);
  assert.equal("x" in delta.events[0], false);
  assert.equal(room.serverTick, 8);
});

test("room rejects movement from absent players and malformed movement", () => {
  const room = new AuthoritativeWorldRoom();
  assert.throws(() => room.move(player("boni"), { x: 0, z: 0 }), /not in this world/);
  room.join(player("boni"));
  assert.throws(() => room.move(player("boni"), { x: 2, z: 0 }), /within/);
  assert.throws(() => room.move(player("boni"), { x: NaN, z: 0 }), /within/);
});

test("room publishes departures and allows reconnect from retained history", () => {
  const room = new AuthoritativeWorldRoom();
  room.join(player("boni"));
  room.join(player("player-2"));
  const plan = room.resume(1);
  assert.equal(plan.type, "deltas");
  assert.deepEqual(plan.deltas.map(delta => delta.revision), [2]);
  room.leave(player("player-2"));
  assert.equal(room.snapshot().state.players.length, 1);
  assert.equal(room.snapshot().state.players[0].id, "boni");
});

test("room rejects decreasing server ticks and invalid spawn positions", () => {
  assert.throws(() => new AuthoritativeWorldRoom({ spawn: { x: Infinity, z: 0 } }), /spawn/);
  const room = new AuthoritativeWorldRoom();
  room.join(player("boni"));
  assert.throws(() => room.move(player("boni"), { x: 0, z: 1 }, { serverTick: 0 }), /non-decreasing/);
});


test("authoritative ticks move players from server-owned intent and replicate positions", () => {
  const room = new AuthoritativeWorldRoom({ walkSpeed: 4, sprintMultiplier: 2 });
  room.join(player("boni"));
  room.move(player("boni"), { x: 1, z: 0 });
  const delta = room.advanceTick({ deltaSeconds: 0.25, serverTick: room.serverTick + 1 });
  assert.equal(delta.events[0].type, "player.moved");
  assert.equal(delta.events[0].player.x, 1);
  assert.equal(delta.events[0].player.z, 0);
  assert.equal(room.snapshot().state.players[0].x, 1);
});

test("sprint changes server movement speed and zero direction stops movement", () => {
  const room = new AuthoritativeWorldRoom({ walkSpeed: 5, sprintMultiplier: 1.6 });
  room.join(player("boni"));
  room.move(player("boni"), { x: 0, z: 1 }, { sprint: true });
  room.advanceTick({ deltaSeconds: 0.25 });
  assert.equal(room.snapshot().state.players[0].z, 2);
  room.move(player("boni"), { x: 0, z: 0 });
  assert.equal(room.advanceTick(), null);
  assert.equal(room.snapshot().state.players[0].z, 2);
});

test("authoritative simulation rejects unsafe time steps without changing the world", () => {
  const room = new AuthoritativeWorldRoom();
  room.join(player("boni"));
  room.move(player("boni"), { x: 1, z: 0 });
  const before = room.snapshot();
  assert.throws(() => room.advanceTick({ deltaSeconds: 1 }), /deltaSeconds/);
  assert.equal(room.snapshot().revision, before.revision);
  assert.equal(room.snapshot().state.players[0].x, 0);
});

test("room resolves character profile from trusted server context and replicates it on join", () => {
  const trustedProfile = {
    characterId: "char-01", name: "Kael", race: "human", sex: "male", level: 85,
    appearanceKey: "human-male-01",
    equipment: { head: "iron-helm", chest: "starter-chest", weapon: "longsword" }
  };
  const room = new AuthoritativeWorldRoom({
    resolveCharacterProfile(context) {
      assert.equal(context.playerId, "boni");
      return trustedProfile;
    }
  });
  const snapshot = room.join(player("boni"));
  assert.equal(snapshot.state.players[0].character.characterId, "char-01");
  assert.equal(snapshot.state.players[0].character.equipment.weapon, "longsword");
  assert.equal(snapshot.state.players[0].character.equipment.feet, null);
});

test("room rejects an invalid profile returned by its trusted profile resolver", () => {
  const room = new AuthoritativeWorldRoom({
    resolveCharacterProfile: () => ({
      characterId: "char-01", name: "Kael", race: "human", sex: "male", level: 85,
      appearanceKey: "https://untrusted.example/avatar.glb"
    })
  });
  assert.throws(() => room.join(player("boni")), /asset key/);
  assert.equal(room.playerCount, 0);
});


test("stale movement intent expires and stops the player after the configured timeout", () => {
  const room = new AuthoritativeWorldRoom({ walkSpeed: 4, movementInputTimeoutSeconds: 0.2 });
  room.join(player("boni"));
  room.move(player("boni"), { x: 1, z: 0 });
  room.advanceTick({ deltaSeconds: 0.1 });
  assert.equal(room.snapshot().state.players[0].moving, true);
  const stopped = room.advanceTick({ deltaSeconds: 0.1 });
  assert.equal(stopped.events[0].type, "player.movement-blocked");
  assert.equal(stopped.events[0].reason, "input-timeout");
  assert.equal(room.snapshot().state.players[0].moving, false);
  const x = room.snapshot().state.players[0].x;
  assert.equal(room.advanceTick({ deltaSeconds: 0.1 }), null);
  assert.equal(room.snapshot().state.players[0].x, x);
});
