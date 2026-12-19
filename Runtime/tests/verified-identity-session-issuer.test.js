import test from "node:test";
import assert from "node:assert/strict";
import { SessionRegistry } from "../src/server/session-registry.js";
import { createVerifiedIdentitySessionIssuer } from "../src/server/verified-identity-session-issuer.js";

function fixture() {
  let id = 0;
  const sessions = new SessionRegistry({
    now: () => 10_000,
    createId: () => `verified-session-${++id}`
  });
  return sessions;
}

test("identity issuer creates ASTREA session only after trusted verification", async () => {
  const sessions = fixture();
  const seenTokens = [];
  const issuer = createVerifiedIdentitySessionIssuer({
    sessions,
    ttlMs: 60_000,
    verifyIdentityToken: async token => {
      seenTokens.push(token);
      return { playerId: "account-boni" };
    }
  });

  const result = await issuer.issue("signed-provider-token");
  assert.deepEqual(seenTokens, ["signed-provider-token"]);
  assert.equal(result.sessionToken, "verified-session-1");
  assert.equal(result.playerId, "account-boni");
  assert.equal(result.expiresAtMs, 70_000);
  assert.equal(sessions.requireAuthenticatedContext(result.sessionToken).playerId, "account-boni");
});

test("identity issuer never creates a session when provider verification fails", async () => {
  const sessions = fixture();
  const issuer = createVerifiedIdentitySessionIssuer({
    sessions,
    verifyIdentityToken: async () => { throw new Error("invalid signature"); }
  });
  await assert.rejects(() => issuer.issue("forged-token"), /invalid signature/);
  assert.equal(sessions.size, 0);
});

test("identity issuer rejects missing or malformed canonical identity", async () => {
  const sessions = fixture();
  for (const identity of [null, {}, { playerId: "" }, { playerId: "bad id" }]) {
    const issuer = createVerifiedIdentitySessionIssuer({
      sessions,
      verifyIdentityToken: async () => identity
    });
    await assert.rejects(() => issuer.issue("provider-token"), /verified canonical playerId/);
  }
  assert.equal(sessions.size, 0);
});

test("identity issuer bounds provider tokens and session lifetime", async () => {
  const sessions = fixture();
  assert.throws(() => createVerifiedIdentitySessionIssuer({
    sessions,
    verifyIdentityToken: async () => ({ playerId: "player-1" }),
    ttlMs: 60 * 60 * 1000 + 1
  }), /between 1 ms and 1 hour/);
  const issuer = createVerifiedIdentitySessionIssuer({
    sessions,
    verifyIdentityToken: async () => ({ playerId: "player-1" })
  });
  await assert.rejects(() => issuer.issue(""), /bounded identity-provider token/);
  await assert.rejects(() => issuer.issue("x".repeat(16_385)), /bounded identity-provider token/);
  assert.equal(sessions.size, 0);
});


test("verified login resolves an interrupted temporary visit back to the immutable origin", async () => {
  const sessions = fixture();
  const transitions = [];
  const playerServerRoutes = {
    async resolveLogin(input) {
      transitions.push(input);
      return {
        playerId: input.playerId,
        originServerId: "home-server",
        currentServerId: "home-server",
        transferStatus: "home",
        transferReturnServerId: null,
        transferTargetServerId: null
      };
    }
  };
  const issuer = createVerifiedIdentitySessionIssuer({
    sessions,
    verifyIdentityToken: async () => ({ playerId: "account-boni" }),
    playerServerRoutes,
    candidateServerId: "friend-server"
  });
  const result = await issuer.issue("valid-provider-token");
  assert.deepEqual(transitions, [{ playerId: "account-boni", candidateServerId: "friend-server" }]);
  assert.equal(result.playerRoute.originServerId, "home-server");
  assert.equal(result.playerRoute.currentServerId, "home-server");
  assert.equal(result.playerRoute.transferStatus, "home");
});
