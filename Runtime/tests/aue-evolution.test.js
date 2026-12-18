import test from "node:test";
import assert from "node:assert/strict";
import { EvolutionEngine } from "../src/evolution/evolution-engine.js";

const createEngine = (options = {}) => new EvolutionEngine({
  maxLevel: 5,
  maxStat: 10_000_000_000,
  experienceForNextLevel: level => level * 100,
  skillExperienceForNextLevel: level => level * 10,
  ...options
});

const character = () => ({
  id: "char-001",
  level: 1,
  experience: 0,
  skills: {},
  stats: { strength: 10 }
});

test("AUE grants experience and advances character levels using a configurable curve", () => {
  const engine = createEngine();
  const next = engine.grantExperience(character(), 350);
  assert.equal(next.level, 3);
  assert.equal(next.experience, 50);
  assert.equal(character().level, 1);
});

test("AUE advances skills through repeated use without a fixed global curve", () => {
  const engine = createEngine();
  const first = engine.recordSkillUse(character(), "sword", 10);
  const second = engine.recordSkillUse(first, "sword", 20);
  assert.deepEqual(second.skills.sword, { level: 3, experience: 0 });
});

test("AUE preserves character and skill experience on death", () => {
  const engine = createEngine();
  const progressed = engine.recordSkillUse(engine.grantExperience(character(), 50), "sword", 7);
  const afterDeath = engine.handleDeath(progressed);
  assert.equal(afterDeath.experience, progressed.experience);
  assert.deepEqual(afterDeath.skills, progressed.skills);
  assert.deepEqual(afterDeath.stats, progressed.stats);
});

test("AUE caps character level and stats at configured limits", () => {
  const engine = createEngine({ maxLevel: 2 });
  const progressed = engine.grantExperience(character(), 10_000);
  assert.equal(progressed.level, 2);
  assert.equal(progressed.experience, 9_900);
  const capped = engine.increaseStat({ ...character(), stats: { strength: 9_999_999_999 } }, "strength", 100);
  assert.equal(capped.stats.strength, 10_000_000_000);
});

test("AUE rejects invalid experience, skill state and missing progression curves", () => {
  assert.throws(() => new EvolutionEngine(), /experience curve/);
  const engine = createEngine();
  assert.throws(() => engine.grantExperience(character(), -1), /non-negative/);
  assert.throws(() => engine.recordSkillUse(character(), "sword", 0), /greater than zero/);
  assert.throws(() => engine.recordSkillUse({ ...character(), skills: { sword: { level: 0, experience: 0 } } }, "sword"), /Skill state is invalid/);
  assert.throws(() => engine.grantExperience({ ...character(), level: 6 }, 1), /exceeds maxLevel/);
  assert.throws(() => engine.recordSkillUse({ ...character(), skills: { sword: { level: 6, experience: 0 } } }, "sword"), /Skill state is invalid/);
});
