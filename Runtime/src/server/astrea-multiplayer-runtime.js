import { AuthoritativeWorldRoom } from "./authoritative-world-room.js";
import { createAstreaHttpServer } from "./http-multiplayer-server.js";
import { SessionRegistry } from "./session-registry.js";
import { createWorldSimulationLoop } from "./world-simulation-loop.js";

/**
 * Compose the local multiplayer runtime. Session issuance remains an explicit
 * trusted boundary: the host app must call createFromVerifiedIdentity only
 * after its real authentication provider has verified the player.
 */
export function createAstreaMultiplayerRuntime({
  sessions = new SessionRegistry(),
  room,
  resolveCharacterProfile = () => null,
  tickRateHz = 20,
  onError = error => { throw error; }
} = {}) {
  if (typeof resolveCharacterProfile !== "function") throw new TypeError("resolveCharacterProfile must be a function");
  const worldRoom = room ?? new AuthoritativeWorldRoom({ resolveCharacterProfile });
  const server = createAstreaHttpServer({ sessions, room: worldRoom });
  const simulation = createWorldSimulationLoop({ room: worldRoom, tickRateHz, onError });
  let listening = false;

  return Object.freeze({
    server,
    sessions,
    room: worldRoom,
    simulation,
    async start({ port = 0, host = "127.0.0.1" } = {}) {
      if (listening) throw new Error("ASTREA multiplayer runtime is already listening");
      if (!Number.isInteger(port) || port < 0 || port > 65535 || typeof host !== "string" || !host) {
        throw new TypeError("A valid host and TCP port are required");
      }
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
      if (!listening) return;
      await new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
        server.closeAllConnections?.();
      });
      listening = false;
    },
    get listening() { return listening; }
  });
}
