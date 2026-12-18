import { ComponentRegistry } from "./components/component-registry.js";
import { GameObject } from "./objects/game-object.js";
import { ObjectRegistry } from "./registry/object-registry.js";

export class ASTREAUniversalCore {
  constructor() {
    this.components = new ComponentRegistry();
    this.objects = new ObjectRegistry();
  }

  registerComponent(name, definition) {
    this.components.register(name, definition);
    return this;
  }

  createObject({ id, type, components = {} }) {
    const object = new GameObject({
      id,
      type,
      createComponent: (name, data) => this.components.create(name, data)
    });
    for (const [name, data] of Object.entries(components)) object.addComponent(name, data);
    return this.objects.add(object);
  }

  serializeObject(id) {
    const object = this.objects.get(id);
    if (!object) throw new Error(`Unknown object: ${id}`);
    return object.serialize();
  }
}
