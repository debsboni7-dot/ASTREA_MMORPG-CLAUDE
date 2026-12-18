import { cloneJson, deepFreeze, isPlainObject } from "../core/behavior/behavior-validator.js";

function positiveInteger(value, name) {
  if (!Number.isInteger(value) || value < 1) throw new RangeError(`${name} must be a positive integer`);
  return value;
}

export class CreationEngine {
  #auc;
  #recipes = new Map();
  #validPlans = new WeakSet();
  #usedPlans = new WeakSet();

  constructor({ auc } = {}) {
    if (!auc || typeof auc.createObject !== "function") throw new TypeError("AUC instance is required");
    this.#auc = auc;
  }

  registerRecipe(recipe) {
    if (!isPlainObject(recipe)) throw new TypeError("Recipe must be a plain object");
    const safe = cloneJson(recipe, "recipe");
    if (typeof safe.id !== "string" || safe.id.trim() === "") throw new TypeError("Recipe id is required");
    if (!Number.isInteger(safe.version) || safe.version < 1) throw new RangeError("Recipe version must be positive");
    if (!Array.isArray(safe.ingredients) || safe.ingredients.length === 0) throw new TypeError("Recipe ingredients are required");
    if (!isPlainObject(safe.output) || typeof safe.output.type !== "string" || !isPlainObject(safe.output.components)) {
      throw new TypeError("Recipe output requires type and components");
    }

    const seen = new Set();
    safe.ingredients.forEach((ingredient, index) => {
      if (!isPlainObject(ingredient) || typeof ingredient.itemId !== "string" || ingredient.itemId.trim() === "") {
        throw new TypeError(`Ingredient ${index} requires itemId`);
      }
      positiveInteger(ingredient.amount, `Ingredient ${ingredient.itemId} amount`);
      if (seen.has(ingredient.itemId)) throw new Error(`Duplicate ingredient: ${ingredient.itemId}`);
      seen.add(ingredient.itemId);
    });

    if (this.#recipes.has(safe.id)) throw new Error(`Recipe already registered: ${safe.id}`);
    this.#recipes.set(safe.id, deepFreeze(safe));
    return this;
  }

  plan(recipeId, inventory) {
    const recipe = this.#recipes.get(recipeId);
    if (!recipe) throw new Error(`Unknown recipe: ${recipeId}`);
    if (!isPlainObject(inventory) || !isPlainObject(inventory.items)) {
      throw new TypeError("Inventory must contain an items object");
    }

    const consumed = recipe.ingredients.map(({ itemId, amount }) => {
      const available = inventory.items[itemId] ?? 0;
      if (!Number.isInteger(available) || available < 0) {
        throw new TypeError(`Inventory quantity for ${itemId} must be a non-negative integer`);
      }
      if (available < amount) throw new Error(`Insufficient ingredient: ${itemId}`);
      return { itemId, amount };
    });

    const plan = deepFreeze({
      recipeId: recipe.id,
      recipeVersion: recipe.version,
      consumed,
      output: cloneJson(recipe.output, "recipe.output")
    });
    this.#validPlans.add(plan);
    return plan;
  }

  materialize(plan, objectId) {
    if (!isPlainObject(plan)) throw new TypeError("Craft plan must be a plain object");
    if (!this.#validPlans.has(plan)) throw new Error("Craft plan was not issued by this engine");
    if (this.#usedPlans.has(plan)) throw new Error("Craft plan has already been materialized");
    const recipe = this.#recipes.get(plan.recipeId);
    if (!recipe || recipe.version !== plan.recipeVersion) throw new Error("Craft plan is stale or unknown");
    if (!Array.isArray(plan.consumed)) throw new TypeError("Craft plan ingredients are invalid");
    const canonicalConsumed = recipe.ingredients.map(({ itemId, amount }) => ({ itemId, amount }));
    if (JSON.stringify(canonicalConsumed) !== JSON.stringify(plan.consumed)) throw new Error("Craft plan ingredients do not match the registered recipe");
    const expected = this.plan(recipe.id, {
      items: Object.fromEntries(canonicalConsumed.map(item => [item.itemId, item.amount]))
    });
    if (JSON.stringify(expected.output) !== JSON.stringify(plan.output)) throw new Error("Craft plan output does not match the registered recipe");
    const object = this.#auc.createObject({
      id: objectId,
      type: recipe.output.type,
      components: recipe.output.components
    });
    this.#usedPlans.add(plan);
    return object;
  }

  listRecipes() {
    return [...this.#recipes.values()].map(recipe => ({ id: recipe.id, version: recipe.version }));
  }
}
