import test from "node:test";
import assert from "node:assert/strict";
import { createWorldSimulationLoop } from "../src/server/world-simulation-loop.js";

test("simulation loop advances the authoritative room at a fixed server-owned rate", () => {
  const calls = [];
  let callback;
  const room = {
    serverTick: 4,
    advanceTick(args) { calls.push(args); this.serverTick = args.serverTick; }
  };
  const loop = createWorldSimulationLoop({
    room,
    tickRateHz: 20,
    schedule(fn, delay) { callback = fn; assert.equal(delay, 50); return 17; },
    cancel(handle) { assert.equal(handle, 17); }
  });
  assert.equal(loop.start(), true);
  assert.equal(loop.start(), false);
  callback();
  assert.deepEqual(calls, [{ deltaSeconds: 0.05, serverTick: 5 }]);
  assert.equal(loop.stop(), true);
  assert.equal(loop.stop(), false);
  assert.equal(loop.running, false);
});

test("simulation loop validates its rate and reports room errors", () => {
  const errors = [];
  assert.throws(() => createWorldSimulationLoop({ room: {}, tickRateHz: 20 }), /room/);
  assert.throws(() => createWorldSimulationLoop({ room: { advanceTick() {} }, tickRateHz: 120 }), /tick rate/);
  let callback;
  const loop = createWorldSimulationLoop({
    room: { serverTick: 0, advanceTick() { throw new Error("tick failed"); } },
    schedule(fn) { callback = fn; return 1; },
    cancel() {},
    onError(error) { errors.push(error.message); }
  });
  loop.start();
  callback();
  assert.deepEqual(errors, ["tick failed"]);
  loop.stop();
});
