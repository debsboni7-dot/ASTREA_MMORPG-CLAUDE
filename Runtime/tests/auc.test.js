import test from "node:test";
import assert from "node:assert/strict";
import { ASTREAUniversalCore } from "../src/core/auc.js";

const createCore = () => new ASTREAUniversalCore()
  .registerComponent("Identity", {
    version: 1,
    validate: data => typeof data.label === "string" && data.label.length > 0
  })
  .registerComponent("Physical", {
    version: 1,
    validate: data => Number.isFinite(data.mass) && data.mass > 0
  });

test("AUC registers components and creates a serializable object", () => {
  const auc = createCore();
  const object = auc.createObject({
    id: "obj-001",
    type: "resource",
    components: {
      Identity: { label: "Oak log" },
      Physical: { mass: 2.5 }
    }
  });

  assert.equal(object.id, "obj-001");
  assert.deepEqual(auc.serializeObject("obj-001"), {
    id: "obj-001",
    type: "resource",
    schemaVersion: 1,
    components: [
      { type: "Identity", version: 1, data: { label: "Oak log" } },
      { type: "Physical", version: 1, data: { mass: 2.5 } }
    ]
  });
});

test("AUC rejects invalid component data", () => {
  const auc = createCore();
  assert.throws(() => auc.createObject({
    id: "bad-001",
    type: "resource",
    components: { Physical: { mass: -1 } }
  }), /Physical: validation failed/);
});

test("AUC rejects unknown components and duplicate object IDs", () => {
  const auc = createCore();
  assert.throws(() => auc.createObject({
    id: "obj-001",
    type: "resource",
    components: { Missing: {} }
  }), /Unknown component/);

  auc.createObject({ id: "obj-001", type: "resource" });
  assert.throws(() => auc.createObject({ id: "obj-001", type: "resource" }), /Duplicate object id/);
});

test("AUC returns component queries and immutable data", () => {
  const auc = createCore();
  const object = auc.createObject({
    id: "obj-001",
    type: "resource",
    components: { Identity: { label: "Oak log", metadata: { source: "forest" } } }
  });
  assert.equal(object.hasComponent("Identity"), true);
  assert.deepEqual(auc.objects.findByComponent("Identity").map(item => item.id), ["obj-001"]);
  assert.equal(auc.objects.findByComponent("Physical").length, 0);
  assert.equal(Object.isFrozen(object.getComponent("Identity").data.metadata), true);
});

test("AUC rejects non-JSON data before it can enter persistent state", () => {
  const auc = createCore();
  assert.throws(() => auc.createObject({
    id: "obj-001",
    type: "resource",
    components: { Identity: { label: "Oak", callback: () => true } }
  }), /JSON-compatible data/);
});

test("AUC object identity cannot be changed after registration", () => {
  const auc = createCore();
  const object = auc.createObject({ id: "stable-001", type: "resource" });
  assert.throws(() => { object.id = "forged-002"; }, TypeError);
  assert.throws(() => { object.type = "player"; }, TypeError);
  assert.equal(auc.objects.get("stable-001"), object);
  assert.equal(auc.objects.get("forged-002"), null);
});
