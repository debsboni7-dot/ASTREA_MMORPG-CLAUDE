export class ObjectRegistry {
  #objects = new Map();

  add(gameObject) {
    if (!gameObject || typeof gameObject.id !== "string" || typeof gameObject.serialize !== "function") {
      throw new TypeError("A valid GameObject is required");
    }
    if (this.#objects.has(gameObject.id)) throw new Error(`Duplicate object id: ${gameObject.id}`);
    this.#objects.set(gameObject.id, gameObject);
    return gameObject;
  }

  get(id) {
    return this.#objects.get(id) ?? null;
  }

  remove(id) {
    return this.#objects.delete(id);
  }

  findByComponent(componentName) {
    return [...this.#objects.values()].filter(object => object.hasComponent(componentName));
  }

  values() {
    return [...this.#objects.values()];
  }

  get size() {
    return this.#objects.size;
  }
}
