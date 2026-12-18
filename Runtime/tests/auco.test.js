import test from "node:test";
import assert from "node:assert/strict";
import { ASTREAUniversalCore } from "../src/core/auc.js";
import { CreationEngine } from "../src/creation/creation-engine.js";

const createEngines = () => {
  const auc = new ASTREAUniversalCore()
    .registerComponent("Identity", { validate: data => typeof data.label === "string" && data.label.length > 0 })
    .registerComponent("Physical", { validate: data => Number.isFinite(data.mass) && data.mass > 0 });
  const creation = new CreationEngine({ auc }).registerRecipe({
    id: "iron-sword",
    version: 1,
    ingredients: [
      { itemId: "iron-ingot", amount: 3 },
      { itemId: "wood-plank", amount: 1 }
    ],
    output: {
      type: "weapon",
      components: {
        Identity: { label: "Iron sword" },
        Physical: { mass: 4.5 }
      }
    }
  });
  return { auc, creation };
};

test("AUCO plans a craft without mutating the inventory", () => {
  const { creation } = createEngines();
  const inventory = { items: { "iron-ingot": 5, "wood-plank": 2 } };
  const plan = creation.plan("iron-sword", inventory);
  assert.deepEqual(plan.consumed, [
    { itemId: "iron-ingot", amount: 3 },
    { itemId: "wood-plank", amount: 1 }
  ]);
  assert.deepEqual(inventory.items, { "iron-ingot": 5, "wood-plank": 2 });
});

test("AUCO materializes a planned output through AUC", () => {
  const { auc, creation } = createEngines();
  const plan = creation.plan("iron-sword", { items: { "iron-ingot": 3, "wood-plank": 1 } });
  const object = creation.materialize(plan, "crafted-sword-001");
  assert.equal(object.type, "weapon");
  assert.equal(auc.serializeObject("crafted-sword-001").components.length, 2);
});

test("AUCO rejects insufficient materials and invalid quantities", () => {
  const { creation } = createEngines();
  assert.throws(() => creation.plan("iron-sword", { items: { "iron-ingot": 2, "wood-plank": 1 } }), /Insufficient ingredient/);
  assert.throws(() => creation.plan("iron-sword", { items: { "iron-ingot": -1, "wood-plank": 1 } }), /non-negative integer/);
});

test("AUCO rejects duplicate ingredients, executable data and forged plans", () => {
  const { creation } = createEngines();
  assert.throws(() => creation.registerRecipe({
    id: "bad", version: 1,
    ingredients: [{ itemId: "ore", amount: 1 }, { itemId: "ore", amount: 2 }],
    output: { type: "item", components: {} }
  }), /Duplicate ingredient/);

  assert.throws(() => creation.registerRecipe({
    id: "script", version: 1,
    ingredients: [{ itemId: "ore", amount: 1 }],
    output: { type: "item", components: { Identity: { label: "x", callback: () => true } } }
  }), /JSON-compatible data/);

  const plan = creation.plan("iron-sword", { items: { "iron-ingot": 3, "wood-plank": 1 } });
  assert.throws(() => creation.materialize({ ...plan, recipeVersion: 99 }, "stale"), /not issued by this engine/);
});

test("AUCO rejects forged ingredient deltas before materialization", () => {
  const { creation } = createEngines();
  const plan = creation.plan("iron-sword", { items: { "iron-ingot": 3, "wood-plank": 1 } });
  const forged = {
    ...plan,
    consumed: [{ itemId: "wood-plank", amount: 1 }]
  };
  assert.throws(() => creation.materialize(forged, "forged-output"), /not issued by this engine/);
});

test("AUCO craft plans can only be materialized once", () => {
  const { creation } = createEngines();
  const plan = creation.plan("iron-sword", { items: { "iron-ingot": 3, "wood-plank": 1 } });
  creation.materialize(plan, "crafted-sword-001");
  assert.throws(() => creation.materialize(plan, "crafted-sword-002"), /already been materialized/);
});
