export class GameObject {
  #components = new Map();

  constructor({ id, type }) {
    if (typeof id !== "string" || id.trim() === "") throw new TypeError("GameObject id is required");
    if (typeof type !== "string" || type.trim() === "") throw new TypeError("GameObject type is required");
    this.id = id;
    this.type = type;
    this.schemaVersion = 1;
  }

  addComponent(component) {
    if (!component || typeof component.type !== "string" || !Number.isInteger(component.version) || !component.data) {
      throw new TypeError("A validated component is required");
    }
    if (this.#components.has(component.type)) throw new Error(`Component already exists: ${component.type}`);
    this.#components.set(component.type, component);
    return this;
  }

  removeComponent(name) {
    return this.#components.delete(name);
  }

  hasComponent(name) {
    return this.#components.has(name);
  }

  getComponent(name) {
    return this.#components.get(name) ?? null;
  }

  componentNames() {
    return [...this.#components.keys()];
  }

  serialize() {
    return {
      id: this.id,
      type: this.type,
      schemaVersion: this.schemaVersion,
      components: [...this.#components.values()].map(component => ({
        type: component.type,
        version: component.version,
        data: component.data
      }))
    };
  }
}
