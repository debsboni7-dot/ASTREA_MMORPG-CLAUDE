import { AuthoritativeWorldRoom } from "./authoritative-world-room.js";
import { CharacterProfileStore } from "./character-profile-store.js";
import { PersistentCharacterProfileStore } from "./persistent-character-profile-store.js";
import { PostgresCharacterProfileRepository } from "./persistence/postgres-character-profile-repository.js";
import { createAstreaHttpServer } from "./http-multiplayer-server.js";
import { attachAstreaWebSocketTransport } from "./websocket-world-transport.js";
import { SessionRegistry } from "./session-registry.js";
import { PostgresSessionRegistry } from "./postgres-session-registry.js";
import { PostgresWorldShardRegistry } from "./postgres-world-shard-registry.js";
import { PostgresPlayerServerRouteStore } from "./postgres-player-server-route-store.js";
import { PostgresServerDirectory } from "./postgres-server-directory.js";
import { WorldShardLeaseGuard } from "./world-shard-lease-guard.js";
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
  worldShard,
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
  const playerServerRoutes = postgresPool && worldShard ? new PostgresPlayerServerRouteStore({ pool: postgresPool }) : null;
  const serverDirectory = postgresPool && worldShard?.publicEndpoint
    ? new PostgresServerDirectory({ pool: postgresPool, ...worldShard.directoryOptions }) : null;
  const serverId = worldShard?.shardId ?? null;
  if (worldShard !== undefined && (!worldShards || !worldShard || typeof worldShard !== "object" || Array.isArray(worldShard))) {
    throw new TypeError("worldShard requires postgresPool and a shard configuration object");
  }
  if (worldShard?.publicEndpoint !== undefined && typeof worldShard.getCurrentPlayerCount !== "undefined" && typeof worldShard.getCurrentPlayerCount !== "function") {
    throw new TypeError("worldShard.getCurrentPlayerCount must be a function");
  }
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
  let simulation;
  const worldShardGuard = worldShard ? new WorldShardLeaseGuard({
    ...worldShard,
    registry: worldShards,
    onLeaseLost: error => {
      simulation?.stop();
      try { onError(error); } catch { /* lease loss always fails closed */ }
    }
  }) : null;
  const assertWorldWriteAuthority = () => worldShardGuard?.assertWritable();
  simulation = createWorldSimulationLoop({
    room: worldRoom,
    tickRateHz,
    beforeTick() {
      try { assertWorldWriteAuthority(); return true; }
      catch (error) {
        if (error.code === "world_shard_lease_lost") return false;
        throw error;
      }
    },
    onError
  });
  const server = createAstreaHttpServer({
    sessions: sessionStore, room: worldRoom, characterProfiles: profileStore,
    allowedOrigins, assertWorldWriteAuthority, playerServerRoutes, serverDirectory, serverId
  });
  let listening = false;
  let directoryHeartbeat = null;
  let directoryRegistered = false;

  return Object.freeze({
    server,
    sessions: sessionStore,
    characterProfiles: profileStore,
    worldShards,
    playerServerRoutes,
    serverDirectory,
    serverId,
    worldShardGuard,
    attachWebSocketTransport(options = {}) {
      return attachAstreaWebSocketTransport({
        ...options,
        sessions: sessionStore,
        room: worldRoom,
        characterProfiles: profileStore,
        allowedOrigins: options.allowedOrigins ?? allowedOrigins,
        assertWorldWriteAuthority
      });
    },
    createIdentitySessionIssuer({ verifyIdentityToken, ttlMs } = {}) {
      return createVerifiedIdentitySessionIssuer({
        sessions: sessionStore, verifyIdentityToken, ttlMs,
        playerServerRoutes, candidateServerId: serverId
      });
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
      if (typeof playerServerRoutes?.initialize === "function") await playerServerRoutes.initialize();
      if (typeof serverDirectory?.initialize === "function") await serverDirectory.initialize();
      let leaseAcquired = false;
      try {
        if (worldShardGuard) {
          await worldShardGuard.acquire();
          leaseAcquired = true;
        }
        await new Promise((resolve, reject) => {
          const onErrorOnce = error => { server.off("listening", onListening); reject(error); };
          const onListening = () => { server.off("error", onErrorOnce); resolve(); };
          server.once("error", onErrorOnce);
          server.once("listening", onListening);
          server.listen(port, host);
        });
        listening = true;
        if (serverDirectory) {
          if (!Number.isSafeInteger(worldShard.maxPlayers) || worldShard.maxPlayers < 1) {
            throw new TypeError("worldShard.maxPlayers is required when publicEndpoint enables server discovery");
          }
          await serverDirectory.register({
            serverId, worldId: worldShard.worldId, endpoint: worldShard.publicEndpoint,
            maxPlayers: worldShard.maxPlayers,
            currentPlayers: worldShard.getCurrentPlayerCount ? worldShard.getCurrentPlayerCount() : 0,
            fencingToken: worldShardGuard.lease.fencingToken
          });
          directoryRegistered = true;
        }
        worldShardGuard?.startRenewal();
        if (serverDirectory) {
          directoryHeartbeat = setInterval(async () => {
            try {
              const currentPlayers = worldShard.getCurrentPlayerCount ? worldShard.getCurrentPlayerCount() : 0;
              const alive = await serverDirectory.heartbeat({ serverId, fencingToken: worldShardGuard.lease?.fencingToken, currentPlayers });
              if (!alive) { clearInterval(directoryHeartbeat); directoryHeartbeat = null; }
            } catch (error) { try { onError(error); } catch { /* stale heartbeats expire and the server disappears */ } }
          }, Math.max(1000, Math.floor(serverDirectory.heartbeatMaxAgeMs / 3)));
          directoryHeartbeat.unref?.();
        }
        simulation.start();
        return server.address();
      } catch (error) {
        if (listening) {
          await new Promise(resolve => server.close(() => resolve()));
          listening = false;
        }
        if (directoryRegistered) {
          try { await serverDirectory.unregister({ serverId, fencingToken: worldShardGuard.lease.fencingToken }); } catch { /* preserve startup error */ }
          directoryRegistered = false;
        }
        if (leaseAcquired) await worldShardGuard.release();
        throw error;
      }
    },
    async stop() {
      simulation.stop();
      worldShardGuard?.stopRenewal();
      if (directoryHeartbeat) { clearInterval(directoryHeartbeat); directoryHeartbeat = null; }
      if (directoryRegistered) {
        const fencingToken = worldShardGuard.lease?.fencingToken;
        await serverDirectory.markDraining({ serverId, fencingToken });
        await serverDirectory.unregister({ serverId, fencingToken });
        directoryRegistered = false;
      }
      if (listening) {
        await new Promise((resolve, reject) => {
          server.close(error => error ? reject(error) : resolve());
          server.closeAllConnections?.();
        });
        listening = false;
      }
      if (worldShardGuard) await worldShardGuard.release();
      if (typeof profileStore.flush === "function" && profileStore.initialized) {
        await profileStore.flush();
      }
    },
    get listening() { return listening; }
  });
}
