import { BehaviorValidator, cloneJson, deepFreeze, isPlainObject } from "./behavior-validator.js";

export class BehaviorEngine {
  #conditions = new Map();
  #actions = new Map();
  #validator;
  #maxSteps;

  constructor({ maxNodes = 128, maxSteps = 128 } = {}) {
    if (!Number.isInteger(maxSteps) || maxSteps < 1) throw new RangeError("maxSteps must be a positive integer");
    this.#validator = new BehaviorValidator({ maxNodes });
    this.#maxSteps = maxSteps;
  }

  registerCondition(name, handler) {
    if (typeof name !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(name)) throw new TypeError("Invalid condition name");
    if (typeof handler !== "function") throw new TypeError("Condition handler must be a trusted function");
    if (this.#conditions.has(name)) throw new Error(`Condition already registered: ${name}`);
    this.#conditions.set(name, handler);
    return this;
  }

  registerAction(name, handler) {
    if (typeof name !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(name)) throw new TypeError("Invalid action name");
    if (typeof handler !== "function") throw new TypeError("Action handler must be a trusted function");
    if (this.#actions.has(name)) throw new Error(`Action already registered: ${name}`);
    this.#actions.set(name, handler);
    return this;
  }

  validate(graph) {
    return this.#validator.validate(graph, { conditions: this.#conditions, actions: this.#actions });
  }

  execute(graph, context = {}) {
    if (!isPlainObject(context)) throw new TypeError("Behavior context must be a plain object");
    const validated = this.validate(graph);
    const safeContext = deepFreeze(cloneJson(context, "context"));
    const events = [];
    let current = validated.graph.entry;
    let steps = 0;

    while (steps < this.#maxSteps) {
      const node = validated.nodes.get(current);
      steps++;

      if (node.type === "trigger") {
        if (safeContext.trigger !== node.trigger) {
          return { status: "ignored", steps, events };
        }
        current = node.next;
        continue;
      }

      if (node.type === "condition") {
        const handler = this.#conditions.get(node.condition);
        const params = deepFreeze(cloneJson(node.params || {}, `node.${node.id}.params`));
        current = handler(safeContext, params) === true ? node.ifTrue : node.ifFalse;
        continue;
      }

      if (node.type === "action") {
        const handler = this.#actions.get(node.action);
        const params = deepFreeze(cloneJson(node.params || {}, `node.${node.id}.params`));
        const result = handler(safeContext, params);
        if (result !== undefined && result !== null) events.push(cloneJson(result, `action.${node.action}.result`));
        current = node.next;
        continue;
      }

      return { status: "completed", steps, events };
    }

    throw new Error(`Behavior exceeded maxSteps (${this.#maxSteps})`);
  }
}
