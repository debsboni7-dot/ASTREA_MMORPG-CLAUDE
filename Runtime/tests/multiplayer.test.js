import test from "node:test";
import assert from "node:assert/strict";
import { PROTOCOL_VERSION, SessionSequenceGate, validateClientCommand } from "../src/multiplayer/command-protocol.js";

const move = (sequence = 1, payload = { direction: { x: 1, z: 0 }, sprint: false }) => ({
  protocolVersion: PROTOCOL_VERSION,
  requestId: `req-${sequence}`,
  sequence,
  type: "player.move",
  payload
});

test("network protocol accepts and freezes a valid movement command", () => {
  const command = validateClientCommand(move());
  assert.equal(command.type, "player.move");
  assert.equal(Object.isFrozen(command), true);
  assert.equal(Object.isFrozen(command.payload.direction), true);
});

test("network protocol rejects unsupported versions, unknown fields and unsafe payloads", () => {
  assert.throws(() => validateClientCommand({ ...move(), protocolVersion: 2 }), /Unsupported protocol version/);
  assert.throws(() => validateClientCommand({ ...move(), playerId: "client-controlled" }), /Unknown command envelope field/);
  assert.throws(() => validateClientCommand(move(1, { direction: { x: 4, z: 0 } })), /between -1 and 1/);
  assert.throws(() => validateClientCommand({ ...move(), payload: { direction: { x: 0, z: 0 }, script: "run()" } }), /Unknown player.move payload field/);
  assert.throws(() => validateClientCommand({ ...move(), payload: { direction: { x: 0, z: 0 }, callback: () => true } }), /JSON-compatible data/);
});

test("network protocol validates interaction, combat and inventory commands", () => {
  assert.equal(validateClientCommand({
    protocolVersion: 1, requestId: "i-1", sequence: 1, type: "player.interact",
    payload: { targetId: "door-01", action: "open" }
  }).type, "player.interact");
  assert.equal(validateClientCommand({
    protocolVersion: 1, requestId: "a-1", sequence: 1, type: "combat.attack",
    payload: { targetId: "npc-01", techniqueId: "basic-slash" }
  }).type, "combat.attack");
  assert.equal(validateClientCommand({
    protocolVersion: 1, requestId: "u-1", sequence: 1, type: "inventory.use",
    payload: { itemId: "potion-01", quantity: 2 }
  }).type, "inventory.use");
});

test("network protocol enforces command size limits", () => {
  const large = {
    protocolVersion: 1, requestId: "large", sequence: 1, type: "player.interact",
    payload: { targetId: "door-01", action: "open", extra: "x".repeat(1000) }
  };
  assert.throws(() => validateClientCommand(large, { maxBytes: 128 }), /maximum size/);
});

test("server sequence gate rejects replay and out-of-order commands per session", () => {
  const gate = new SessionSequenceGate();
  assert.equal(gate.accept("session-a", move(1)).accepted, true);
  assert.equal(gate.accept("session-a", move(1)).accepted, false);
  assert.equal(gate.accept("session-a", move(3)).accepted, true);
  assert.equal(gate.accept("session-a", move(2)).accepted, false);
  assert.equal(gate.accept("session-b", move(1)).accepted, true);
  assert.equal(gate.lastSequence("session-a"), 3);
  assert.equal(gate.forget("session-a"), true);
  assert.equal(gate.lastSequence("session-a"), 0);
});
