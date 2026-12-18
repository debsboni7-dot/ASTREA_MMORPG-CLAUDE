import { ReplicationHistory } from "../multiplayer/replication-history.js";
import { createWorldDelta, createWorldSnapshot } from "../multiplayer/replication-protocol.js";

const validPlayerId = value => typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/.test(value);
const finiteCoordinate = value => Number.isFinite(value) && Math.abs(value) <= 1_000_000;
const copyPlayer = player => ({ id: player.id, x: player.x, z: player.z, moving: player.moving });

/**
 * In-memory authoritative room. It deliberately knows nothing about sockets or
 * credentials: callers must pass the trusted context returned by the session gateway.
 */
export class AuthoritativeWorldRoom {
  #worldId;
  #players = new Map();
  #revision = 0;
  #serverTick = 0;
  #history;

  constructor({ worldId = "astrea-starter", historyCapacity = 128, spawn = { x: 0, z: 0 } } = {}) {
    if (!finiteCoordinate(spawn?.x) || !finiteCoordinate(spawn?.z)) {
      throw new TypeError("A finite, bounded spawn position is required");
    }
    this.#worldId = worldId;
    this.#history = new ReplicationHistory({ worldId, capacity: historyCapacity });
    this.spawn = Object.freeze({ x: spawn.x, z: spawn.z });
  }

  #requireContext(context) {
    if (!context || !validPlayerId(context.playerId)) {
      throw new TypeError("Trusted authenticated player context is required");
    }
    return context.playerId;
  }

  #commit(events, serverTick = this.#serverTick + 1) {
    if (!Number.isSafeInteger(serverTick) || serverTick < this.#serverTick) {
      throw new RangeError("serverTick must be a non-decreasing safe integer");
    }
    const baseRevision = this.#revision;
    const revision = baseRevision + 1;
    if (!Number.isSafeInteger(revision)) throw new RangeError("World revision exhausted");
    const delta = createWorldDelta({
      worldId: this.#worldId, baseRevision, revision, serverTick, events
    });
    this.#history.append(delta);
    this.#revision = revision;
    this.#serverTick = serverTick;
    return delta;
  }

  join(context) {
    const playerId = this.#requireContext(context);
    if (this.#players.has(playerId)) return this.snapshot();
    const player = { id: playerId, x: this.spawn.x, z: this.spawn.z, moving: false };
    this.#players.set(playerId, player);
    this.#commit([{ type: "player.joined", player: copyPlayer(player) }]);
    return this.snapshot();
  }

  move(context, direction, { sprint = false, serverTick } = {}) {
    const playerId = this.#requireContext(context);
    const player = this.#players.get(playerId);
    if (!player) throw new Error("Player is not in this world");
    if (!direction || !Number.isFinite(direction.x) || !Number.isFinite(direction.z) ||
        Math.abs(direction.x) > 1 || Math.abs(direction.z) > 1) {
      throw new TypeError("Movement direction must be finite and within [-1, 1]");
    }
    if (typeof sprint !== "boolean") throw new TypeError("sprint must be boolean");
    const length = Math.hypot(direction.x, direction.z);
    const scale = length > 1 ? 1 / length : 1;
    // The room records normalized intent. Actual displacement belongs to the
    // authoritative simulation tick, not to client-provided coordinates.
    player.moving = length > 0;
    const delta = this.#commit([{
      type: "player.movement-intent",
      playerId,
      direction: { x: direction.x * scale, z: direction.z * scale },
      sprint
    }], serverTick);
    return delta;
  }

  leave(context) {
    const playerId = this.#requireContext(context);
    if (!this.#players.has(playerId)) return null;
    this.#players.delete(playerId);
    return this.#commit([{ type: "player.left", playerId }]);
  }

  snapshot() {
    return createWorldSnapshot({
      worldId: this.#worldId,
      revision: this.#revision,
      serverTick: this.#serverTick,
      state: { players: [...this.#players.values()].map(copyPlayer) }
    });
  }

  resume(lastRevision) {
    return this.#history.planResume(lastRevision);
  }

  get playerCount() { return this.#players.size; }
  get revision() { return this.#revision; }
  get serverTick() { return this.#serverTick; }
}
