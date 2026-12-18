import test from "node:test";
import assert from "node:assert/strict";
import { CharacterProfileStore } from "../src/server/character-profile-store.js";

const profile = (characterId, name) => ({
  characterId, name, race: "human", sex: "male", level: 20,
  appearanceKey: "human-male-01", equipment: { weapon: "shortsword" }
});

test("character store registers owned profiles and resolves the selected character", () => {
  const store = new CharacterProfileStore();
  store.registerCharacter("player-1", profile("char-1", "Kael"));
  store.registerCharacter("player-1", profile("char-2", "Darian"));
  assert.equal(store.getSelectedCharacter("player-1"), null);
  store.selectCharacter("player-1", "char-2");
  assert.equal(store.getSelectedCharacter("player-1").name, "Darian");
  assert.deepEqual(store.getOwnedCharacters("player-1").map(item => item.characterId), ["char-1", "char-2"]);
});

test("character store prevents selecting another player's character", () => {
  const store = new CharacterProfileStore();
  store.registerCharacter("player-1", profile("char-1", "Kael"));
  assert.throws(() => store.selectCharacter("player-2", "char-1"), /does not belong/);
  assert.throws(() => store.registerCharacter("../bad", profile("char-2", "Darian")), /owner playerId/);
});

test("removing the selected character clears selection", () => {
  const store = new CharacterProfileStore();
  store.registerCharacter("player-1", profile("char-1", "Kael"));
  store.selectCharacter("player-1", "char-1");
  assert.equal(store.removeCharacter("player-1", "char-1"), true);
  assert.equal(store.getSelectedCharacter("player-1"), null);
  assert.equal(store.removeCharacter("player-1", "missing"), false);
});

test("character identifiers cannot be registered to multiple owners", () => {
  const store = new CharacterProfileStore();
  store.registerCharacter("player-1", profile("globally-unique", "Kael"));
  assert.throws(() => store.registerCharacter("player-2", profile("globally-unique", "Forged")), /another player/);
});
