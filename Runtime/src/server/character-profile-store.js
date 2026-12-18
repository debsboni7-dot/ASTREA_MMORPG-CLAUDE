import { normalizeCharacterProfile } from "./character-profile.js";

const playerIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;
const SCHEMA_VERSION = 1;

/**
 * Server-side character ownership and selection store.
 * Optional persistence adapters must implement async load() and save(snapshot).
 */
export class CharacterProfileStore {
  #owned = new Map();
  #selected = new Map();
  #owners = new Map();
  #persistence;
  #initialized;
  #flushPromise = Promise.resolve();

  constructor({ persistence = null } = {}) {
    if (persistence !== null &&
        (!persistence || typeof persistence.load !== "function" || typeof persistence.save !== "function")) {
      throw new TypeError("Character persistence must implement load() and save(snapshot)");
    }
    this.#persistence = persistence;
    this.#initialized = persistence === null;
  }

  get initialized() {
    return this.#initialized;
  }

  async initialize() {
    if (this.#initialized) return this;
    const snapshot = await this.#persistence.load();
    if (snapshot !== null && snapshot !== undefined) {
      if (!snapshot || typeof snapshot !== "object" || snapshot.schemaVersion !== SCHEMA_VERSION ||
          !Array.isArray(snapshot.players)) {
        throw new TypeError("Character persistence snapshot has an unsupported format");
      }
      const restored = new CharacterProfileStore();
      for (const entry of snapshot.players) {
        if (!entry || typeof entry !== "object" || !Array.isArray(entry.characters) ||
            (entry.selectedCharacterId !== null && typeof entry.selectedCharacterId !== "string")) {
          throw new TypeError("Character persistence contains an invalid player record");
        }
        for (const profile of entry.characters) restored.registerCharacter(entry.playerId, profile);
        if (entry.selectedCharacterId !== null) {
          restored.selectCharacter(entry.playerId, entry.selectedCharacterId);
        }
      }
      this.#owned = restored.#owned;
      this.#selected = restored.#selected;
      this.#owners = restored.#owners;
    }
    this.#initialized = true;
    return this;
  }

  #assertInitialized() {
    if (!this.#initialized) throw new Error("Character profile store must be initialized before use");
  }

  registerCharacter(playerId, input) {
    this.#assertInitialized();
    if (typeof playerId !== "string" || !playerIdPattern.test(playerId)) {
      throw new TypeError("A valid authenticated owner playerId is required");
    }
    const profile = normalizeCharacterProfile(input);
    if (!profile) throw new TypeError("A character profile is required");
    const existingOwner = this.#owners.get(profile.characterId);
    if (existingOwner && existingOwner !== playerId) throw new Error("Character is already registered to another player");
    this.#owners.set(profile.characterId, playerId);
    let owned = this.#owned.get(playerId);
    if (!owned) {
      owned = new Map();
      this.#owned.set(playerId, owned);
    }
    owned.set(profile.characterId, profile);
    return profile;
  }

  selectCharacter(playerId, characterId) {
    this.#assertInitialized();
    if (typeof playerId !== "string" || !playerIdPattern.test(playerId)) {
      throw new TypeError("A valid authenticated owner playerId is required");
    }
    if (typeof characterId !== "string" || !playerIdPattern.test(characterId)) {
      throw new TypeError("A valid characterId is required");
    }
    const profile = this.#owned.get(playerId)?.get(characterId);
    if (!profile) throw new Error("Character does not belong to this player");
    this.#selected.set(playerId, characterId);
    return profile;
  }

  getSelectedCharacter(playerId) {
    this.#assertInitialized();
    const characterId = this.#selected.get(playerId);
    if (!characterId) return null;
    return this.#owned.get(playerId)?.get(characterId) ?? null;
  }

  getOwnedCharacters(playerId) {
    this.#assertInitialized();
    return Object.freeze([...(this.#owned.get(playerId)?.values() ?? [])]);
  }

  removeCharacter(playerId, characterId) {
    this.#assertInitialized();
    const owned = this.#owned.get(playerId);
    if (!owned || !owned.has(characterId)) return false;
    owned.delete(characterId);
    this.#owners.delete(characterId);
    if (this.#selected.get(playerId) === characterId) this.#selected.delete(playerId);
    if (owned.size === 0) this.#owned.delete(playerId);
    return true;
  }

  async flush() {
    this.#assertInitialized();
    if (!this.#persistence) return;
    const snapshot = Object.freeze({
      schemaVersion: SCHEMA_VERSION,
      players: Object.freeze([...this.#owned.entries()].map(([playerId, characters]) => Object.freeze({
        playerId,
        characters: Object.freeze([...characters.values()]),
        selectedCharacterId: this.#selected.get(playerId) ?? null
      })))
    });
    const previous = this.#flushPromise.catch(() => {});
    this.#flushPromise = previous.then(() => this.#persistence.save(snapshot));
    return this.#flushPromise;
  }
}
