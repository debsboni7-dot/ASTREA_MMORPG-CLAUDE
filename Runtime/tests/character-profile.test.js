import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCharacterProfile } from "../src/server/character-profile.js";

const valid = {
  characterId: "char-01", name: "Kael", race: "human", sex: "male", level: 85,
  appearanceKey: "human-male-01",
  equipment: { head: "iron-helm", chest: "starter-chest", weapon: "longsword" }
};

test("normalizes a trusted character profile and all equipment slots", () => {
  const profile = normalizeCharacterProfile(valid);
  assert.equal(profile.characterId, "char-01");
  assert.equal(profile.race, "human");
  assert.equal(profile.equipment.weapon, "longsword");
  assert.equal(profile.equipment.feet, null);
  assert.ok(Object.isFrozen(profile));
  assert.ok(Object.isFrozen(profile.equipment));
});

test("allows a missing profile while a player has no selected character", () => {
  assert.equal(normalizeCharacterProfile(null), null);
});

test("rejects untrusted URLs, unsupported races, unsafe names and unknown fields", () => {
  assert.throws(() => normalizeCharacterProfile({ ...valid, appearanceKey: "https://evil.test/avatar.glb" }), /asset key/);
  assert.throws(() => normalizeCharacterProfile({ ...valid, race: "undead" }), /race/);
  assert.throws(() => normalizeCharacterProfile({ ...valid, name: "<script>" }), /name/);
  assert.throws(() => normalizeCharacterProfile({ ...valid, isAdmin: true }), /unknown fields/);
  assert.throws(() => normalizeCharacterProfile({ ...valid, equipment: { weapon: "../secret" } }), /asset key/);
});

test("rejects invalid levels and malformed equipment slots", () => {
  assert.throws(() => normalizeCharacterProfile({ ...valid, level: 10000 }), /level/);
  assert.throws(() => normalizeCharacterProfile({ ...valid, equipment: { wings: "angel-wings" } }), /equipment/);
});
