const isPlainObject = value =>
  value !== null && typeof value === "object" && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

function cloneData(value, path = "data") {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.map((item, index) => cloneData(item, `${path}[${index}]`));
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cloneData(item, `${path}.${key}`)]));
  }
  throw new TypeError(`${path} must contain only JSON-compatible data`);
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

export class ComponentRegistry {
  #definitions = new Map();

  register(name, { version = 1, validate = () => true } = {}) {
    if (typeof name !== "string" || !/^[A-Z][A-Za-z0-9]*$/.test(name)) {
      throw new TypeError("Component name must be PascalCase");
    }
    if (!Number.isInteger(version) || version < 1) throw new TypeError("Component version must be a positive integer");
    if (typeof validate !== "function") throw new TypeError("Component validator must be a function");
    if (this.#definitions.has(name)) throw new Error(`Component already registered: ${name}`);
    this.#definitions.set(name, Object.freeze({ name, version, validate }));
    return this;
  }

  has(name) {
    return this.#definitions.has(name);
  }

  create(name, data) {
    const definition = this.#definitions.get(name);
    if (!definition) throw new Error(`Unknown component: ${name}`);
    if (!isPlainObject(data)) throw new TypeError(`${name} data must be a plain object`);

    const safeData = cloneData(data);
    const result = definition.validate(safeData);
    if (result !== true) {
      const reason = typeof result === "string" ? result : "validation failed";
      throw new TypeError(`${name}: ${reason}`);
    }

    return Object.freeze({
      type: definition.name,
      version: definition.version,
      data: deepFreeze(safeData)
    });
  }

  list() {
    return [...this.#definitions.values()].map(({ name, version }) => ({ name, version }));
  }
}
