import { createServer } from "node:http";

const MAX_BODY_BYTES = 8 * 1024;
const json = (response, status, payload) => {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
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

function getSession(request, sessions) {
  const authorization = request.headers.authorization;
  if (typeof authorization !== "string" || !authorization.startsWith("Bearer ")) return null;
  const sessionId = authorization.slice(7).trim();
  if (!sessionId || sessionId.length > 96) return null;
  const context = sessions.getAuthenticatedContext(sessionId);
  return context ? { sessionId, context } : null;
}

/**
 * Dependency-free HTTP transport for local multiplayer integration.
 * Sessions must be created by a trusted external authentication flow.
 */
export function createAstreaHttpServer({ sessions, room, characterProfiles } = {}) {
  if (!sessions || typeof sessions.getAuthenticatedContext !== "function") {
    throw new TypeError("A session registry is required");
  }
  if (!room || !["join", "move", "leave", "snapshot", "resume"].every(key => typeof room[key] === "function")) {
    throw new TypeError("An authoritative world room is required");
  }

  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://localhost");
      if (request.method === "GET" && url.pathname === "/health") {
        return json(response, 200, { status: "ok", worldId: room.snapshot().worldId, revision: room.revision });
      }

      const authenticated = getSession(request, sessions);
      if (!authenticated) return json(response, 401, { error: "unauthorized" });

      if (request.method === "POST" && url.pathname === "/world/join") {
        return json(response, 200, room.join(authenticated.context));
      }
      if (request.method === "GET" && url.pathname === "/world/snapshot") {
        return json(response, 200, room.snapshot());
      }
      if (request.method === "GET" && url.pathname === "/world/resume") {
        const revision = Number(url.searchParams.get("revision"));
        if (!Number.isSafeInteger(revision) || revision < 0) {
          return json(response, 400, { error: "invalid_revision" });
        }
        const plan = room.resume(revision);
        return json(response, 200, plan.type === "snapshot-required"
          ? { type: plan.type, reason: plan.reason, snapshot: room.snapshot() }
          : plan);
      }
      if (request.method === "POST" && url.pathname === "/world/move") {
        const body = await readJson(request);
        const delta = room.move(authenticated.context, body.direction, {
          sprint: body.sprint ?? false,
          serverTick: room.serverTick + 1
        });
        return json(response, 200, delta);
      }
      if (request.method === "POST" && url.pathname === "/world/character/select") {
        if (!characterProfiles || typeof characterProfiles.selectCharacter !== "function" ||
            typeof room.hasPlayer !== "function" || typeof room.refreshCharacterProfile !== "function") {
          return json(response, 501, { error: "character_selection_unavailable" });
        }
        const body = await readJson(request);
        if (Object.keys(body).length !== 1 || typeof body.characterId !== "string") {
          return json(response, 400, { error: "body_must_contain_only_characterId" });
        }
        if (!room.hasPlayer(authenticated.context)) {
          return json(response, 409, { error: "player_not_in_world" });
        }
        characterProfiles.selectCharacter(authenticated.context.playerId, body.characterId);
        if (typeof characterProfiles.flush === "function") await characterProfiles.flush();
        const delta = room.refreshCharacterProfile(authenticated.context);
        return json(response, 200, delta);
      }
      if (request.method === "POST" && url.pathname === "/world/leave") {
        const delta = room.leave(authenticated.context);
        return json(response, 200, { status: "left", delta });
      }
      return json(response, 404, { error: "not_found" });
    } catch (error) {
      const status = error.statusCode ?? (error instanceof TypeError || error instanceof RangeError ? 400 : 409);
      return json(response, status, { error: status === 400 || status === 413 ? error.message : "request_rejected" });
    }
  });
}
