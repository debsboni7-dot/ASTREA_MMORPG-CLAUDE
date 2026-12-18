export class GameObject {
  #components = new Map();
  #createComponent;

  constructor({ id, type, createComponent }) {
    if (typeof id !== "string" || id.trim() === "") throw new TypeError("GameObject id is required");
    if (typeof type !== "string" || type.trim() === "") throw new TypeError("GameObject type is required");
    if (typeof createComponent !== "function") throw new TypeError("Validated component factory is required");
    Object.defineProperties(this, {
      id: { value: id, enumerable: true },
      type: { value: type, enumerable: true },
      schemaVersion: { value: 1, enumerable: true }
    });
    this.#createComponent = createComponent;
  }

  addComponent(name, data) {
    if (this.#components.has(name)) throw new Error(`Component already exists: ${name}`);
    const component = this.#createComponent(name, data);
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
