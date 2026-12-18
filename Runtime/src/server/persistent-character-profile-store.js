import { CharacterProfileStore } from "./character-profile-store.js";
import { JsonWorldStateStore } from "./persistence/json-world-state-store.js";

const playerIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;

/**
 * Durable character ownership and selection backed by the versioned snapshot
 * store. Mutations remain synchronous for compatibility with the current
 * runtime API; call flush() before acknowledging a mutation to a client.
 */
export class PersistentCharacterProfileStore {
  #characters = new CharacterProfileStore();
  #stateStore;
  #playerIds = new Set();
  #revision = 0;
  #pending = Promise.resolve();
  #initialized = false;

  constructor({ filePath, schemaVersion = 1, maxBytes } = {}) {
    this.#stateStore = new JsonWorldStateStore({ filePath, schemaVersion, maxBytes });
  }

  async initialize() {
    if (this.#initialized) return this;
    const envelope = await this.#stateStore.load();
    if (envelope) {
      const state = envelope.state;
      if (!state || typeof state !== "object" || Array.isArray(state) ||
          Object.keys(state).length !== 1 || !Array.isArray(state.players)) {
        throw new Error("Persisted character state has an invalid structure");
      }
      const seenPlayers = new Set();
      for (const entry of state.players) {
        if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
            Object.keys(entry).some(key => !["playerId", "characters", "selectedCharacterId"].includes(key)) ||
            typeof entry.playerId !== "string" || !playerIdPattern.test(entry.playerId) ||
            !Array.isArray(entry.characters) ||
            !(entry.selectedCharacterId === null || typeof entry.selectedCharacterId === "string") ||
            seenPlayers.has(entry.playerId)) {
          throw new Error("Persisted character owner entry is invalid");
        }
        seenPlayers.add(entry.playerId);
        this.#playerIds.add(entry.playerId);
        for (const profile of entry.characters) {
          this.#characters.registerCharacter(entry.playerId, profile);
        }
        if (entry.selectedCharacterId !== null) {
          this.#characters.selectCharacter(entry.playerId, entry.selectedCharacterId);
        }
      }
      this.#revision = envelope.revision;
    }
    this.#initialized = true;
    return this;
  }

  #requireInitialized() {
    if (!this.#initialized) throw new Error("Persistent character store must be initialized before use");
  }

  #snapshot() {
    return {
      players: [...this.#playerIds].sort().map(playerId => ({
        playerId,
        characters: this.#characters.getOwnedCharacters(playerId),
        selectedCharacterId: this.#characters.getSelectedCharacter(playerId)?.characterId ?? null
      }))
    };
  }

  #scheduleSave() {
    const snapshot = this.#snapshot();
    this.#pending = this.#pending.then(async () => {
      const saved = await this.#stateStore.save(snapshot, { expectedRevision: this.#revision });
      this.#revision = saved.revision;
      return saved;
    });
    return this.#pending;
  }

  registerCharacter(playerId, profile) {
    this.#requireInitialized();
    const registered = this.#characters.registerCharacter(playerId, profile);
    this.#playerIds.add(playerId);
    this.#scheduleSave();
    return registered;
  }

  selectCharacter(playerId, characterId) {
    this.#requireInitialized();
    const selected = this.#characters.selectCharacter(playerId, characterId);
    this.#scheduleSave();
    return selected;
  }

  getSelectedCharacter(playerId) {
    this.#requireInitialized();
    return this.#characters.getSelectedCharacter(playerId);
  }

  getOwnedCharacters(playerId) {
    this.#requireInitialized();
    return this.#characters.getOwnedCharacters(playerId);
  }

  removeCharacter(playerId, characterId) {
    this.#requireInitialized();
    const removed = this.#characters.removeCharacter(playerId, characterId);
    if (removed) this.#scheduleSave();
    return removed;
  }

  async flush() {
    this.#requireInitialized();
    await this.#pending;
    return this.#revision;
  }

  get revision() {
    return this.#revision;
  }

  get initialized() {
    return this.#initialized;
  }
}
