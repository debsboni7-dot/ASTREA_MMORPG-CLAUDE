import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createAstreaMultiplayerRuntime } from "../src/server/astrea-multiplayer-runtime.js";
import { attachAstreaWebSocketTransport } from "../src/server/websocket-world-transport.js";

class FakeSocket extends EventEmitter {
  readyState = 1;
  sent = [];
  closeCode = null;
  bufferedAmount = 0;
  send(value) { this.sent.push(JSON.parse(value)); }
  close(code, reason) {
    this.closeCode = { code, reason };
    this.readyState = 3;
    this.emit("close");
  }
  message(value) {
    this.emit("message", Buffer.from(JSON.stringify(value)), false);
  }
}

async function flushMessages() {
  await new Promise(resolve => setImmediate(resolve));
}

function createHarness(options = {}) {
  const runtime = createAstreaMultiplayerRuntime();
  runtime.characterProfiles.registerCharacter("player-1", {
    characterId: "char-1", name: "Kael", race: "human", sex: "male",
    level: 20, appearanceKey: "human-male-01", equipment: {}
  });
  runtime.characterProfiles.selectCharacter("player-1", "char-1");
  const session = runtime.sessions.createFromVerifiedIdentity({ playerId: "player-1", ttlMs: 60_000 });
  const webSocketServer = new EventEmitter();
  let pump;
  const cancelled = [];
  const { asyncSessions = false, ...transportOptions } = options;
  const sessions = asyncSessions
    ? { async getAuthenticatedContext(sessionId) { return runtime.sessions.getAuthenticatedContext(sessionId); } }
    : runtime.sessions;
  const transport = attachAstreaWebSocketTransport({
    webSocketServer,
    sessions,
    room: runtime.room,
    characterProfiles: runtime.characterProfiles,
    allowedOrigins: ["https://game.astrea.example"],
    ...transportOptions,
    schedule(callback, interval) {
      assert.equal(interval, 50);
      pump = callback;
      return { unref() {} };
    },
    cancel(handle) { cancelled.push(handle); },
    onError(error) { throw error; }
  });
  const socket = new FakeSocket();
  webSocketServer.emit("connection", socket, { headers: { origin: "https://game.astrea.example" } });
  return { runtime, session, webSocketServer, transport, socket, pump: () => pump(), cancelled };
}

test("WebSocket transport authenticates with server sessions and sends the selected character snapshot", async () => {
  const h = createHarness();
  h.socket.message({ type: "authenticate", sessionToken: h.session.sessionId });
  await flushMessages();
  assert.deepEqual(h.socket.sent.at(-1), { type: "authenticated", playerId: "player-1" });

  h.socket.message({ type: "join" });
  await flushMessages();
  const message = h.socket.sent.at(-1);
  assert.equal(message.type, "world.snapshot");
  assert.equal(message.snapshot.state.players[0].character.characterId, "char-1");
  assert.equal(h.transport.joinedPlayerCount, 1);
  h.transport.close();
});

test("WebSocket transport streams authoritative movement deltas after simulation ticks", async () => {
  const h = createHarness();
  h.socket.message({ type: "authenticate", sessionToken: h.session.sessionId });
  await flushMessages();
  h.socket.message({ type: "join" });
  await flushMessages();

  h.socket.message({ type: "move", direction: { x: 1, z: 0 }, sprint: false });
  await flushMessages();
  assert.equal(h.socket.sent.at(-1).type, "command.accepted");
  h.runtime.room.advanceTick({ deltaSeconds: 1 / 20, serverTick: h.runtime.room.serverTick + 1 });
  await h.pump();

  const replicated = h.socket.sent.at(-1);
  assert.equal(replicated.type, "world.deltas");
  const events = replicated.deltas.flatMap(delta => delta.events);
  assert.ok(events.some(event => event.type === "player.movement-intent"));
  assert.ok(events.some(event => event.type === "player.moved"));
  h.transport.close();
});

test("WebSocket transport rejects invalid origins and unauthenticated world commands", async () => {
  const h = createHarness();
  const unauthorized = new FakeSocket();
  h.webSocketServer.emit("connection", unauthorized, { headers: { origin: "https://attacker.example" } });
  assert.equal(unauthorized.closeCode.code, 1008);

  h.socket.message({ type: "join" });
  await flushMessages();
  assert.equal(h.socket.closeCode.code, 1008);
  assert.equal(h.transport.joinedPlayerCount, 0);
  h.transport.close();
});

test("WebSocket transport revalidates expired sessions and removes players on disconnect", async () => {
  const h = createHarness();
  h.socket.message({ type: "authenticate", sessionToken: h.session.sessionId });
  await flushMessages();
  h.socket.message({ type: "join" });
  await flushMessages();
  assert.equal(h.runtime.room.playerCount, 1);

  h.runtime.sessions.revoke(h.session.sessionId);
  await h.pump();
  assert.equal(h.socket.closeCode.code, 1008);
  assert.equal(h.runtime.room.playerCount, 0);
  assert.equal(h.transport.close(), true);
  assert.equal(h.transport.close(), false);
  assert.equal(h.cancelled.length, 1);
});


test("WebSocket resume uses the server's sent-revision watermark to avoid duplicate deltas", async () => {
  const h = createHarness();
  h.socket.message({ type: "authenticate", sessionToken: h.session.sessionId });
  await flushMessages();
  h.socket.message({ type: "join" });
  await flushMessages();
  const joinedRevision = h.socket.sent.at(-1).snapshot.revision;

  h.socket.message({ type: "move", direction: { x: 1, z: 0 } });
  await flushMessages();
  await h.pump();
  const pushed = h.socket.sent.at(-1);
  assert.equal(pushed.type, "world.deltas");

  h.socket.message({ type: "resume", revision: joinedRevision });
  await flushMessages();
  const resumed = h.socket.sent.at(-1);
  assert.equal(resumed.type, "world.resume");
  assert.equal(resumed.plan.type, "up-to-date");
  h.transport.close();
});


test("WebSocket transport caps unauthenticated connections and expires authentication attempts", async () => {
  let timeoutCallback;
  const h = createHarness({
    maxClients: 1,
    authenticationTimeoutMs: 500,
    scheduleTimeout(callback, delay) {
      assert.equal(delay, 500);
      timeoutCallback = callback;
      return "auth-timeout";
    },
    cancelTimeout() {}
  });
  const overflow = new FakeSocket();
  h.webSocketServer.emit("connection", overflow, { headers: { origin: "https://game.astrea.example" } });
  assert.equal(overflow.closeCode.code, 1013);
  assert.equal(h.transport.clientCount, 1);

  timeoutCallback();
  assert.equal(h.socket.closeCode.code, 1008);
  assert.equal(h.transport.clientCount, 0);
  h.transport.close();
});

test("WebSocket transport disconnects slow consumers instead of buffering unbounded world deltas", async () => {
  const h = createHarness({ maxBufferedBytes: 1024 });
  h.socket.message({ type: "authenticate", sessionToken: h.session.sessionId });
  await flushMessages();
  h.socket.message({ type: "join" });
  await flushMessages();
  h.socket.bufferedAmount = 2048;
  h.runtime.room.move({ playerId: "player-1" }, { x: 1, z: 0 });
  await h.pump();
  assert.equal(h.socket.closeCode.code, 1013);
  assert.equal(h.transport.clientCount, 0);
  assert.equal(h.runtime.room.playerCount, 0);
  h.transport.close();
});


test("WebSocket disconnect during asynchronous join cannot leave a ghost player in the room", async () => {
  const h = createHarness();
  h.socket.message({ type: "authenticate", sessionToken: h.session.sessionId });
  await flushMessages();
  h.socket.message({ type: "join" });
  h.socket.close(1000, "client disconnected");
  await flushMessages();
  assert.equal(h.runtime.room.playerCount, 0);
  assert.equal(h.transport.clientCount, 0);
  h.transport.close();
});


test("WebSocket transport awaits asynchronous session lookups for authentication and replication", async () => {
  const h = createHarness({ asyncSessions: true });
  h.socket.message({ type: "authenticate", sessionToken: h.session.sessionId });
  await flushMessages();
  assert.equal(h.socket.sent.at(-1).type, "authenticated");
  h.socket.message({ type: "join" });
  await flushMessages();
  assert.equal(h.transport.joinedPlayerCount, 1);
  h.runtime.sessions.revoke(h.session.sessionId);
  await h.pump();
  assert.equal(h.socket.closeCode.code, 1008);
  assert.equal(h.runtime.room.playerCount, 0);
  h.transport.close();
});


test("WebSocket transport closes clients when the process loses its world shard lease", async () => {
  const h = createHarness({
    assertWorldWriteAuthority() {
      const error = new Error("world_shard_lease_lost");
      error.code = "world_shard_lease_lost";
      error.statusCode = 503;
      throw error;
    }
  });
  h.socket.message({ type: "authenticate", sessionToken: h.session.sessionId });
  await flushMessages();
  h.socket.message({ type: "join" });
  await flushMessages();
  assert.equal(h.socket.closeCode.code, 1012);
  assert.equal(h.runtime.room.playerCount, 0);
  assert.equal(h.transport.clientCount, 0);
  h.transport.close();
});
