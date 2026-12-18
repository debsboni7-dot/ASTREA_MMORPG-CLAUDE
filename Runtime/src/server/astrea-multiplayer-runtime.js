import { AuthoritativeWorldRoom } from "./authoritative-world-room.js";
import { CharacterProfileStore } from "./character-profile-store.js";
import { PersistentCharacterProfileStore } from "./persistent-character-profile-store.js";
import { PostgresCharacterProfileRepository } from "./persistence/postgres-character-profile-repository.js";
import { createAstreaHttpServer } from "./http-multiplayer-server.js";
import { attachAstreaWebSocketTransport } from "./websocket-world-transport.js";
import { SessionRegistry } from "./session-registry.js";
import { PostgresSessionRegistry } from "./postgres-session-registry.js";
import { PostgresWorldShardRegistry } from "./postgres-world-shard-registry.js";
import { createVerifiedIdentitySessionIssuer } from "./verified-identity-session-issuer.js";
import { createWorldSimulationLoop } from "./world-simulation-loop.js";

/**
 * Compose the local multiplayer runtime. Session issuance remains an explicit
 * trusted boundary: the host app must call createFromVerifiedIdentity only
 * after its real authentication provider has verified the player.
 */
export function createAstreaMultiplayerRuntime({
  sessions,
  room,
  characterProfiles,
  characterProfileFilePath,
  postgresPool,
  resolveCharacterProfile,
  allowedOrigins = [],
  tickRateHz = 20,
  onError = error => { throw error; }
} = {}) {
  const configuredProfileStores = [characterProfiles, characterProfileFilePath, postgresPool]
    .filter(value => value !== undefined).length;
  if (configuredProfileStores > 1) {
    throw new TypeError("Provide only one of characterProfiles, characterProfileFilePath, or postgresPool");
  }
  if (postgresPool !== undefined && (!postgresPool || typeof postgresPool.query !== "function" || typeof postgresPool.connect !== "function")) {
    throw new TypeError("postgresPool must be a PostgreSQL-compatible pool");
  }
  if (characterProfileFilePath !== undefined &&
      (typeof characterProfileFilePath !== "string" || !characterProfileFilePath.trim())) {
    throw new TypeError("characterProfileFilePath must be a non-empty path");
  }
  const sessionStore = sessions ?? (postgresPool
    ? new PostgresSessionRegistry({ pool: postgresPool })
    : new SessionRegistry());
  if (!sessionStore || typeof sessionStore.getAuthenticatedContext !== "function" ||
      typeof sessionStore.createFromVerifiedIdentity !== "function") {
    throw new TypeError("A compatible ASTREA session registry is required");
  }
  const worldShards = postgresPool ? new PostgresWorldShardRegistry({ pool: postgresPool }) : null;
  const profileStore = characterProfiles ?? (postgresPool
    ? new PostgresCharacterProfileRepository({ pool: postgresPool })
    : characterProfileFilePath
      ? new PersistentCharacterProfileStore({ filePath: characterProfileFilePath })
      : new CharacterProfileStore());
  if (!profileStore || typeof profileStore.getSelectedCharacter !== "function") throw new TypeError("A character profile store is required");
  if (resolveCharacterProfile !== undefined && typeof resolveCharacterProfile !== "function") throw new TypeError("resolveCharacterProfile must be a function");
  // Profile lookup is awaited by the HTTP boundary so both synchronous local
  // stores and asynchronous shared-database repositories are supported.
  const profileResolver = resolveCharacterProfile ?? (() => null);
  const worldRoom = room ?? new AuthoritativeWorldRoom({ resolveCharacterProfile: profileResolver });
  const server = createAstreaHttpServer({ sessions: sessionStore, room: worldRoom, characterProfiles: profileStore, allowedOrigins });
  const simulation = createWorldSimulationLoop({ room: worldRoom, tickRateHz, onError });
  let listening = false;

  return Object.freeze({
    server,
    sessions: sessionStore,
    characterProfiles: profileStore,
    worldShards,
    attachWebSocketTransport(options = {}) {
      return attachAstreaWebSocketTransport({
        ...options,
        sessions: sessionStore,
        room: worldRoom,
        characterProfiles: profileStore,
        allowedOrigins: options.allowedOrigins ?? allowedOrigins
      });
    },
    createIdentitySessionIssuer({ verifyIdentityToken, ttlMs } = {}) {
      return createVerifiedIdentitySessionIssuer({ sessions: sessionStore, verifyIdentityToken, ttlMs });
    },
    room: worldRoom,
    simulation,
    async start({ port = 0, host = "127.0.0.1" } = {}) {
      if (listening) throw new Error("ASTREA multiplayer runtime is already listening");
      if (!Number.isInteger(port) || port < 0 || port > 65535 || typeof host !== "string" || !host) {
        throw new TypeError("A valid host and TCP port are required");
      }
      if (typeof profileStore.initialize === "function") await profileStore.initialize();
      if (typeof sessionStore.initialize === "function") await sessionStore.initialize();
      if (typeof worldShards?.initialize === "function") await worldShards.initialize();
      await new Promise((resolve, reject) => {
        const onErrorOnce = error => { server.off("listening", onListening); reject(error); };
        const onListening = () => { server.off("error", onErrorOnce); resolve(); };
        server.once("error", onErrorOnce);
        server.once("listening", onListening);
        server.listen(port, host);
      });
      listening = true;
      simulation.start();
      return server.address();
    },
    async stop() {
      simulation.stop();
      if (listening) {
        await new Promise((resolve, reject) => {
          server.close(error => error ? reject(error) : resolve());
          server.closeAllConnections?.();
        });
        listening = false;
      }
      if (typeof profileStore.flush === "function" && profileStore.initialized) {
        await profileStore.flush();
      }
    },
    get listening() { return listening; }
  });
}
