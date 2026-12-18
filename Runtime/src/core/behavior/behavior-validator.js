const isPlainObject = value =>
  value !== null && typeof value === "object" && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

function cloneJson(value, path = "value") {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.map((item, index) => cloneJson(item, `${path}[${index}]`));
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cloneJson(item, `${path}.${key}`)]));
  }
  throw new TypeError(`${path} must contain JSON-compatible data`);
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

export class BehaviorValidator {
  constructor({ maxNodes = 128 } = {}) {
    if (!Number.isInteger(maxNodes) || maxNodes < 1) throw new RangeError("maxNodes must be a positive integer");
    this.maxNodes = maxNodes;
  }

  validate(graph, { conditions, actions } = {}) {
    if (!isPlainObject(graph)) throw new TypeError("Behavior graph must be a plain object");
    const safeGraph = cloneJson(graph, "graph");
    if (typeof safeGraph.id !== "string" || safeGraph.id.trim() === "") throw new TypeError("Graph id is required");
    if (safeGraph.version !== 1) throw new RangeError("Only behavior graph version 1 is supported");
    if (!Array.isArray(safeGraph.nodes) || safeGraph.nodes.length < 1) throw new TypeError("Graph nodes are required");
    if (safeGraph.nodes.length > this.maxNodes) throw new RangeError(`Graph exceeds maxNodes (${this.maxNodes})`);

    const nodes = new Map();
    for (const node of safeGraph.nodes) {
      if (!isPlainObject(node)) throw new TypeError("Every graph node must be an object");
      if (typeof node.id !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(node.id)) {
        throw new TypeError("Node id must be a stable identifier");
      }
      if (nodes.has(node.id)) throw new Error(`Duplicate node id: ${node.id}`);
      if (!["trigger", "condition", "action", "end"].includes(node.type)) {
        throw new TypeError(`Unsupported node type: ${node.type}`);
      }
      if (node.type === "trigger" && (typeof node.trigger !== "string" || typeof node.next !== "string")) {
        throw new TypeError(`Trigger node ${node.id} requires trigger and next`);
      }
      if (node.type === "condition") {
        if (typeof node.condition !== "string" || typeof node.ifTrue !== "string" || typeof node.ifFalse !== "string") {
          throw new TypeError(`Condition node ${node.id} requires condition, ifTrue and ifFalse`);
        }
        if (!conditions?.has(node.condition)) throw new Error(`Unknown condition: ${node.condition}`);
      }
      if (node.type === "action") {
        if (typeof node.action !== "string" || typeof node.next !== "string") {
          throw new TypeError(`Action node ${node.id} requires action and next`);
        }
        if (!actions?.has(node.action)) throw new Error(`Unknown action: ${node.action}`);
      }
      if (node.params !== undefined && !isPlainObject(node.params)) {
        throw new TypeError(`Node ${node.id} params must be an object`);
      }
      nodes.set(node.id, node);
    }

    if (typeof safeGraph.entry !== "string" || !nodes.has(safeGraph.entry)) {
      throw new Error("Graph entry must reference an existing node");
    }

    const edges = node => {
      if (node.type === "trigger" || node.type === "action") return [node.next];
      if (node.type === "condition") return [node.ifTrue, node.ifFalse];
      return [];
    };

    for (const node of nodes.values()) {
      for (const target of edges(node)) {
        if (!nodes.has(target)) throw new Error(`Node ${node.id} references missing node: ${target}`);
      }
    }

    const state = new Map();
    const visited = new Set();
    const visit = id => {
      if (state.get(id) === 1) throw new Error(`Behavior graph contains a cycle at node: ${id}`);
      if (state.get(id) === 2) return;
      state.set(id, 1);
      visited.add(id);
      for (const target of edges(nodes.get(id))) visit(target);
      state.set(id, 2);
    };
    visit(safeGraph.entry);
    if (visited.size !== nodes.size) throw new Error("Behavior graph contains unreachable nodes");

    const nodeLookup = Object.fromEntries(nodes.entries());
    return deepFreeze({ graph: safeGraph, nodes: nodeLookup });
  }
}

export { cloneJson, deepFreeze, isPlainObject };
