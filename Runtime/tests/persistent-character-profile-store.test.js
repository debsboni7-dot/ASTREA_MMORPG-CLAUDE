import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PersistentCharacterProfileStore } from "../src/server/persistent-character-profile-store.js";

const profile = (characterId, name = "Kael") => ({
  characterId, name, race: "human", sex: "male", level: 20,
  appearanceKey: "human-male-01", equipment: { weapon: "shortsword" }
});

async function withStore(run) {
  const directory = await mkdtemp(join(tmpdir(), "astrea-character-store-"));
  const filePath = join(directory, "characters.json");
  try {
    await run(filePath);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test("persists character ownership and selected character across store instances", async () => {
  await withStore(async filePath => {
    const first = await new PersistentCharacterProfileStore({ filePath }).initialize();
    first.registerCharacter("player-1", profile("char-1", "Kael"));
    first.registerCharacter("player-1", { ...profile("char-2", "Lyssia"), race: "elf", sex: "female" });
    first.selectCharacter("player-1", "char-2");
    await first.flush();

    const reopened = await new PersistentCharacterProfileStore({ filePath }).initialize();
    assert.equal(reopened.getSelectedCharacter("player-1").characterId, "char-2");
    assert.deepEqual(
      reopened.getOwnedCharacters("player-1").map(character => character.characterId),
      ["char-1", "char-2"]
    );
    assert.equal(reopened.revision, 3);
  });
});

test("persists character removal and clears a removed selection", async () => {
  await withStore(async filePath => {
    const store = await new PersistentCharacterProfileStore({ filePath }).initialize();
    store.registerCharacter("player-1", profile("char-1"));
    store.selectCharacter("player-1", "char-1");
    await store.flush();
    assert.equal(store.removeCharacter("player-1", "char-1"), true);
    await store.flush();

    const reopened = await new PersistentCharacterProfileStore({ filePath }).initialize();
    assert.equal(reopened.getSelectedCharacter("player-1"), null);
    assert.deepEqual(reopened.getOwnedCharacters("player-1"), []);
  });
});

test("serializes rapid mutations and rejects use before initialization", async () => {
  await withStore(async filePath => {
    const store = new PersistentCharacterProfileStore({ filePath });
    assert.throws(() => store.getOwnedCharacters("player-1"), /initialized/);
    await store.initialize();
    store.registerCharacter("player-1", profile("char-1"));
    store.selectCharacter("player-1", "char-1");
    store.registerCharacter("player-1", profile("char-2", "Darian"));
    await store.flush();

    const reopened = await new PersistentCharacterProfileStore({ filePath }).initialize();
    assert.equal(reopened.getSelectedCharacter("player-1").characterId, "char-1");
    assert.equal(reopened.getOwnedCharacters("player-1").length, 2);
    assert.equal(reopened.revision, 3);
  });
});

test("prevents a character ID from being claimed by two owners after restoration", async () => {
  await withStore(async filePath => {
    const store = await new PersistentCharacterProfileStore({ filePath }).initialize();
    store.registerCharacter("player-1", profile("unique-char"));
    await store.flush();
    const reopened = await new PersistentCharacterProfileStore({ filePath }).initialize();
    assert.throws(
      () => reopened.registerCharacter("player-2", profile("unique-char", "Forged")),
      /another player/
    );
  });
});
