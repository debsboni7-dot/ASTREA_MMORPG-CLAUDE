import test from "node:test";
import assert from "node:assert/strict";
import { createAstreaMultiplayerRuntime } from "../src/server/astrea-multiplayer-runtime.js";

test("composed multiplayer runtime starts HTTP transport and fixed server simulation", async () => {
  const runtime = createAstreaMultiplayerRuntime({
    tickRateHz: 20,
    sessions: undefined,
    onError(error) { throw error; },\n    resolveCharacterProfile(context) {\n      return { characterId: "char-01", name: "Kael", race: "human", sex: "male", level: 85, appearanceKey: "human-male-01", equipment: { weapon: "longsword" } };\n    }
  });
  try {
    const address = await runtime.start({ port: 0, host: "127.0.0.1" });
    assert.equal(runtime.listening, true);
    assert.equal(runtime.simulation.running, true);
    const session = runtime.sessions.createFromVerifiedIdentity({ playerId: "boni", ttlMs: 60_000 });
    const base = `http://127.0.0.1:${address.port}`;
    const health = await fetch(`${base}/health`);
    assert.equal(health.status, 200);
    const join = await fetch(`${base}/world/join`, {
      method: "POST",
      headers: { authorization: `Bearer ${session.sessionId}`, "content-type": "application/json" },
      body: "{}"
    });
    assert.equal(join.status, 200);
    const snapshot = await join.json();
    assert.equal(snapshot.state.players[0].id, "boni");\n    assert.equal(snapshot.state.players[0].character.characterId, "char-01");\n    assert.equal(snapshot.state.players[0].character.equipment.weapon, "longsword");
    assert.equal(runtime.room.playerCount, 1);
  } finally {
    await runtime.stop();
  }
  assert.equal(runtime.listening, false);
  assert.equal(runtime.simulation.running, false);
});

test("runtime rejects invalid startup configuration and duplicate starts", async () => {
  const runtime = createAstreaMultiplayerRuntime();
  await assert.rejects(runtime.start({ port: 70000 }), /valid host and TCP port/);
  await runtime.start({ port: 0 });
  try {
    await assert.rejects(runtime.start({ port: 0 }), /already listening/);
  } finally {
    await runtime.stop();
  }
});
