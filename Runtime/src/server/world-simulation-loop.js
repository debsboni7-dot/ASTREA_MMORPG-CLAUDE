/**
 * Owns the server-side fixed-rate simulation clock for an authoritative room.
 * The loop never accepts timing or position data from a connected client.
 */
export function createWorldSimulationLoop({
  room,
  tickRateHz = 20,
  schedule = setInterval,
  cancel = clearInterval,
  beforeTick = () => {},
  onError = error => { throw error; }
} = {}) {
  if (!room || typeof room.advanceTick !== "function" || !Number.isFinite(tickRateHz) || tickRateHz < 1 || tickRateHz > 60) {
    throw new TypeError("A world room and tick rate between 1 and 60 Hz are required");
  }
  if (typeof schedule !== "function" || typeof cancel !== "function" ||
      typeof beforeTick !== "function" || typeof onError !== "function") {
    throw new TypeError("Scheduler, cancellation and error handler must be functions");
  }

  let handle = null;
  const deltaSeconds = 1 / tickRateHz;

  return Object.freeze({
    start() {
      if (handle !== null) return false;
      handle = schedule(() => {
        try {
          if (beforeTick() === false) {
            if (handle !== null) {
              cancel(handle);
              handle = null;
            }
            return;
          }
          room.advanceTick({ deltaSeconds, serverTick: room.serverTick + 1 });
        } catch (error) {
          if (error?.code === "world_shard_lease_lost") {
            if (handle !== null) {
              cancel(handle);
              handle = null;
            }
            return;
          }
          onError(error);
        }
      }, 1000 / tickRateHz);
      handle?.unref?.();
      return true;
    },
    stop() {
      if (handle === null) return false;
      cancel(handle);
      handle = null;
      return true;
    },
    get running() { return handle !== null; },
    get tickRateHz() { return tickRateHz; }
  });
}
