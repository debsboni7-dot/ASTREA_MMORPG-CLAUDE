import test from "node:test";
import assert from "node:assert/strict";
import { BehaviorEngine } from "../src/core/behavior/behavior-engine.js";

const graph = {
  id: "wooden-door",
  version: 1,
  entry: "interact",
  nodes: [
    { id: "interact", type: "trigger", trigger: "interact", next: "has-key" },
    { id: "has-key", type: "condition", condition: "hasItem", params: { itemId: "iron-key" }, ifTrue: "unlock", ifFalse: "locked" },
    { id: "unlock", type: "action", action: "emit", params: { event: "door-unlocked" }, next: "done" },
    { id: "locked", type: "action", action: "emit", params: { event: "door-locked" }, next: "done" },
    { id: "done", type: "end" }
  ]
};

const createEngine = () => new BehaviorEngine()
  .registerCondition("hasItem", (context, params) => context.inventory.includes(params.itemId))
  .registerAction("emit", (_context, params) => ({ type: params.event }));

test("AUBE evaluates a deterministic condition and emits an allowed action event", () => {
  const engine = createEngine();
  const result = engine.execute(graph, { trigger: "interact", inventory: ["iron-key"] });
  assert.deepEqual(result, {
    status: "completed",
    steps: 4,
    events: [{ type: "door-unlocked" }]
  });
});

test("AUBE follows the false branch when a condition is not met", () => {
  const engine = createEngine();
  const result = engine.execute(graph, { trigger: "interact", inventory: [] });
  assert.deepEqual(result.events, [{ type: "door-locked" }]);
});

test("AUBE ignores a graph when its trigger does not match", () => {
  const engine = createEngine();
  const result = engine.execute(graph, { trigger: "on-tick", inventory: [] });
  assert.deepEqual(result, { status: "ignored", steps: 1, events: [] });
});

test("AUBE rejects unknown actions, missing nodes, cycles and unreachable nodes", () => {
  const engine = createEngine();
  assert.throws(() => engine.validate({
    id: "bad-action", version: 1, entry: "start",
    nodes: [
      { id: "start", type: "action", action: "runScript", next: "end" },
      { id: "end", type: "end" }
    ]
  }), /Unknown action/);

  assert.throws(() => engine.validate({
    id: "missing", version: 1, entry: "start",
    nodes: [{ id: "start", type: "trigger", trigger: "interact", next: "ghost" }]
  }), /missing node/);

  assert.throws(() => engine.validate({
    id: "cycle", version: 1, entry: "start",
    nodes: [{ id: "start", type: "trigger", trigger: "interact", next: "start" }]
  }), /cycle/);

  assert.throws(() => engine.validate({
    id: "unreachable", version: 1, entry: "start",
    nodes: [
      { id: "start", type: "end" },
      { id: "orphan", type: "end" }
    ]
  }), /unreachable/);
});

test("AUBE rejects executable data and enforces graph size limits", () => {
  const engine = createEngine();
  assert.throws(() => engine.validate({
    id: "script", version: 1, entry: "start",
    nodes: [{ id: "start", type: "action", action: "emit", params: { callback: () => true }, next: "end" }, { id: "end", type: "end" }]
  }), /JSON-compatible data/);

  const limited = new BehaviorEngine({ maxNodes: 1 });
  assert.throws(() => limited.validate({
    id: "too-large", version: 1, entry: "start",
    nodes: [
      { id: "start", type: "trigger", trigger: "interact", next: "end" },
      { id: "end", type: "end" }
    ]
  }), /maxNodes/);
});

test("AUBE exposes an immutable validated graph", () => {
  const engine = createEngine();
  const validated = engine.validate(graph);
  assert.equal(Object.isFrozen(validated.nodes), true);
  assert.equal(Object.isFrozen(validated.nodes.interact), true);
  assert.throws(() => { validated.nodes.extra = { id: "extra", type: "end" }; }, TypeError);
});
