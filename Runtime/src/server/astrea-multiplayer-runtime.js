import { AuthoritativeWorldRoom } from "./authoritative-world-room.js";
import { CharacterProfileStore } from "./character-profile-store.js";
import { createAstreaHttpServer } from "./http-multiplayer-server.js";
import { SessionRegistry } from "./session-registry.js";
import { createVerifiedIdentitySessionIssuer } from "./verified-identity-session-issuer.js";
import { createWorldSimulationLoop } from "./world-simulation-loop.js";

/**
 * Compose the local multiplayer runtime. Session issuance remains an explicit
 * trusted boundary: the host app must call createFromVerifiedIdentity only
 * after its real authentication provider has verified the player.
 */
export function createAstreaMultiplayerRuntime({
  sessions = new SessionRegistry(),
  room,
  characterProfiles = new CharacterProfileStore(),
  resolveCharacterProfile,
  allowedOrigins = [],
  tickRateHz = 20,
  onError = error => { throw error; }
} = {}) {
  if (!characterProfiles || typeof characterProfiles.getSelectedCharacter !== "function") throw new TypeError("A character profile store is required");
  if (resolveCharacterProfile !== undefined && typeof resolveCharacterProfile !== "function") throw new TypeError("resolveCharacterProfile must be a function");
  const profileResolver = resolveCharacterProfile ?? (context => characterProfiles.getSelectedCharacter(context.playerId));
  const worldRoom = room ?? new AuthoritativeWorldRoom({ resolveCharacterProfile: profileResolver });
  const server = createAstreaHttpServer({ sessions, room: worldRoom, characterProfiles, allowedOrigins });
  const simulation = createWorldSimulationLoop({ room: worldRoom, tickRateHz, onError });
  let listening = false;

  return Object.freeze({
    server,
    sessions,
    characterProfiles,
    createIdentitySessionIssuer({ verifyIdentityToken, ttlMs } = {}) {
      return createVerifiedIdentitySessionIssuer({ sessions, verifyIdentityToken, ttlMs });
    },
    room: worldRoom,
    simulation,
    async start({ port = 0, host = "127.0.0.1" } = {}) {
      if (listening) throw new Error("ASTREA multiplayer runtime is already listening");
      if (!Number.isInteger(port) || port < 0 || port > 65535 || typeof host !== "string" || !host) {
        throw new TypeError("A valid host and TCP port are required");
      }
      if (typeof characterProfiles.initialize === "function") await characterProfiles.initialize();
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
      if (typeof characterProfiles.flush === "function" && characterProfiles.initialized) {
        await characterProfiles.flush();
      }
    },
    get listening() { return listening; }
  });
}
