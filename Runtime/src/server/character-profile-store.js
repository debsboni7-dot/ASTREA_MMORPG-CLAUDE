import { normalizeCharacterProfile } from "./character-profile.js";

const playerIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;

/**
 * In-memory server-side character ownership/selection adapter.
 * Only trusted server code may register or select a character after checking ownership.
 */
export class CharacterProfileStore {
  #owned = new Map();
  #selected = new Map();
  #owners = new Map();

  registerCharacter(playerId, input) {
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
    const characterId = this.#selected.get(playerId);
    if (!characterId) return null;
    return this.#owned.get(playerId)?.get(characterId) ?? null;
  }

  getOwnedCharacters(playerId) {
    return Object.freeze([...(this.#owned.get(playerId)?.values() ?? [])]);
  }

  removeCharacter(playerId, characterId) {
    const owned = this.#owned.get(playerId);
    if (!owned || !owned.has(characterId)) return false;
    owned.delete(characterId);
    this.#owners.delete(characterId);
    if (this.#selected.get(playerId) === characterId) this.#selected.delete(playerId);
    if (owned.size === 0) this.#owned.delete(playerId);
    return true;
  }
}
