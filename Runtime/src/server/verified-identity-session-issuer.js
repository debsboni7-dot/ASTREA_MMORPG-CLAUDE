const playerIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;
const MAX_IDENTITY_TOKEN_LENGTH = 16_384;
const MAX_SESSION_TTL_MS = 60 * 60 * 1000;

/**
 * Bridge a real identity provider to ASTREA sessions.
 *
 * verifyIdentityToken MUST validate the provider's signature, issuer, audience,
 * expiry and any required nonce/token-use constraints before returning a
 * canonical { playerId }. Never implement this callback by decoding JWT JSON.
 */
export function createVerifiedIdentitySessionIssuer({
  sessions,
  verifyIdentityToken,
  ttlMs = 15 * 60 * 1000,
  playerServerRoutes,
  candidateServerId
} = {}) {
  if (!sessions || typeof sessions.createFromVerifiedIdentity !== "function") {
    throw new TypeError("A trusted ASTREA session registry is required");
  }
  if (typeof verifyIdentityToken !== "function") {
    throw new TypeError("A real identity-token verification function is required");
  }
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 1 || ttlMs > MAX_SESSION_TTL_MS) {
    throw new RangeError("Session TTL must be between 1 ms and 1 hour");
  }

  if (playerServerRoutes && (typeof playerServerRoutes.resolveLogin !== "function" || typeof candidateServerId !== "string")) {
    throw new TypeError("Player routing requires a route store and stable candidateServerId");
  }

  return Object.freeze({
    async issue(identityToken) {
      if (typeof identityToken !== "string" || identityToken.length < 1 ||
          identityToken.length > MAX_IDENTITY_TOKEN_LENGTH) {
        throw new TypeError("A bounded identity-provider token is required");
      }
      // The verifier is supplied by the trusted host and must verify cryptographically.
      const identity = await verifyIdentityToken(identityToken);
      if (!identity || typeof identity !== "object" ||
          typeof identity.playerId !== "string" || !playerIdPattern.test(identity.playerId)) {
        throw new Error("Identity provider did not return a verified canonical playerId");
      }
      const playerRoute = playerServerRoutes
        ? await playerServerRoutes.resolveLogin({ playerId: identity.playerId, candidateServerId })
        : null;
      const session = await sessions.createFromVerifiedIdentity({
        playerId: identity.playerId,
        ttlMs
      });
      return Object.freeze({
        sessionToken: session.sessionId,
        playerId: session.playerId,
        expiresAtMs: session.expiresAtMs,
        playerRoute
      });
    }
  });
}
