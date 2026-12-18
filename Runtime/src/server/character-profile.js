const idPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;
const namePattern = /^[^<>\u0000-\u001f]{1,32}$/;
const races = new Set(["human", "elf", "dwarf", "demon", "angel", "orc", "dragonoid"]);
const equipmentSlots = ["head", "chest", "legs", "feet", "weapon", "offhand"];

function optionalAssetKey(value, label) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || !idPattern.test(value)) {
    throw new TypeError(`${label} must be a safe asset key or null`);
  }
  return value;
}

/**
 * Validate a character profile resolved by trusted server code.
 * Asset keys are identifiers, never arbitrary URLs supplied by a client.
 */
export function normalizeCharacterProfile(input) {
  if (input === null || input === undefined) return null;
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Character profile must be an object");
  }
  const allowed = ["characterId", "name", "race", "sex", "level", "appearanceKey", "equipment"];
  if (Object.keys(input).some(key => !allowed.includes(key))) {
    throw new TypeError("Character profile contains unknown fields");
  }
  if (typeof input.characterId !== "string" || !idPattern.test(input.characterId)) {
    throw new TypeError("Character profile requires a valid characterId");
  }
  if (typeof input.name !== "string" || !namePattern.test(input.name)) {
    throw new TypeError("Character name must contain 1 to 32 safe characters");
  }
  if (!races.has(input.race)) throw new TypeError("Character race is not supported");
  if (input.sex !== "male" && input.sex !== "female") throw new TypeError("Character sex must be male or female");
  if (!Number.isSafeInteger(input.level) || input.level < 1 || input.level > 9999) {
    throw new RangeError("Character level must be between 1 and 9999");
  }
  const appearanceKey = optionalAssetKey(input.appearanceKey, "appearanceKey");
  if (!appearanceKey) throw new TypeError("Character appearanceKey is required");
  const equipmentInput = input.equipment ?? {};
  if (!equipmentInput || typeof equipmentInput !== "object" || Array.isArray(equipmentInput) ||
      Object.keys(equipmentInput).some(key => !equipmentSlots.includes(key))) {
    throw new TypeError("Character equipment contains invalid slots");
  }
  const equipment = Object.fromEntries(equipmentSlots.map(slot => [
    slot, optionalAssetKey(equipmentInput[slot], `equipment.${slot}`)
  ]));
  return Object.freeze({
    characterId: input.characterId,
    name: input.name,
    race: input.race,
    sex: input.sex,
    level: input.level,
    appearanceKey,
    equipment: Object.freeze(equipment)
  });
}
