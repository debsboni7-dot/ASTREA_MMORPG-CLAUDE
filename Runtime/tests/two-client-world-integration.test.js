import test from "node:test";
import assert from "node:assert/strict";
import { createAstreaMultiplayerRuntime } from "../src/server/astrea-multiplayer-runtime.js";
import { createHttpWorldClient } from "../src/multiplayer/http-world-client.js";

test("two browser clients share an authoritative world, replicate movement and observe departures", async t => {
  const runtime = createAstreaMultiplayerRuntime({ tickRateHz: 20 });
  const address = await runtime.start({ host: "127.0.0.1", port: 0 });
  t.after(async () => runtime.stop());

  // Test-only trusted identity injection. Production session issuance must follow
  // verification by the real authentication provider.
  const firstSession = runtime.sessions.createFromVerifiedIdentity({
    playerId: "boni",
    ttlMs: 60_000
  });
  const secondSession = runtime.sessions.createFromVerifiedIdentity({
    playerId: "player-2",
    ttlMs: 60_000
  });

  runtime.characterProfiles.registerCharacter("boni", {
    characterId: "boni-human",
    name: "Kael",
    race: "human",
    sex: "male",
    level: 85,
    appearanceKey: "human-male-01",
    equipment: { weapon: "iron-sword" }
  });
  runtime.characterProfiles.selectCharacter("boni", "boni-human");

  const baseUrl = `http://127.0.0.1:${address.port}`;
  const first = createHttpWorldClient({
    baseUrl,
    sessionToken: firstSession.sessionId
  });
  const second = createHttpWorldClient({
    baseUrl,
    sessionToken: secondSession.sessionId
  });

  const firstInitial = await first.connect();
  const secondInitial = await second.connect();
  assert.equal(firstInitial.players.length, 1);
  assert.equal(secondInitial.players.length, 2);
  assert.equal(secondInitial.players.find(player => player.id === "boni").character.characterId, "boni-human");

  // The first client has not yet seen the second client's join revision.
  // move() must recover the missing revision rather than rejecting a valid intent.
  await first.move({ x: 1, z: 0 }, { sprint: false });

  let secondAfterMovement;
  for (let attempt = 0; attempt < 12; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 50));
    secondAfterMovement = await second.sync();
    const current = secondAfterMovement.players.find(player => player.id === "boni");
    if (current && current.x > 0) break;
  }
  const remotePlayer = secondAfterMovement.players.find(player => player.id === "boni");
  assert.ok(remotePlayer);
  assert.ok(remotePlayer.x > 0, "server simulation must move the player");
  assert.equal(remotePlayer.z, 0);
  assert.equal(remotePlayer.character.characterId, "boni-human");

  // Send an explicit stop intent, then verify both clients converge on the same
  // final server-owned position after all concurrent world revisions are applied.
  await first.move({ x: 0, z: 0 }, { sprint: false });
  const [firstAfterMovement, secondAfterStop] = await Promise.all([first.sync(), second.sync()]);
  const firstPlayer = firstAfterMovement.players.find(player => player.id === "boni");
  const secondPlayer = secondAfterStop.players.find(player => player.id === "boni");
  assert.equal(firstPlayer.x, secondPlayer.x);
  assert.equal(firstPlayer.z, secondPlayer.z);
  assert.equal(firstPlayer.moving, false);
  assert.equal(secondPlayer.moving, false);

  await first.leave();
  const secondAfterDeparture = await second.sync();
  assert.equal(secondAfterDeparture.players.some(player => player.id === "boni"), false);
  assert.equal(secondAfterDeparture.players.length, 1);
});
