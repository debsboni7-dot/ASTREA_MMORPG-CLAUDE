import test from "node:test";
import assert from "node:assert/strict";
import { SessionRegistry } from "../src/server/session-registry.js";
import { AuthenticatedCommandGateway } from "../src/server/authenticated-command-gateway.js";
import { CommandDispatcher } from "../src/server/command-dispatcher.js";

const command = (sequence = 1) => ({
  protocolVersion: 1,
  requestId: `move-${sequence}`,
  sequence,
  type: "player.move",
  payload: { direction: { x: 1, z: 0 } }
});

function fixture() {
  let now = 1000;
  let id = 0;
  const sessions = new SessionRegistry({
    now: () => now,
    createId: () => `session-${++id}`
  });
  return { sessions, setNow: value => { now = value; } };
}

test("session registry creates a context only from a verified identity", () => {
  const { sessions } = fixture();
  const session = sessions.createFromVerifiedIdentity({ playerId: "player-01", ttlMs: 5000 });
  assert.equal(session.sessionId, "session-1");
  assert.equal(sessions.requireAuthenticatedContext(session.sessionId).playerId, "player-01");
  assert.equal(sessions.size, 1);
});

test("session registry rejects invalid identities and lifetimes", () => {
  const { sessions } = fixture();
  assert.throws(() => sessions.createFromVerifiedIdentity({ playerId: "", ttlMs: 1000 }), /verified playerId/);
  assert.throws(() => sessions.createFromVerifiedIdentity({ playerId: "player-01", ttlMs: 0 }), /positive safe integer/);
  assert.throws(() => sessions.createFromVerifiedIdentity({ playerId: "player-01", ttlMs: 1.5 }), /positive safe integer/);
});

test("session expires at its exact expiry time", () => {
  const { sessions, setNow } = fixture();
  const session = sessions.createFromVerifiedIdentity({ playerId: "player-01", ttlMs: 5000 });
  setNow(5999);
  assert.ok(sessions.getAuthenticatedContext(session.sessionId));
  setNow(6000);
  assert.equal(sessions.getAuthenticatedContext(session.sessionId), null);
  assert.equal(sessions.size, 0);
});

test("session revocation and expiry pruning remove stale sessions", () => {
  const { sessions, setNow } = fixture();
  const first = sessions.createFromVerifiedIdentity({ playerId: "player-01", ttlMs: 1000 });
  const second = sessions.createFromVerifiedIdentity({ playerId: "player-02", ttlMs: 2000 });
  assert.equal(sessions.revoke(first.sessionId), true);
  setNow(3000);
  assert.equal(sessions.pruneExpired(), 1);
  assert.equal(sessions.size, 0);
  assert.equal(sessions.revoke(second.sessionId), false);
});

test("authenticated gateway derives player identity from the server session", async () => {
  const { sessions } = fixture();
  const session = sessions.createFromVerifiedIdentity({ playerId: "player-from-auth", ttlMs: 5000 });
  let seen;
  const dispatcher = new CommandDispatcher().registerHandler("player.move", input => {
    seen = input.context;
    return [{ type: "movement.accepted" }];
  });
  const gateway = new AuthenticatedCommandGateway({ sessions, dispatcher });
  const result = await gateway.dispatch(session.sessionId, command(), { serverTick: 42 });
  assert.equal(result.playerId, "player-from-auth");
  assert.equal(seen.playerId, "player-from-auth");
  assert.equal(seen.serverTick, 42);
});

test("authenticated gateway rejects unknown and expired sessions before dispatch", async () => {
  const { sessions, setNow } = fixture();
  const session = sessions.createFromVerifiedIdentity({ playerId: "player-01", ttlMs: 1000 });
  let called = false;
  const dispatcher = new CommandDispatcher().registerHandler("player.move", () => {
    called = true;
    return [];
  });
  const gateway = new AuthenticatedCommandGateway({ sessions, dispatcher });
  await assert.rejects(() => gateway.dispatch("unknown-session", command()), /missing or expired/);
  setNow(2000);
  await assert.rejects(() => gateway.dispatch(session.sessionId, command()), /missing or expired/);
  assert.equal(called, false);
});

test("gateway revocation also clears the dispatcher's replay sequence", async () => {
  const { sessions } = fixture();
  const session = sessions.createFromVerifiedIdentity({ playerId: "player-01", ttlMs: 5000 });
  const dispatcher = new CommandDispatcher().registerHandler("player.move", () => []);
  const gateway = new AuthenticatedCommandGateway({ sessions, dispatcher });
  await gateway.dispatch(session.sessionId, command(1));
  assert.equal(gateway.revoke(session.sessionId), true);
  await assert.rejects(() => gateway.dispatch(session.sessionId, command(2)), /missing or expired/);
});
