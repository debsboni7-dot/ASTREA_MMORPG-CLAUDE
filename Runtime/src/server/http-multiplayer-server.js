import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const MAX_BODY_BYTES = 8 * 1024;
const json = (response, status, payload, extraHeaders = {}) => {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...extraHeaders
  });
  response.end(body);
};

async function readJson(request) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error("Request body is too large");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (size === 0) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    const error = new Error("Request body must be a JSON object");
    error.statusCode = 400;
    throw error;
  }
}

async function getSession(request, sessions) {
  const authorization = request.headers.authorization;
  if (typeof authorization !== "string" || !authorization.startsWith("Bearer ")) return null;
  const sessionId = authorization.slice(7).trim();
  if (!sessionId || sessionId.length > 96) return null;
  const context = await sessions.getAuthenticatedContext(sessionId);
  return context ? { sessionId, context } : null;
}

/**
 * Dependency-free HTTP transport for local multiplayer integration.
 * Sessions must be created by a trusted external authentication flow.
 */
export function createAstreaHttpServer({
  sessions, room, characterProfiles, playerServerRoutes, serverDirectory, serverId,
  allowedOrigins = [], assertWorldWriteAuthority = () => {}
} = {}) {
  if (!sessions || typeof sessions.getAuthenticatedContext !== "function") {
    throw new TypeError("A session registry is required");
  }
  if (typeof assertWorldWriteAuthority !== "function") throw new TypeError("assertWorldWriteAuthority must be a function");
  if (playerServerRoutes !== undefined &&
      (!playerServerRoutes || !["getOrAssignOrigin", "getRoute", "beginTemporaryTransfer", "completeTemporaryTransfer", "returnToOrigin"].every(key => typeof playerServerRoutes[key] === "function"))) {
    throw new TypeError("A compatible durable player-server route store is required");
  }
  if (playerServerRoutes && (typeof serverId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/.test(serverId))) {
    throw new TypeError("A valid stable serverId is required when player routing is enabled");
  }
  if (!room || !["join", "move", "leave", "snapshot", "resume"].every(key => typeof room[key] === "function")) {
    throw new TypeError("An authoritative world room is required");
  }

  if (!Array.isArray(allowedOrigins) || allowedOrigins.some(origin => {
    if (typeof origin !== "string" || origin === "*") return true;
    try { const parsed = new URL(origin); return parsed.origin !== origin || !["http:", "https:"].includes(parsed.protocol) || (parsed.protocol === "http:" && !["localhost", "127.0.0.1"].includes(parsed.hostname)); }
    catch { return true; }
  })) {
    throw new TypeError("allowedOrigins must contain exact HTTP(S) origins; wildcard origins are forbidden");
  }
  const allowedOriginSet = new Set(allowedOrigins);

  return createServer(async (request, response) => {
    let corsHeaders = {};
    try {
      const origin = request.headers.origin;
      corsHeaders = {};
      if (origin) {
        if (!allowedOriginSet.has(origin)) return json(response, 403, { error: "origin_not_allowed" });
        corsHeaders["access-control-allow-origin"] = origin;
        corsHeaders["access-control-allow-methods"] = "GET, POST, OPTIONS";
        corsHeaders["access-control-allow-headers"] = "Authorization, Content-Type";
        corsHeaders["access-control-max-age"] = "600";
        corsHeaders.vary = "Origin";
      }
      const send = (status, payload) => json(response, status, payload, corsHeaders);
      if (request.method === "OPTIONS") {
        if (!origin) return send(403, { error: "origin_not_allowed" });
        const requestedMethod = request.headers["access-control-request-method"];
        const requestedHeaders = String(request.headers["access-control-request-headers"] || "")
          .split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
        if (!["GET", "POST"].includes(requestedMethod) ||
            requestedHeaders.some(header => !["authorization", "content-type"].includes(header))) {
          return send(403, { error: "preflight_not_allowed" });
        }
        response.writeHead(204, corsHeaders);
        return response.end();
      }
      const url = new URL(request.url ?? "/", "http://localhost");
      if (request.method === "GET" && url.pathname === "/health") {
        return send(200, { status: "ok", worldId: room.snapshot().worldId, revision: room.revision });
      }

      const authenticated = await getSession(request, sessions);
      if (!authenticated) return send(401, { error: "unauthorized" });
      if (url.pathname.startsWith("/world/")) assertWorldWriteAuthority();

      if (serverDirectory && request.method === "GET" && url.pathname === "/servers") {
        const servers = await serverDirectory.listAvailable({ excludeServerId: serverId });
        return send(200, { servers });
      }
      if (serverDirectory && request.method === "GET" && url.pathname.startsWith("/servers/")) {
        let requestedServerId;
        try { requestedServerId = decodeURIComponent(url.pathname.slice("/servers/".length)); }
        catch { return send(400, { error: "invalid_server_id" }); }
        if (!requestedServerId || requestedServerId.includes("/")) return send(400, { error: "invalid_server_id" });
        const server = await serverDirectory.getServer({ serverId: requestedServerId });
        return server ? send(200, { server }) : send(404, { error: "server_unavailable" });
      }
      if (playerServerRoutes && request.method === "GET" && url.pathname === "/player/route") {
        const route = await playerServerRoutes.getOrAssignOrigin({
          playerId: authenticated.context.playerId,
          candidateServerId: serverId
        });
        return send(200, route);
      }
      if (playerServerRoutes && request.method === "POST" && url.pathname === "/player/transfer/request") {
        const body = await readJson(request);
        if (Object.keys(body).length !== 1 || typeof body.targetServerId !== "string") {
          return send(400, { error: "body_must_contain_only_targetServerId" });
        }
        const current = await playerServerRoutes.getRoute(authenticated.context.playerId);
        if (!current || current.currentServerId !== serverId) {
          return send(409, { error: "transfer_must_start_from_current_server" });
        }
        let reservation = null;
        if (serverDirectory) {
          reservation = await serverDirectory.reserveCapacity({
            reservationId: randomUUID(), playerId: authenticated.context.playerId, serverId: body.targetServerId
          });
          if (!reservation) return send(409, { error: "target_server_unavailable_or_full" });
        }
        const route = await playerServerRoutes.beginTemporaryTransfer({
          playerId: authenticated.context.playerId,
          targetServerId: body.targetServerId
        });
        if (!route) {
          if (reservation) await serverDirectory.releaseReservation({ reservationId: reservation.reservationId, playerId: authenticated.context.playerId });
          return send(409, { error: "transfer_not_available" });
        }
        return send(200, { ...route, reservationExpiresAt: reservation?.expiresAt ?? null });
      }
      if (playerServerRoutes && request.method === "POST" && url.pathname === "/player/transfer/accept") {
        const route = await playerServerRoutes.completeTemporaryTransfer({
          playerId: authenticated.context.playerId,
          targetServerId: serverId
        });
        if (!route) return send(409, { error: "transfer_not_pending_for_this_server" });
        if (serverDirectory) {
          const consumed = await serverDirectory.consumePlayerReservation({
            playerId: authenticated.context.playerId, serverId
          });
          if (!consumed) {
            await playerServerRoutes.returnToOrigin({ playerId: authenticated.context.playerId });
            return send(409, { error: "capacity_reservation_expired_or_invalid" });
          }
        }
        return send(200, route);
      }
      if (playerServerRoutes && request.method === "POST" && url.pathname === "/player/transfer/return") {
        const route = await playerServerRoutes.returnToOrigin({ playerId: authenticated.context.playerId });
        if (route && serverDirectory) await serverDirectory.releasePlayerReservation({
          playerId: authenticated.context.playerId, serverId
        });
        return route ? send(200, route) : send(409, { error: "no_temporary_transfer" });
      }
      if (playerServerRoutes && url.pathname.startsWith("/world/")) {
        const route = await playerServerRoutes.getRoute(authenticated.context.playerId);
        if (!route || route.currentServerId !== serverId) {
          return send(409, { error: "wrong_player_server", route });
        }
      }

      if (request.method === "POST" && url.pathname === "/world/join") {
        const selectedCharacter = typeof characterProfiles?.getSelectedCharacter === "function"
          ? await characterProfiles.getSelectedCharacter(authenticated.context.playerId)
          : null;
        return send(200, selectedCharacter
          ? room.join(authenticated.context, selectedCharacter)
          : room.join(authenticated.context));
      }
      if (request.method === "GET" && url.pathname === "/world/snapshot") {
        return send(200, room.snapshot());
      }
      if (request.method === "GET" && url.pathname === "/world/resume") {
        const revision = Number(url.searchParams.get("revision"));
        if (!Number.isSafeInteger(revision) || revision < 0) {
          return send(400, { error: "invalid_revision" });
        }
        const plan = room.resume(revision);
        return send(200, plan.type === "snapshot-required"
          ? { type: plan.type, reason: plan.reason, snapshot: room.snapshot() }
          : plan);
      }
      if (request.method === "POST" && url.pathname === "/world/move") {
        const body = await readJson(request);
        const delta = room.move(authenticated.context, body.direction, {
          sprint: body.sprint ?? false,
          serverTick: room.serverTick + 1
        });
        return send(200, delta);
      }
      if (request.method === "POST" && url.pathname === "/world/character/select") {
        if (!characterProfiles || typeof characterProfiles.selectCharacter !== "function" ||
            typeof room.hasPlayer !== "function" || typeof room.refreshCharacterProfile !== "function") {
          return send(501, { error: "character_selection_unavailable" });
        }
        const body = await readJson(request);
        if (Object.keys(body).length !== 1 || typeof body.characterId !== "string") {
          return send(400, { error: "body_must_contain_only_characterId" });
        }
        if (!room.hasPlayer(authenticated.context)) {
          return send(409, { error: "player_not_in_world" });
        }
        const selectedCharacter = await characterProfiles.selectCharacter(
          authenticated.context.playerId,
          body.characterId
        );
        if (typeof characterProfiles.flush === "function") await characterProfiles.flush();
        const delta = room.refreshCharacterProfile(authenticated.context, selectedCharacter);
        return send(200, delta);
      }
      if (request.method === "POST" && url.pathname === "/world/leave") {
        const delta = room.leave(authenticated.context);
        return send(200, { status: "left", delta });
      }
      return send(404, { error: "not_found" });
    } catch (error) {
      const status = error.statusCode ?? (error instanceof TypeError || error instanceof RangeError ? 400 : 409);
      return json(response, status, { error: status === 400 || status === 413 ? error.message : "request_rejected" }, corsHeaders);
    }
  });
}
