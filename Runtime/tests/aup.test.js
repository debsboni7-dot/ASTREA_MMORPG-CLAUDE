import test from "node:test";
import assert from "node:assert/strict";
import { createAUPWorld } from "../src/core/physics/aup-world.js";

test("AUP simulates a dynamic body falling onto a fixed floor", async () => {
  const physics = await createAUPWorld();
  physics.createFixedBox({
    id: "floor",
    position: { x: 0, y: -0.5, z: 0 },
    halfExtents: { x: 5, y: 0.5, z: 5 }
  });
  physics.createDynamicBox({
    id: "crate",
    position: { x: 0, y: 2, z: 0 },
    halfExtents: { x: 0.5, y: 0.5, z: 0.5 },
    mass: 2
  });

  for (let i = 0; i < 240; i++) physics.stepFixed();
  const state = physics.getBodyState("crate");
  assert.ok(state.position.y > 0.45 && state.position.y < 0.65, `crate settled at y=${state.position.y}`);
  assert.ok(Math.abs(state.linearVelocity.y) < 0.1);
  physics.free();
});

test("AUP uses a fixed timestep accumulator and caps substeps", async () => {
  const physics = await createAUPWorld({ fixedTimestep: 1 / 60 });
  assert.equal(physics.advance(1 / 120), 0);
  assert.equal(physics.advance(1 / 120), 1);
  assert.equal(physics.advance(1), 4);
  assert.equal(physics.fixedTimestep, 1 / 60);
  physics.free();
});

test("AUP rejects duplicate IDs and invalid body geometry", async () => {
  const physics = await createAUPWorld();
  const box = {
    id: "floor",
    position: { x: 0, y: 0, z: 0 },
    halfExtents: { x: 1, y: 1, z: 1 }
  };
  physics.createFixedBox(box);
  assert.throws(() => physics.createFixedBox(box), /Duplicate physics body id/);
  assert.throws(() => physics.createDynamicBox({
    id: "bad",
    position: { x: 0, y: 0, z: 0 },
    halfExtents: { x: 0, y: 1, z: 1 }
  }), /halfExtents.x/);
  physics.free();
});

test("AUP removes bodies and frees safely", async () => {
  const physics = await createAUPWorld();
  physics.createDynamicBox({
    id: "crate",
    position: { x: 0, y: 1, z: 0 },
    halfExtents: { x: 0.5, y: 0.5, z: 0.5 }
  });
  assert.equal(physics.bodyCount, 1);
  assert.equal(physics.removeBody("crate"), true);
  assert.equal(physics.removeBody("crate"), false);
  assert.equal(physics.bodyCount, 0);
  physics.free();
  physics.free();
  assert.throws(() => physics.stepFixed(), /disposed/);
});

test("AUP rejects a fractional solver iteration count", async () => {
  await assert.rejects(() => createAUPWorld({ solverIterations: 1.5 }), /positive integer/);
});
