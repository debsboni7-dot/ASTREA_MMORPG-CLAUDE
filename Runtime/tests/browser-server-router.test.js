import test from "node:test";
import assert from "node:assert/strict";
import { createAstreaServerRouter } from "../src/multiplayer/browser-server-router.js";

function response(status, body) {
  return { ok: status >= 200 && status < 300, status, async json() { return body; } };
}

test("reconnect resolves the permanent origin endpoint from the authenticated directory", async () => {
  const calls = [];
  const connected = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith("/player/route")) return response(200, {
      originServerId: "home-a", currentServerId: "home-a", transferStatus: "home"
    });
    if (url.endsWith("/servers/home-a")) return response(200, {
      server: { serverId: "home-a", endpoint: "https://home.example.test", status: "ready" }
    });
    throw new Error("Unexpected request " + url);
  };
  const router = createAstreaServerRouter({
    bootstrapEndpoint: "https://gateway.example.test/",
    getAccessToken: async () => "signed-session",
    fetchImpl,
    connectToServer: async value => { connected.push(value); return { connected: true }; }
  });
  const result = await router.reconnectToOrigin();
  assert.equal(result.server.serverId, "home-a");
  assert.equal(router.currentEndpoint, "https://home.example.test");
  assert.equal(connected[0].accessToken, "signed-session");
  assert.equal(calls[0].options.headers.authorization, "Bearer signed-session");
});

test("temporary visit reserves, resolves, accepts on target, then reconnects there", async () => {
  const calls = [];
  const connections = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith("/player/transfer/request")) return response(200, {
      originServerId: "home-a", currentServerId: "home-a", transferTargetServerId: "visit-b", transferStatus: "pending"
    });
    if (url.endsWith("/servers/visit-b")) return response(200, {
      server: { serverId: "visit-b", endpoint: "https://visit.example.test", status: "ready" }
    });
    if (url === "https://visit.example.test/player/transfer/accept") return response(200, {
      originServerId: "home-a", currentServerId: "visit-b", transferStatus: "visiting"
    });
    throw new Error("Unexpected request " + url);
  };
  const router = createAstreaServerRouter({
    bootstrapEndpoint: "https://home.example.test",
    getAccessToken: async () => "session",
    fetchImpl,
    connectToServer: async value => { connections.push(value); return "socket"; }
  });
  const result = await router.requestVisit("visit-b");
  assert.equal(result.route.transferStatus, "visiting");
  assert.equal(result.route.currentServerId, "visit-b");
  assert.equal(router.currentEndpoint, "https://visit.example.test");
  assert.equal(connections[0].endpoint, "https://visit.example.test");
  assert.equal(calls[0].options.method, "POST");
  assert.equal(calls[2].url, "https://visit.example.test/player/transfer/accept");
});

test("return-to-origin resolves and reconnects to the permanent server", async () => {
  const calls = [];
  const router = createAstreaServerRouter({
    bootstrapEndpoint: "https://visit.example.test",
    getAccessToken: async () => "session",
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith("/player/transfer/return")) return response(200, {
        route: { originServerId: "home-a", currentServerId: "home-a", transferStatus: "home" }
      });
      if (url.endsWith("/servers/home-a")) return response(200, {
        server: { serverId: "home-a", endpoint: "https://home.example.test", status: "ready" }
      });
      throw new Error("Unexpected request " + url);
    },
    connectToServer: async value => value.endpoint
  });
  const result = await router.returnToOrigin();
  assert.equal(result.connection, "https://home.example.test");
  assert.equal(router.currentEndpoint, "https://home.example.test");
  assert.equal(calls[0].options.method, "POST");
});

test("rejects untrusted endpoints, missing tokens, and server lookup failures", async () => {
  assert.throws(() => createAstreaServerRouter({
    bootstrapEndpoint: "http://remote.example.test",
    getAccessToken: async () => "token",
    connectToServer: async () => {}
  }), /HTTPS/);
  const router = createAstreaServerRouter({
    bootstrapEndpoint: "https://gateway.example.test",
    getAccessToken: async () => "",
    fetchImpl: async () => response(200, {}),
    connectToServer: async () => {}
  });
  await assert.rejects(router.resolveOrigin(), /access token/);
  const badDirectory = createAstreaServerRouter({
    bootstrapEndpoint: "https://gateway.example.test",
    getAccessToken: async () => "token",
    fetchImpl: async () => response(404, { error: "server_unavailable" }),
    connectToServer: async () => {}
  });
  await assert.rejects(badDirectory.resolveOrigin(), /server_unavailable/);
});


test("visit router accepts wrapped route payloads and rejects a mismatched destination", async () => {
  const makeRouter = (targetServerId) => createAstreaServerRouter({
    bootstrapEndpoint: "https://home.example.test",
    getAccessToken: async () => "session",
    fetchImpl: async (url) => {
      if (url.endsWith("/player/transfer/request")) return response(200, {
        route: {
          originServerId: "home-a", currentServerId: "home-a",
          transferTargetServerId: targetServerId, transferStatus: "pending"
        }
      });
      if (url.endsWith("/servers/visit-b")) return response(200, {
        server: { serverId: "visit-b", endpoint: "https://visit.example.test", status: "ready" }
      });
      if (url.endsWith("/player/transfer/accept")) return response(200, {
        route: {
          originServerId: "home-a", currentServerId: "visit-b",
          transferTargetServerId: "visit-b", transferStatus: "visiting"
        }
      });
      throw new Error("Unexpected request " + url);
    },
    connectToServer: async () => "connected"
  });
  const result = await makeRouter("visit-b").requestVisit("visit-b");
  assert.equal(result.route.transferStatus, "visiting");
  await assert.rejects(makeRouter("other-server").requestVisit("visit-b"), /mismatched transfer route/);
});
