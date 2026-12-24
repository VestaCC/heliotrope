import { TIME_STEP } from './constants.js';
import { updateCaterpillars } from './caterpillars.js';
import { updateFire } from './fire.js';
import { updateFrost } from './frost.js';
import { updateGates } from './gates.js';
import { updateGlowcaps } from './glowcaps.js';
import { parseLevel } from './level-parser.js';
import { updatePlants } from './plants.js';
import { coolSun, createSun, updateSun } from './sun.js';

const FROST_START_HEIGHT = -6;

// All the rules of one level, with no drawing or sound. Whoever runs it reads
// `events` after each step to find out what happened, then empties the list.
export class Simulation {
  constructor(level) {
    this.level = level;
    Object.assign(this, parseLevel(level));

    const cellCount = this.grid.width * this.grid.height;
    this.vineCells = new Int16Array(cellCount);
    this.brambleHeat = new Float32Array(cellCount);
    this.burningCells = new Map();
    for (const plant of this.plants) {
      this.vineCells[this.grid.indexAt(plant.x, plant.y)] += plant.points.length;
    }

    this.sun = this.#placeSun(level.sunStart);
    this.pruneTarget = null;
    this.events = [];
    this.time = 0;
    this.hasStarted = false;
    this.won = false;
    this.lost = false;
    this.butterflyCount = 0;

    this.hasFrost = Boolean(level.hasFrost);
    this.frostHeight = FROST_START_HEIGHT;
    this.frostSeconds = 0;
    this.maxHeight = 0;
    this.reachedSummit = false;

    updateGates(this, 0);
    this.events.length = 0;
  }

  get pollenCount() {
    return this.pollen.filter((grain) => grain.isTaken).length;
  }

  emit(type, position = {}, details = {}) {
    this.events.push({ type, x: position.x, y: position.y, ...details });
  }

  // input: { x, y, blaze, prune }, where x and y are where the player wants the sun.
  step(input, dt = TIME_STEP) {
    if (this.lost) {
      coolSun(this.sun, dt);
      return;
    }
    updateSun(this, input, dt);
    updateGlowcaps(this, dt);
    updateGates(this, dt);
    updateFire(this, dt);
    if (!this.won) {
      this.#updateLivingThings(input, dt);
    }
  }

  #updateLivingThings(input, dt) {
    updatePlants(this, input, dt);
    updateCaterpillars(this, dt);
    if (this.hasFrost) {
      updateFrost(this, dt);
    }
    if (this.hasStarted) {
      this.time += dt;
    }
    if (this.buds.length && this.plants.every((plant) => plant.hasBloomed)) {
      this.won = true;
      this.emit('won');
    }
  }

  #placeSun(start) {
    if (start) {
      const [column, line] = start;
      return createSun(column + 0.5, this.grid.height - 1 - line + 0.5);
    }
    const [plant] = this.plants;
    return createSun(plant.x, plant.y + 2);
  }
}
