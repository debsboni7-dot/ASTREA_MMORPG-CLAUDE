import test from "node:test";
import assert from "node:assert/strict";
import { CommandDispatcher } from "../src/server/command-dispatcher.js";

const command = (sequence = 1) => ({
  protocolVersion: 1,
  requestId: `move-${sequence}`,
  sequence,
  type: "player.move",
  payload: { direction: { x: 1, z: 0 } }
});

test("server dispatcher derives player identity from authenticated session context", async () => {
  let received;
  const dispatcher = new CommandDispatcher().registerHandler("player.move", async input => {
    received = input;
    return [{ type: "movement.accepted", position: { x: 1, z: 0 } }];
  });
  const result = await dispatcher.dispatch("session-01", command(), { playerId: "player-from-session", serverTick: 12 });
  assert.equal(result.status, "accepted");
  assert.equal(result.playerId, "player-from-session");
  assert.equal(received.context.playerId, "player-from-session");
  assert.equal(received.context.serverTick, 12);
  assert.equal("playerId" in received.command, false);
});

test("server dispatcher rejects replayed and out-of-order commands", async () => {
  const dispatcher = new CommandDispatcher().registerHandler("player.move", () => []);
  await dispatcher.dispatch("session-01", command(2), { playerId: "player-01" });
  const replay = await dispatcher.dispatch("session-01", command(2), { playerId: "player-01" });
  const outOfOrder = await dispatcher.dispatch("session-01", command(1), { playerId: "player-01" });
  assert.equal(replay.status, "rejected");
  assert.equal(outOfOrder.status, "rejected");
});

test("server dispatcher rejects missing handlers and unauthenticated contexts", async () => {
  const dispatcher = new CommandDispatcher();
  const missing = await dispatcher.dispatch("session-01", command(), { playerId: "player-01" });
  assert.equal(missing.reason, "no-authoritative-handler");
  await assert.rejects(() => dispatcher.dispatch("session-02", command(), {}), /Authenticated server session context/);
});

test("server dispatcher rejects non-JSON handler events", async () => {
  const dispatcher = new CommandDispatcher().registerHandler("player.move", () => [{ callback: () => true }]);
  await assert.rejects(
    () => dispatcher.dispatch("session-01", command(), { playerId: "player-01" }),
    /JSON-compatible data/
  );
});

test("server dispatcher only registers supported command types", () => {
  const dispatcher = new CommandDispatcher();
  assert.throws(() => dispatcher.registerHandler("player.executeScript", () => []), /Unsupported command handler type/);
});
