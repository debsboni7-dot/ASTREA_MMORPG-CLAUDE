/**
 * Browser WebSocket client for ASTREA's authenticated realtime world transport.
 * The client stores only replicated server state; it never submits positions.
 */
export function createWebSocketWorldClient({
  url,
  sessionToken,
  WebSocketImpl = globalThis.WebSocket,
  onStateChange = () => {}
} = {}) {
  if (typeof url !== "string" || !/^wss?:\/\//.test(url)) {
    throw new TypeError("An absolute ws:// or wss:// URL is required");
  }
  if (typeof sessionToken !== "string" || sessionToken.length < 1 || sessionToken.length > 96) {
    throw new TypeError("A valid ASTREA session token is required");
  }
  if (typeof WebSocketImpl !== "function" || typeof onStateChange !== "function") {
    throw new TypeError("WebSocket implementation and state callback are required");
  }

  let socket = null;
  let connected = false;
  let authenticated = false;
  let worldId = null;
  let revision = 0;
  let serverTick = 0;
  const players = new Map();
  const pending = new Map();
  let connectResolve;
  let connectReject;
  let syncResolve;
  let syncReject;
  let leaveResolve;
  let leaveReject;

  const snapshotState = () => Object.freeze({
    connected,
    worldId,
    revision,
    serverTick,
    players: Object.freeze([...players.values()].map(player => Object.freeze({ ...player })))
  });

  function notify() {
    try { onStateChange(snapshotState()); } catch { /* UI observers must not break transport state */ }
  }

  function settleCommand(command, error, value) {
    const queue = pending.get(command);
    if (!queue?.length) return;
    const waiter = queue.shift();
    if (queue.length === 0) pending.delete(command);
    if (error) waiter.reject(error);
    else waiter.resolve(value ?? snapshotState());
  }

  function applySnapshot(snapshot) {
    if (!snapshot || snapshot.type !== "world.snapshot" ||
        typeof snapshot.worldId !== "string" || !Number.isSafeInteger(snapshot.revision) ||
        !Array.isArray(snapshot.state?.players)) {
      throw new TypeError("Invalid ASTREA world snapshot");
    }
    worldId = snapshot.worldId;
    revision = snapshot.revision;
    serverTick = snapshot.serverTick;
    players.clear();
    for (const player of snapshot.state.players) players.set(player.id, { ...player });
    connected = true;
    notify();
    return snapshotState();
  }

  function applyDelta(delta) {
    if (!delta || delta.type !== "world.delta" || delta.worldId !== worldId ||
        delta.baseRevision !== revision || !Number.isSafeInteger(delta.revision) ||
        delta.revision <= revision || !Array.isArray(delta.events)) {
      throw new RangeError("ASTREA world delta is out of sequence");
    }
    for (const event of delta.events) {
      if (["player.joined", "player.moved", "player.character-updated"].includes(event.type)) {
        if (!event.player || typeof event.player.id !== "string") throw new TypeError("Invalid player event");
        players.set(event.player.id, { ...(players.get(event.player.id) ?? {}), ...event.player });
      } else if (event.type === "player.left") {
        players.delete(event.playerId);
      } else if (event.type === "player.movement-intent") {
        const player = players.get(event.playerId);
        if (player) players.set(event.playerId, { ...player, moving: Math.hypot(event.direction?.x ?? 0, event.direction?.z ?? 0) > 0 });
      } else if (event.type === "player.movement-blocked") {
        const player = players.get(event.playerId);
        if (player) players.set(event.playerId, { ...player, moving: false });
      }
    }
    revision = delta.revision;
    serverTick = delta.serverTick;
    notify();
    return snapshotState();
  }

  function handleMessage(event) {
    let message;
    try {
      message = JSON.parse(typeof event.data === "string" ? event.data : String(event.data));
    } catch {
      const error = new Error("ASTREA realtime server sent invalid JSON");
      connectReject?.(error);
      syncReject?.(error);
      return;
    }
    try {
      if (message.type === "authenticated") {
        authenticated = true;
        socket.send(JSON.stringify({ type: "join" }));
        return;
      }
      if (message.type === "world.snapshot") {
        applySnapshot(message.snapshot);
        connectResolve?.(snapshotState());
        connectResolve = undefined;
        if (syncResolve) {
          syncResolve(snapshotState());
          syncResolve = undefined;
          syncReject = undefined;
        }
        return;
      }
      if (message.type === "world.deltas") {
        for (const delta of message.deltas ?? []) applyDelta(delta);
        return;
      }
      if (message.type === "world.resume") {
        const plan = message.plan;
        if (plan?.type === "snapshot-required") applySnapshot(plan.snapshot);
        else if (plan?.type === "deltas") for (const delta of plan.deltas) applyDelta(delta);
        if (syncResolve) {
          syncResolve(snapshotState());
          syncResolve = undefined;
          syncReject = undefined;
        }
        return;
      }
      if (message.type === "command.accepted") {
        settleCommand(message.command, null, snapshotState());
        return;
      }
      if (message.type === "left") {
        connected = false;
        players.clear();
        notify();
        leaveResolve?.(snapshotState());
        leaveResolve = undefined;
        return;
      }
      if (message.type === "error") {
        const error = new Error(message.code ?? "realtime_request_rejected");
        if (!authenticated) connectReject?.(error);
        for (const command of pending.keys()) settleCommand(command, error);
        syncReject?.(error);
        return;
      }
    } catch (error) {
      connectReject?.(error);
      syncReject?.(error);
    }
  }

  function sendCommand(command, payload = {}) {
    if (!connected || !socket || socket.readyState !== 1) {
      return Promise.reject(new Error("ASTREA realtime client is not connected"));
    }
    return new Promise((resolve, reject) => {
      const queue = pending.get(command) ?? [];
      queue.push({ resolve, reject });
      pending.set(command, queue);
      socket.send(JSON.stringify({ type: command, ...payload }));
    });
  }

  return Object.freeze({
    connect() {
      if (socket) return Promise.reject(new Error("ASTREA realtime client has already connected"));
      return new Promise((resolve, reject) => {
        connectResolve = resolve;
        connectReject = reject;
        socket = new WebSocketImpl(url);
        socket.addEventListener("open", () => {
          socket.send(JSON.stringify({ type: "authenticate", sessionToken }));
        });
        socket.addEventListener("message", handleMessage);
        socket.addEventListener("error", () => {
          const error = new Error("ASTREA realtime connection failed");
          connectReject?.(error);
          syncReject?.(error);
        });
        socket.addEventListener("close", () => {
          connected = false;
          authenticated = false;
          worldId = null;
          revision = 0;
          serverTick = 0;
          players.clear();
          notify();
          const error = new Error("ASTREA realtime connection closed");
          connectReject?.(error);
          connectResolve = undefined;
          connectReject = undefined;
          syncReject?.(error);
          syncResolve = undefined;
          syncReject = undefined;
          if (leaveResolve) {
            const rejectLeave = leaveReject;
            leaveResolve = undefined;
            leaveReject = undefined;
            rejectLeave?.(error);
          }
          for (const command of [...pending.keys()]) settleCommand(command, error);
        });
      });
    },
    move(direction, { sprint = false } = {}) {
      return sendCommand("move", { direction, sprint });
    },
    selectCharacter(characterId) {
      if (typeof characterId !== "string" || characterId.length < 1 || characterId.length > 96) {
        return Promise.reject(new TypeError("A valid characterId is required"));
      }
      return sendCommand("selectCharacter", { characterId });
    },
    sync() {
      if (!connected || !socket || socket.readyState !== 1) {
        return Promise.reject(new Error("ASTREA realtime client is not connected"));
      }
      if (syncResolve) return Promise.reject(new Error("A sync request is already pending"));
      return new Promise((resolve, reject) => {
        syncResolve = resolve;
        syncReject = reject;
        socket.send(JSON.stringify({ type: "resume", revision }));
      });
    },
    leave() {
      if (!connected) return Promise.resolve(snapshotState());
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          leaveResolve = undefined;
          leaveReject = undefined;
          reject(new Error("ASTREA leave acknowledgement timed out"));
        }, 5000);
        leaveResolve = value => {
          clearTimeout(timer);
          leaveResolve = undefined;
          leaveReject = undefined;
          resolve(value);
        };
        leaveReject = error => {
          clearTimeout(timer);
          reject(error);
        };
        socket.send(JSON.stringify({ type: "leave" }));
      });
    },
    close() {
      socket?.close(1000, "client closed");
      socket = null;
    },
    getState: snapshotState
  });
}
