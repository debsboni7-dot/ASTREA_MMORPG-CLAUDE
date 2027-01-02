import test from "node:test";
import assert from "node:assert/strict";
import { createWebSocketWorldClient } from "../src/multiplayer/websocket-world-client.js";

class FakeBrowserWebSocket {
  static instances = [];
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.listeners = new Map();
    FakeBrowserWebSocket.instances.push(this);
  }
  addEventListener(type, listener) {
    const queue = this.listeners.get(type) ?? [];
    queue.push(listener);
    this.listeners.set(type, queue);
  }
  emit(type, event = {}) {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }
  open() {
    this.readyState = 1;
    this.emit("open");
  }
  send(value) { this.sent.push(JSON.parse(value)); }
  receive(value) { this.emit("message", { data: JSON.stringify(value) }); }
  close() {
    this.readyState = 3;
    this.emit("close");
  }
}

test("browser WebSocket client authenticates, joins and applies authoritative snapshots and deltas", async () => {
  FakeBrowserWebSocket.instances.length = 0;
  const client = createWebSocketWorldClient({
    url: "wss://game.astrea.example/world/realtime",
    sessionToken: "short-lived-session",
    WebSocketImpl: FakeBrowserWebSocket
  });
  const connecting = client.connect();
  const socket = FakeBrowserWebSocket.instances[0];
  socket.open();
  assert.deepEqual(socket.sent[0], { type: "authenticate", sessionToken: "short-lived-session" });
  socket.receive({ type: "authenticated", playerId: "player-1" });
  assert.deepEqual(socket.sent[1], { type: "join" });

  socket.receive({
    type: "world.snapshot",
    snapshot: {
      type: "world.snapshot", worldId: "astrea-starter", revision: 1, serverTick: 1,
      state: { players: [{ id: "player-1", x: 0, z: 0, moving: false, character: { characterId: "char-1" } }] }
    }
  });
  const connected = await connecting;
  assert.equal(connected.connected, true);
  assert.equal(connected.players[0].character.characterId, "char-1");

  const moving = client.move({ x: 1, z: 0 });
  assert.deepEqual(socket.sent.at(-1), { type: "move", direction: { x: 1, z: 0 }, sprint: false });
  socket.receive({ type: "command.accepted", command: "move", revision: 2 });
  await moving;

  socket.receive({
    type: "world.deltas",
    deltas: [{
      type: "world.delta", worldId: "astrea-starter", baseRevision: 1, revision: 2, serverTick: 2,
      events: [{ type: "player.moved", player: { id: "player-1", x: 0.25, z: 0, moving: true } }]
    }]
  });
  assert.equal(client.getState().players[0].x, 0.25);
  assert.equal(client.getState().revision, 2);

  const syncing = client.sync();
  assert.deepEqual(socket.sent.at(-1), { type: "resume", revision: 2 });
  socket.receive({ type: "world.resume", plan: { type: "up-to-date", revision: 2 } });
  await syncing;
  client.close();
  assert.equal(client.getState().connected, false);
});

test("browser WebSocket client rejects invalid endpoints and malformed snapshots", async () => {
  assert.throws(() => createWebSocketWorldClient({ url: "https://game.astrea.example", sessionToken: "token", WebSocketImpl: FakeBrowserWebSocket }), /ws:\/\//);
  FakeBrowserWebSocket.instances.length = 0;
  const client = createWebSocketWorldClient({
    url: "wss://game.astrea.example/world/realtime",
    sessionToken: "token",
    WebSocketImpl: FakeBrowserWebSocket
  });
  const connecting = client.connect();
  const socket = FakeBrowserWebSocket.instances[0];
  socket.open();
  socket.receive({ type: "authenticated", playerId: "player-1" });
  socket.receive({ type: "world.snapshot", snapshot: { type: "world.snapshot", state: {} } });
  await assert.rejects(connecting, /Invalid ASTREA world snapshot/);
  client.close();
});


test("browser WebSocket client clears stale replicated state after an unexpected disconnect", async () => {
  FakeBrowserWebSocket.instances.length = 0;
  const client = createWebSocketWorldClient({
    url: "wss://game.astrea.example/world/realtime",
    sessionToken: "token",
    WebSocketImpl: FakeBrowserWebSocket
  });
  const connecting = client.connect();
  const socket = FakeBrowserWebSocket.instances[0];
  socket.open();
  socket.receive({ type: "authenticated", playerId: "player-1" });
  socket.receive({
    type: "world.snapshot",
    snapshot: {
      type: "world.snapshot", worldId: "astrea-starter", revision: 4, serverTick: 10,
      state: { players: [{ id: "player-1", x: 2, z: 3, moving: false }] }
    }
  });
  await connecting;
  socket.close();
  const state = client.getState();
  assert.equal(state.connected, false);
  assert.equal(state.worldId, null);
  assert.equal(state.revision, 0);
  assert.equal(state.players.length, 0);
});


test("browser WebSocket client rejects a pending leave immediately when the socket disconnects", async () => {
  FakeBrowserWebSocket.instances.length = 0;
  const client = createWebSocketWorldClient({
    url: "wss://game.astrea.example/world/realtime",
    sessionToken: "token",
    WebSocketImpl: FakeBrowserWebSocket
  });
  const connecting = client.connect();
  const socket = FakeBrowserWebSocket.instances[0];
  socket.open();
  socket.receive({ type: "authenticated", playerId: "player-1" });
  socket.receive({
    type: "world.snapshot",
    snapshot: {
      type: "world.snapshot", worldId: "astrea-starter", revision: 1, serverTick: 1,
      state: { players: [{ id: "player-1", x: 0, z: 0, moving: false }] }
    }
  });
  await connecting;

  const leaving = client.leave();
  assert.deepEqual(socket.sent.at(-1), { type: "leave" });
  socket.close();

  await assert.rejects(leaving, /ASTREA realtime connection closed/);
  assert.equal(client.getState().connected, false);
  assert.equal(client.getState().players.length, 0);
});
