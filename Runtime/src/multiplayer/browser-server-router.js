const ROUTE_PATH = "/player/route";
const SERVERS_PATH = "/servers/";

function normalizeEndpoint(value) {
  if (typeof value !== "string" || value.length > 512) throw new TypeError("A valid server endpoint is required");
  let url;
  try { url = new URL(value); } catch { throw new TypeError("Server endpoint must be an absolute HTTP(S) URL"); }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.hash ||
      (url.protocol === "http:" && !["localhost", "127.0.0.1"].includes(url.hostname))) {
    throw new TypeError("Server endpoint must use HTTPS, except for local development");
  }
  return url.toString().replace(/\/$/, "");
}

function joinUrl(endpoint, path) {
  return `${endpoint}${path}`;
}

async function readResponse(response) {
  let body;
  try { body = await response.json(); } catch { body = {}; }
  if (!response.ok) {
    const error = new Error(body?.error || `ASTREA server request failed (${response.status})`);
    error.status = response.status;
    error.code = body?.error ?? "server_request_failed";
    throw error;
  }
  return body;
}

/**
 * Browser-side origin/visit router. It resolves public endpoints from the
 * authenticated PostgreSQL-backed directory and never accepts an endpoint
 * supplied by an untrusted player.
 *
 * connectToServer receives { endpoint, accessToken, route, server } and must
 * establish the actual authenticated HTTP/WebSocket world connection.
 */
export function createAstreaServerRouter({
  bootstrapEndpoint,
  getAccessToken,
  connectToServer,
  fetchImpl = globalThis.fetch
} = {}) {
  let currentEndpoint = normalizeEndpoint(bootstrapEndpoint);
  if (typeof getAccessToken !== "function") throw new TypeError("getAccessToken must be a function");
  if (typeof connectToServer !== "function") throw new TypeError("connectToServer must be a function");
  if (typeof fetchImpl !== "function") throw new TypeError("fetchImpl must be a function");

  async function token() {
    const value = await getAccessToken();
    if (typeof value !== "string" || !value.trim() || value.length > 4096) {
      throw new Error("An authenticated ASTREA access token is required");
    }
    return value;
  }

  async function request(endpoint, path, { method = "GET", body, accessToken } = {}) {
    const bearer = accessToken ?? await token();
    const response = await fetchImpl(joinUrl(endpoint, path), {
      method,
      headers: {
        authorization: `Bearer ${bearer}`,
        ...(body === undefined ? {} : { "content-type": "application/json" })
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    return readResponse(response);
  }

  async function resolveServer(endpoint, serverId) {
    if (typeof serverId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/.test(serverId)) {
      throw new TypeError("A valid serverId is required");
    }
    const { server } = await request(endpoint, `${SERVERS_PATH}${encodeURIComponent(serverId)}`);
    if (!server || server.serverId !== serverId) throw new Error("Server directory returned an invalid server record");
    return Object.freeze({ ...server, endpoint: normalizeEndpoint(server.endpoint) });
  }

  function routeFromResponse(payload) { return payload && payload.route ? payload.route : payload; }

  async function connect(server, route, accessToken) {
    const connection = await connectToServer({
      endpoint: server.endpoint,
      accessToken,
      route,
      server
    });
    currentEndpoint = server.endpoint;
    return Object.freeze({ route, server, connection });
  }

  return Object.freeze({
    get currentEndpoint() { return currentEndpoint; },

    async resolveOrigin() {
      const accessToken = await token();
      const route = routeFromResponse(await request(currentEndpoint, ROUTE_PATH, { accessToken }));
      if (!route?.originServerId) throw new Error("The player has no permanent origin server");
      const server = await resolveServer(currentEndpoint, route.originServerId);
      return Object.freeze({ route, server });
    },

    async reconnectToOrigin() {
      const accessToken = await token();
      const route = routeFromResponse(await request(currentEndpoint, ROUTE_PATH, { accessToken }));
      if (!route?.originServerId) throw new Error("The player has no permanent origin server");
      const server = await resolveServer(currentEndpoint, route.originServerId);
      return connect(server, route, accessToken);
    },

    async requestVisit(targetServerId) {
      const accessToken = await token();
      const route = routeFromResponse(await request(currentEndpoint, "/player/transfer/request", {
        method: "POST", body: { targetServerId }, accessToken
      }));
      if (!route?.originServerId ||
          (route.transferTargetServerId !== undefined && route.transferTargetServerId !== targetServerId)) {
        throw new Error("The server returned an invalid or mismatched transfer route");
      }
      const server = await resolveServer(currentEndpoint, targetServerId);
      const accepted = routeFromResponse(await request(server.endpoint, "/player/transfer/accept", {
        method: "POST", body: {}, accessToken
      }));
      if (!accepted?.originServerId || accepted.currentServerId !== targetServerId) {
        throw new Error("The destination server did not confirm the requested transfer");
      }
      return connect(server, accepted, accessToken);
    },

    async returnToOrigin() {
      const accessToken = await token();
      const route = routeFromResponse(await request(currentEndpoint, "/player/transfer/return", {
        method: "POST", body: {}, accessToken
      }));
      if (!route?.originServerId) throw new Error("The player has no permanent origin server");
      const server = await resolveServer(currentEndpoint, route.originServerId);
      return connect(server, route, accessToken);
    }
  });
}
