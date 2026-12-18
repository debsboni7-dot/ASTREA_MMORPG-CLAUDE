import { validateReplicationMessage } from "./replication-protocol.js";

export class ReplicationHistory {
  #worldId;
  #revision;
  #capacity;
  #deltas = [];

  constructor({ worldId, initialRevision = 0, capacity = 64 } = {}) {
    if (typeof worldId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/.test(worldId)) {
      throw new TypeError("A valid worldId is required");
    }
    if (!Number.isSafeInteger(initialRevision) || initialRevision < 0) {
      throw new RangeError("initialRevision must be a non-negative safe integer");
    }
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 4096) {
      throw new RangeError("capacity must be an integer between 1 and 4096");
    }
    this.#worldId = worldId;
    this.#revision = initialRevision;
    this.#capacity = capacity;
  }

  append(input) {
    const delta = validateReplicationMessage(input);
    if (delta.type !== "world.delta") throw new TypeError("Only world.delta messages can enter replication history");
    if (delta.worldId !== this.#worldId) throw new Error("Delta belongs to a different world");
    if (delta.baseRevision !== this.#revision) {
      throw new Error("Delta baseRevision does not match the current world revision");
    }
    this.#deltas.push(delta);
    this.#revision = delta.revision;
    if (this.#deltas.length > this.#capacity) this.#deltas.shift();
    return this.#revision;
  }

  planResume(lastRevision) {
    if (!Number.isSafeInteger(lastRevision) || lastRevision < 0) {
      throw new RangeError("lastRevision must be a non-negative safe integer");
    }
    if (lastRevision > this.#revision) {
      return Object.freeze({ type: "snapshot-required", reason: "client-ahead", currentRevision: this.#revision });
    }
    if (lastRevision === this.#revision) {
      return Object.freeze({ type: "up-to-date", currentRevision: this.#revision, deltas: Object.freeze([]) });
    }

    const first = this.#deltas.findIndex(delta => delta.baseRevision === lastRevision);
    if (first < 0) {
      return Object.freeze({ type: "snapshot-required", reason: "history-expired", currentRevision: this.#revision });
    }

    const available = this.#deltas.slice(first);
    let expectedRevision = lastRevision;
    for (const delta of available) {
      if (delta.baseRevision !== expectedRevision) {
        return Object.freeze({ type: "snapshot-required", reason: "history-gap", currentRevision: this.#revision });
      }
      expectedRevision = delta.revision;
    }
    if (expectedRevision !== this.#revision) {
      return Object.freeze({ type: "snapshot-required", reason: "history-gap", currentRevision: this.#revision });
    }
    return Object.freeze({
      type: "deltas",
      fromRevision: lastRevision,
      currentRevision: this.#revision,
      deltas: Object.freeze(available)
    });
  }

  get revision() { return this.#revision; }
  get size() { return this.#deltas.length; }
}
