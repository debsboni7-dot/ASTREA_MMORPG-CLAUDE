const DEFAULT_MESSAGE_BYTES = 8 * 1024;
const OPEN = 1;

function isExactOrigin(origin) {
  if (typeof origin !== "string" || origin === "*") return false;
  try {
    const parsed = new URL(origin);
    return parsed.origin === origin &&
      ["http:", "https:"].includes(parsed.protocol) &&
      (parsed.protocol !== "http:" || ["localhost", "127.0.0.1"].includes(parsed.hostname));
  } catch {
    return false;
  }
}

function encodeMessage(data) {
  if (typeof data === "string") return Buffer.from(data, "utf8");
  if (Buffer.isBuffer(data)) return data;
  if (ArrayBuffer.isView(data)) return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  return null;
}

function send(socket, payload, maxBufferedBytes = Infinity) {
  if (socket.readyState !== OPEN) return false;
  if (Number.isFinite(socket.bufferedAmount) && socket.bufferedAmount > maxBufferedBytes) {
    socket.close(1013, "slow consumer");
    return false;
  }
  socket.send(JSON.stringify(payload));
  return true;
}

function parseMessage(data, maxMessageBytes) {
  const bytes = encodeMessage(data);
  if (!bytes || bytes.byteLength > maxMessageBytes) {
    const error = new Error("invalid_message_size");
    error.code = "invalid_message_size";
    throw error;
  }
  let value;
  try { value = JSON.parse(bytes.toString("utf8")); }
  catch {
    const error = new Error("invalid_json");
    error.code = "invalid_json";
    throw error;
  }
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      typeof value.type !== "string") {
    const error = new Error("invalid_message");
    error.code = "invalid_message";
    throw error;
  }
  return value;
}

function exactKeys(value, keys) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

/**
 * Attach an authenticated WebSocket transport to an existing ASTREA runtime.
 *
 * The host supplies a WebSocketServer instance (for example from the "ws"
 * package). The browser authenticates with a short-lived ASTREA session token
 * in its first message; player identity is always resolved by the server.
 * A small revision pump forwards authoritative room deltas after simulation
 * ticks, so movement is replicated without client-side position authority.
 */
export function attachAstreaWebSocketTransport({
  webSocketServer,
  sessions,
  room,
  characterProfiles,
  allowedOrigins = [],
  maxMessageBytes = DEFAULT_MESSAGE_BYTES,
  maxClients = 256,
  maxBufferedBytes = 256 * 1024,
  authenticationTimeoutMs = 10_000,
  tickRateHz = 20,
  schedule = setInterval,
  cancel = clearInterval,
  scheduleTimeout = setTimeout,
  cancelTimeout = clearTimeout,
  assertWorldWriteAuthority = () => {},
  onError = () => {}
} = {}) {
  if (!webSocketServer || typeof webSocketServer.on !== "function" ||
      typeof webSocketServer.off !== "function") {
    throw new TypeError("A WebSocketServer-compatible instance is required");
  }
  if (!sessions || typeof sessions.getAuthenticatedContext !== "function") {
    throw new TypeError("A session registry is required");
  }
  if (!room || !["join", "move", "leave", "snapshot", "resume"].every(key => typeof room[key] === "function")) {
    throw new TypeError("An authoritative world room is required");
  }
  if (!Array.isArray(allowedOrigins) || allowedOrigins.some(origin => !isExactOrigin(origin))) {
    throw new TypeError("allowedOrigins must contain exact HTTP(S) origins");
  }
  if (!Number.isInteger(maxMessageBytes) || maxMessageBytes < 256 || maxMessageBytes > 64 * 1024) {
    throw new RangeError("maxMessageBytes must be between 256 and 65536");
  }
  if (!Number.isInteger(maxClients) || maxClients < 1 || maxClients > 100_000 ||
      !Number.isInteger(maxBufferedBytes) || maxBufferedBytes < 1024 || maxBufferedBytes > 16 * 1024 * 1024 ||
      !Number.isInteger(authenticationTimeoutMs) || authenticationTimeoutMs < 100 || authenticationTimeoutMs > 120_000) {
    throw new RangeError("Invalid WebSocket connection, buffer, or authentication limits");
  }
  if (!Number.isFinite(tickRateHz) || tickRateHz < 1 || tickRateHz > 60 ||
      typeof schedule !== "function" || typeof cancel !== "function" ||
      typeof scheduleTimeout !== "function" || typeof cancelTimeout !== "function" ||
      typeof assertWorldWriteAuthority !== "function" || typeof onError !== "function") {
    throw new TypeError("A valid tick rate, scheduler and error handler are required");
  }

  const originSet = new Set(allowedOrigins);
  const clients = new Map();
  let closed = false;
  const reportError = error => { try { onError(error); } catch { /* transport callbacks must not crash the socket event loop */ } };

  function sendClient(socket, payload) { return send(socket, payload, maxBufferedBytes); }

  function reject(socket, code = "request_rejected") {
    sendClient(socket, { type: "error", code });
  }

  async function handleMessage(socket, client, rawData, isBinary = false) {
    if (client.closed) return;
    if (isBinary) {
      socket.close(1003, "text messages only");
      return;
    }
    let message;
    try { message = parseMessage(rawData, maxMessageBytes); }
    catch (error) {
      reject(socket, error.code ?? "invalid_message");
      socket.close(1008, "invalid message");
      return;
    }

    if (!client.sessionId) {
      if (message.type !== "authenticate" ||
          !exactKeys(message, ["type", "sessionToken"]) ||
          typeof message.sessionToken !== "string" ||
          message.sessionToken.length < 1 || message.sessionToken.length > 96) {
        reject(socket, "authentication_required");
        socket.close(1008, "authentication required");
        return;
      }
      const context = await sessions.getAuthenticatedContext(message.sessionToken);
      if (!context) {
        reject(socket, "unauthorized");
        socket.close(1008, "unauthorized");
        return;
      }
      client.sessionId = message.sessionToken;
      client.context = context;
      if (client.authenticationTimer !== null) {
        cancelTimeout(client.authenticationTimer);
        client.authenticationTimer = null;
      }
      sendClient(socket, { type: "authenticated", playerId: context.playerId });
      return;
    }

    const context = await sessions.getAuthenticatedContext(client.sessionId);
    if (!context || context.playerId !== client.context.playerId) {
      reject(socket, "session_expired");
      socket.close(1008, "session expired");
      return;
    }
    client.context = context;

    try {
      if (["join", "move", "resume", "selectCharacter", "leave"].includes(message.type)) {
        assertWorldWriteAuthority();
      }
      if (message.type === "ping" && exactKeys(message, ["type"])) {
        sendClient(socket, { type: "pong" });
        return;
      }
      if (message.type === "join" && exactKeys(message, ["type"])) {
        if (client.joined) {
          sendClient(socket, { type: "world.snapshot", snapshot: room.snapshot() });
          return;
        }
        const selected = typeof characterProfiles?.getSelectedCharacter === "function"
          ? await characterProfiles.getSelectedCharacter(context.playerId)
          : null;
        if (client.closed) return;
        const snapshot = selected ? room.join(context, selected) : room.join(context);
        client.joined = true;
        client.revision = snapshot.revision;
        sendClient(socket, { type: "world.snapshot", snapshot });
        return;
      }
      if (message.type === "move" &&
          (exactKeys(message, ["type", "direction"]) || exactKeys(message, ["type", "direction", "sprint"])) &&
          client.joined) {
        const delta = room.move(context, message.direction, { sprint: message.sprint ?? false });
        sendClient(socket, { type: "command.accepted", command: "move", revision: delta.revision });
        return;
      }
      if (message.type === "resume" &&
          exactKeys(message, ["type", "revision"]) &&
          client.joined && Number.isSafeInteger(message.revision) && message.revision >= 0) {
        // The server tracks the last revision sent over this reliable socket. Use
        // that watermark to avoid replaying overlapping deltas if the periodic
        // replication pump ran just before this explicit resume request.
        const plan = room.resume(client.revision);
        if (plan.type === "snapshot-required") {
          const snapshot = room.snapshot();
          client.revision = snapshot.revision;
          sendClient(socket, { type: "world.snapshot", snapshot });
        } else {
          if (plan.type === "deltas" && plan.deltas.length) {
            client.revision = plan.deltas.at(-1).revision;
          }
          sendClient(socket, { type: "world.resume", plan });
        }
        return;
      }
      if (message.type === "selectCharacter" &&
          exactKeys(message, ["type", "characterId"]) &&
          client.joined && typeof message.characterId === "string" &&
          characterProfiles && typeof characterProfiles.selectCharacter === "function" &&
          typeof room.hasPlayer === "function" &&
          typeof room.refreshCharacterProfile === "function") {
        if (!room.hasPlayer(context)) {
          reject(socket, "player_not_in_world");
          return;
        }
        const selected = await characterProfiles.selectCharacter(context.playerId, message.characterId);
        if (typeof characterProfiles.flush === "function") await characterProfiles.flush();
        if (client.closed) return;
        const delta = room.refreshCharacterProfile(context, selected);
        sendClient(socket, { type: "command.accepted", command: "selectCharacter", revision: delta.revision });
        return;
      }
      if (message.type === "leave" && exactKeys(message, ["type"]) && client.joined) {
        room.leave(context);
        client.joined = false;
        client.revision = room.revision;
        sendClient(socket, { type: "left" });
        return;
      }
      reject(socket, client.joined ? "invalid_command" : "join_required");
    } catch (error) {
      reportError(error);
      reject(socket, error.code ?? "request_rejected");
      if (error.code === "world_shard_lease_lost") socket.close(1012, "shard lease lost");
    }
  }

  function onConnection(socket, request) {
    if (closed) {
      socket.close(1001, "transport closed");
      return;
    }
    if (clients.size >= maxClients) {
      socket.close(1013, "server at capacity");
      return;
    }
    const origin = request?.headers?.origin;
    if (origin && !originSet.has(origin)) {
      socket.close(1008, "origin not allowed");
      return;
    }
    const client = { sessionId: null, context: null, joined: false, revision: 0, authenticationTimer: null, closed: false, messageQueue: Promise.resolve() };
    clients.set(socket, client);
    client.authenticationTimer = scheduleTimeout(() => {
      if (!client.sessionId && socket.readyState === OPEN) socket.close(1008, "authentication timeout");
    }, authenticationTimeoutMs);
    socket.on("message", (data, isBinary) => {
      client.messageQueue = client.messageQueue
        .then(() => handleMessage(socket, client, data, isBinary))
        .catch(reportError);
    });
    socket.on("close", () => {
      client.closed = true;
      if (client.authenticationTimer !== null) cancelTimeout(client.authenticationTimer);
      clients.delete(socket);
      if (client.joined && client.context) {
        try { room.leave(client.context); }
        catch (error) { reportError(error); }
      }
    });
    socket.on("error", reportError);
  }

  let replicationRunning = false;
  async function replicateConnectedClients() {
    if (closed || replicationRunning) return;
    replicationRunning = true;
    try {
      try { assertWorldWriteAuthority(); }
      catch (error) {
        reportError(error);
        for (const socket of clients.keys()) socket.close(1012, "shard lease lost");
        return;
      }
      for (const [socket, client] of clients) {
        if (!client.joined || client.closed || socket.readyState !== OPEN) continue;
        try {
          const activeContext = await sessions.getAuthenticatedContext(client.sessionId);
          if (!activeContext || activeContext.playerId !== client.context.playerId) {
            reject(socket, "session_expired");
            socket.close(1008, "session expired");
            continue;
          }
          if (client.closed || socket.readyState !== OPEN) continue;
          client.context = activeContext;
          const plan = room.resume(client.revision);
          if (plan.type === "snapshot-required") {
            const snapshot = room.snapshot();
            client.revision = snapshot.revision;
            sendClient(socket, { type: "world.snapshot", snapshot });
          } else if (plan.type === "deltas" && plan.deltas.length) {
            client.revision = plan.deltas.at(-1).revision;
            sendClient(socket, { type: "world.deltas", deltas: plan.deltas });
          }
        } catch (error) {
          reportError(error);
          reject(socket, "replication_failed");
        }
      }
    } finally {
      replicationRunning = false;
    }
  }

  webSocketServer.on("connection", onConnection);
  const handle = schedule(() => replicateConnectedClients().catch(reportError), 1000 / tickRateHz);
  handle?.unref?.();

  return Object.freeze({
    close() {
      if (closed) return false;
      closed = true;
      cancel(handle);
      webSocketServer.off("connection", onConnection);
      for (const [socket, client] of clients) {
        if (client.authenticationTimer !== null) cancelTimeout(client.authenticationTimer);
        if (client.joined && client.context) {
          try { room.leave(client.context); }
          catch (error) { reportError(error); }
        }
        socket.close(1001, "server shutting down");
      }
      clients.clear();
      return true;
    },
    get clientCount() { return clients.size; },
    get joinedPlayerCount() {
      return [...clients.values()].filter(client => client.joined).length;
    }
  });
}
