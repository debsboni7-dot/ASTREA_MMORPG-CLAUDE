import RAPIER, { init as initRapier } from "@dimforge/rapier3d-compat";

let rapierInitialization;

function ensureFiniteVector(value, name) {
  if (!value || ![value.x, value.y, value.z].every(Number.isFinite)) {
    throw new TypeError(`${name} must contain finite x, y and z values`);
  }
  return { x: value.x, y: value.y, z: value.z };
}

function ensurePositive(value, name) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be greater than zero`);
  return value;
}

function ensureCoefficient(value, name) {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError(`${name} must be between 0 and 1`);
  return value;
}

export class AUPWorld {
  #world;
  #bodies = new Map();
  #fixedTimestep;
  #accumulator = 0;
  #disposed = false;

  constructor(world, fixedTimestep) {
    this.#world = world;
    this.#fixedTimestep = fixedTimestep;
  }

  #assertActive() {
    if (this.#disposed) throw new Error("AUP world has been disposed");
  }

  #registerBody(id, body) {
    if (typeof id !== "string" || id.trim() === "") throw new TypeError("Body id is required");
    if (this.#bodies.has(id)) throw new Error(`Duplicate physics body id: ${id}`);
    this.#bodies.set(id, body);
    return id;
  }

  createFixedBox({ id, position, halfExtents, friction = 0.7, restitution = 0 } = {}) {
    this.#assertActive();
    const p = ensureFiniteVector(position, "position");
    const h = ensureFiniteVector(halfExtents, "halfExtents");
    ensurePositive(h.x, "halfExtents.x");
    ensurePositive(h.y, "halfExtents.y");
    ensurePositive(h.z, "halfExtents.z");
    ensureCoefficient(friction, "friction");
    ensureCoefficient(restitution, "restitution");

    if (typeof id !== "string" || id.trim() === "") throw new TypeError("Body id is required");
    if (this.#bodies.has(id)) throw new Error(`Duplicate physics body id: ${id}`);

    const body = this.#world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z)
    );
    this.#world.createCollider(
      RAPIER.ColliderDesc.cuboid(h.x, h.y, h.z).setFriction(friction).setRestitution(restitution),
      body
    );
    return this.#registerBody(id, body);
  }

  createDynamicBox({ id, position, halfExtents, mass = 1, friction = 0.7, restitution = 0 } = {}) {
    this.#assertActive();
    const p = ensureFiniteVector(position, "position");
    const h = ensureFiniteVector(halfExtents, "halfExtents");
    ensurePositive(h.x, "halfExtents.x");
    ensurePositive(h.y, "halfExtents.y");
    ensurePositive(h.z, "halfExtents.z");
    ensurePositive(mass, "mass");
    ensureCoefficient(friction, "friction");
    ensureCoefficient(restitution, "restitution");

    if (typeof id !== "string" || id.trim() === "") throw new TypeError("Body id is required");
    if (this.#bodies.has(id)) throw new Error(`Duplicate physics body id: ${id}`);

    const body = this.#world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z)
    );
    this.#world.createCollider(
      RAPIER.ColliderDesc.cuboid(h.x, h.y, h.z)
        .setMass(mass)
        .setFriction(friction)
        .setRestitution(restitution),
      body
    );
    return this.#registerBody(id, body);
  }

  stepFixed() {
    this.#assertActive();
    this.#world.step();
  }

  advance(deltaSeconds, maxSubsteps = 4) {
    this.#assertActive();
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) throw new RangeError("deltaSeconds must be non-negative");
    if (!Number.isInteger(maxSubsteps) || maxSubsteps < 1) throw new RangeError("maxSubsteps must be a positive integer");

    this.#accumulator += Math.min(deltaSeconds, this.#fixedTimestep * maxSubsteps);
    let steps = 0;
    while (this.#accumulator >= this.#fixedTimestep && steps < maxSubsteps) {
      this.#world.step();
      this.#accumulator -= this.#fixedTimestep;
      steps++;
    }
    if (steps === maxSubsteps && this.#accumulator >= this.#fixedTimestep) {
      this.#accumulator = this.#accumulator % this.#fixedTimestep;
    }
    return steps;
  }

  getBodyState(id) {
    this.#assertActive();
    const body = this.#bodies.get(id);
    if (!body) return null;
    const p = body.translation();
    const q = body.rotation();
    const v = body.linvel();
    return {
      id,
      position: { x: p.x, y: p.y, z: p.z },
      rotation: { x: q.x, y: q.y, z: q.z, w: q.w },
      linearVelocity: { x: v.x, y: v.y, z: v.z },
      sleeping: body.isSleeping()
    };
  }

  removeBody(id) {
    this.#assertActive();
    const body = this.#bodies.get(id);
    if (!body) return false;
    this.#world.removeRigidBody(body);
    this.#bodies.delete(id);
    return true;
  }

  get bodyCount() {
    return this.#bodies.size;
  }

  get fixedTimestep() {
    return this.#fixedTimestep;
  }

  free() {
    if (this.#disposed) return;
    this.#world.free();
    this.#bodies.clear();
    this.#accumulator = 0;
    this.#disposed = true;
  }
}

export async function createAUPWorld({
  gravity = { x: 0, y: -9.81, z: 0 },
  fixedTimestep = 1 / 60,
  solverIterations = 4,
  lengthUnit = 1
} = {}) {
  const g = ensureFiniteVector(gravity, "gravity");
  ensurePositive(fixedTimestep, "fixedTimestep");
  if (!Number.isInteger(solverIterations) || solverIterations < 1) throw new RangeError("solverIterations must be a positive integer");
  ensurePositive(lengthUnit, "lengthUnit");

  rapierInitialization ??= initRapier();
  await rapierInitialization;

  const world = new RAPIER.World(g);
  world.timestep = fixedTimestep;
  world.numSolverIterations = solverIterations;
  world.lengthUnit = lengthUnit;
  return new AUPWorld(world, fixedTimestep);
}
