import { ReplicationHistory } from "../multiplayer/replication-history.js";
import { createWorldDelta, createWorldSnapshot } from "../multiplayer/replication-protocol.js";
import { normalizeCharacterProfile } from "./character-profile.js";

const validPlayerId = value => typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/.test(value);
const finiteCoordinate = value => Number.isFinite(value) && Math.abs(value) <= 1_000_000;
const copyPlayer = player => ({ id: player.id, x: player.x, z: player.z, moving: player.moving, character: player.character });
const copyMovementPlayer = player => ({ id: player.id, x: player.x, z: player.z, moving: player.moving });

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
  #walkSpeed;
  #sprintMultiplier;
  #movementInputTimeoutSeconds;
  #resolveCharacterProfile;

  constructor({ worldId = "astrea-starter", historyCapacity = 128, spawn = { x: 0, z: 0 }, walkSpeed = 5, sprintMultiplier = 1.6, movementInputTimeoutSeconds = 0.75, resolveCharacterProfile = () => null } = {}) {
    if (!finiteCoordinate(spawn?.x) || !finiteCoordinate(spawn?.z)) {
      throw new TypeError("A finite, bounded spawn position is required");
    }
    if (!Number.isFinite(walkSpeed) || walkSpeed <= 0 || !Number.isFinite(sprintMultiplier) || sprintMultiplier < 1) {
      throw new TypeError("Movement speeds must be positive and sprint multiplier must be at least 1");
    }
    if (!Number.isFinite(movementInputTimeoutSeconds) || movementInputTimeoutSeconds <= 0 || movementInputTimeoutSeconds > 10) {
      throw new RangeError("movementInputTimeoutSeconds must be within (0, 10]");
    }
    if (typeof resolveCharacterProfile !== "function") throw new TypeError("resolveCharacterProfile must be a function");
    this.#movementInputTimeoutSeconds = movementInputTimeoutSeconds;
    this.#resolveCharacterProfile = resolveCharacterProfile;
    this.#walkSpeed = walkSpeed;
    this.#sprintMultiplier = sprintMultiplier;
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

  join(context, selectedCharacter) {
    const playerId = this.#requireContext(context);
    if (this.#players.has(playerId)) return this.snapshot();
    const character = normalizeCharacterProfile(
      selectedCharacter === undefined ? this.#resolveCharacterProfile(context) : selectedCharacter
    );
    const player = { id: playerId, x: this.spawn.x, z: this.spawn.z, moving: false, direction: { x: 0, z: 0 }, sprint: false, movementInputAge: 0, character };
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
    const normalized = { x: direction.x * scale, z: direction.z * scale };
    const delta = this.#commit([{
      type: "player.movement-intent", playerId, direction: normalized, sprint
    }], serverTick);
    // Only server-validated intent is retained. Clients never submit positions.
    player.direction = normalized;
    player.sprint = sprint;
    player.moving = length > 0;
    player.movementInputAge = 0;
    return delta;
  }

  /** Advance one authoritative simulation step. deltaSeconds is server-owned. */
  advanceTick({ deltaSeconds = 1 / 20, serverTick = this.#serverTick + 1 } = {}) {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0 || deltaSeconds > 0.25) {
      throw new RangeError("deltaSeconds must be within (0, 0.25]");
    }
    if (!Number.isSafeInteger(serverTick) || serverTick <= this.#serverTick) {
      throw new RangeError("serverTick must increase for each simulation step");
    }
    const events = [];
    for (const player of this.#players.values()) {
      if (player.moving) {
        player.movementInputAge += deltaSeconds;
        if (player.movementInputAge >= this.#movementInputTimeoutSeconds) {
          player.moving = false;
          player.direction = { x: 0, z: 0 };
          player.sprint = false;
          player.movementInputAge = 0;
          events.push({ type: "player.movement-blocked", playerId: player.id, reason: "input-timeout" });
          continue;
        }
      }
      if (!player.moving) continue;
      const speed = this.#walkSpeed * (player.sprint ? this.#sprintMultiplier : 1);
      const nextX = player.x + player.direction.x * speed * deltaSeconds;
      const nextZ = player.z + player.direction.z * speed * deltaSeconds;
      if (!finiteCoordinate(nextX) || !finiteCoordinate(nextZ)) {
        player.moving = false;
        player.direction = { x: 0, z: 0 };
        player.sprint = false;
        events.push({ type: "player.movement-blocked", playerId: player.id, reason: "world-boundary" });
        continue;
      }
      player.x = nextX;
      player.z = nextZ;
      events.push({ type: "player.moved", player: copyMovementPlayer(player) });
    }
    if (events.length === 0) {
      this.#serverTick = serverTick;
      return null;
    }
    return this.#commit(events, serverTick);
  }

  hasPlayer(context) {
    const playerId = this.#requireContext(context);
    return this.#players.has(playerId);
  }

  refreshCharacterProfile(context, selectedCharacter) {
    const playerId = this.#requireContext(context);
    const player = this.#players.get(playerId);
    if (!player) throw new Error("Player is not in this world");
    const character = normalizeCharacterProfile(
      selectedCharacter === undefined ? this.#resolveCharacterProfile(context) : selectedCharacter
    );
    if (!character) throw new Error("No selected character profile is available");
    player.character = character;
    return this.#commit([{ type: "player.character-updated", player: copyPlayer(player) }]);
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
