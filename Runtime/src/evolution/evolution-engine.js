import { cloneJson, deepFreeze, isPlainObject } from "../core/behavior/behavior-validator.js";

function positiveFinite(value, name) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be greater than zero`);
  return value;
}

function validateCharacter(character) {
  if (!isPlainObject(character)) throw new TypeError("Character must be a plain object");
  if (typeof character.id !== "string" || character.id.trim() === "") throw new TypeError("Character id is required");
  if (!Number.isInteger(character.level) || character.level < 1) throw new RangeError("Character level must be a positive integer");
  if (!Number.isFinite(character.experience) || character.experience < 0) throw new RangeError("Character experience must be non-negative");
  if (character.skills !== undefined && !isPlainObject(character.skills)) throw new TypeError("Character skills must be an object");
  if (character.stats !== undefined && !isPlainObject(character.stats)) throw new TypeError("Character stats must be an object");
}

export class EvolutionEngine {
  #maxLevel;
  #maxStat;
  #experienceForNextLevel;
  #skillExperienceForNextLevel;

  constructor({
    maxLevel = 9999,
    maxStat = 10_000_000_000,
    experienceForNextLevel,
    skillExperienceForNextLevel
  } = {}) {
    if (!Number.isInteger(maxLevel) || maxLevel < 1) throw new RangeError("maxLevel must be a positive integer");
    positiveFinite(maxStat, "maxStat");
    if (typeof experienceForNextLevel !== "function") throw new TypeError("A character experience curve must be provided");
    if (typeof skillExperienceForNextLevel !== "function") throw new TypeError("A skill experience curve must be provided");
    this.#maxLevel = maxLevel;
    this.#maxStat = maxStat;
    this.#experienceForNextLevel = experienceForNextLevel;
    this.#skillExperienceForNextLevel = skillExperienceForNextLevel;
  }

  grantExperience(character, amount) {
    validateCharacter(character);
    if (character.level > this.#maxLevel) throw new RangeError("Character level exceeds maxLevel");
    if (!Number.isFinite(amount) || amount < 0) throw new RangeError("Experience amount must be non-negative");
    const next = cloneJson(character, "character");
    next.experience += amount;

    while (next.level < this.#maxLevel) {
      const threshold = positiveFinite(this.#experienceForNextLevel(next.level), "experience threshold");
      if (next.experience < threshold) break;
      next.experience -= threshold;
      next.level++;
    }

    return deepFreeze(next);
  }

  recordSkillUse(character, skillId, experienceGain = 1) {
    validateCharacter(character);
    if (character.level > this.#maxLevel) throw new RangeError("Character level exceeds maxLevel");
    if (typeof skillId !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(skillId)) {
      throw new TypeError("Skill id must be a stable identifier");
    }
    positiveFinite(experienceGain, "experienceGain");
    const next = cloneJson(character, "character");
    next.skills ||= {};
    const skill = next.skills[skillId] || { level: 1, experience: 0 };
    if (!Number.isInteger(skill.level) || skill.level < 1 || skill.level > this.#maxLevel || !Number.isFinite(skill.experience) || skill.experience < 0) {
      throw new TypeError(`Skill state is invalid: ${skillId}`);
    }

    skill.experience += experienceGain;
    while (skill.level < this.#maxLevel) {
      const threshold = positiveFinite(this.#skillExperienceForNextLevel(skill.level), "skill experience threshold");
      if (skill.experience < threshold) break;
      skill.experience -= threshold;
      skill.level++;
    }
    next.skills[skillId] = skill;
    return deepFreeze(next);
  }

  handleDeath(character) {
    validateCharacter(character);
    // Death intentionally preserves experience, skill progress and stats.
    return deepFreeze(cloneJson(character, "character"));
  }

  increaseStat(character, statId, amount) {
    validateCharacter(character);
    if (typeof statId !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(statId)) {
      throw new TypeError("Stat id must be a stable identifier");
    }
    if (!Number.isFinite(amount) || amount < 0) throw new RangeError("Stat increase must be non-negative");
    const next = cloneJson(character, "character");
    next.stats ||= {};
    const current = next.stats[statId] ?? 0;
    if (!Number.isFinite(current) || current < 0) throw new TypeError(`Stat value is invalid: ${statId}`);
    next.stats[statId] = Math.min(this.#maxStat, current + amount);
    return deepFreeze(next);
  }

  get maxLevel() {
    return this.#maxLevel;
  }

  get maxStat() {
    return this.#maxStat;
  }
}
