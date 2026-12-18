import test from "node:test";
import assert from "node:assert/strict";
import { createAstreaMultiplayerRuntime } from "../src/server/astrea-multiplayer-runtime.js";
import { createHttpWorldClient } from "../src/multiplayer/http-world-client.js";

test("two browser clients share an authoritative world, replicate movement and observe departures", async t => {
  const runtime = createAstreaMultiplayerRuntime({ tickRateHz: 1 });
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

  await first.move({ x: 1, z: 0 }, { sprint: false });

  // Advance a deterministic server-owned simulation step rather than trusting
  // a position supplied by either browser client.
  runtime.room.advanceTick({
    deltaSeconds: 1 / 20,
    serverTick: runtime.room.serverTick + 1
  });

  const secondAfterMovement = await second.sync();
  const remotePlayer = secondAfterMovement.players.find(player => player.id === "boni");
  assert.ok(remotePlayer);
  assert.equal(remotePlayer.x, 0.25);
  assert.equal(remotePlayer.z, 0);
  assert.equal(remotePlayer.character.characterId, "boni-human");

  const firstAfterMovement = await first.sync();
  assert.equal(firstAfterMovement.players.find(player => player.id === "boni").x, 0.25);

  await first.leave();
  const secondAfterDeparture = await second.sync();
  assert.equal(secondAfterDeparture.players.some(player => player.id === "boni"), false);
  assert.equal(secondAfterDeparture.players.length, 1);
});
