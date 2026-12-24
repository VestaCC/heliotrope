import * as THREE from 'three';
import { createMapTexture } from './map-texture.js';

const SECONDS_BETWEEN_GOALS = 0.16;
const POINTS_PER_SAMPLE = 5;
const MAX_TOWER_POINTS = 450;
const VINE_REACH = 2.3;
const WAVE_SPEED = 9;

// How alive every cell looks, from 0 to 1. Cells wake up near vines, and a wave of
// life spreads from the buds when the level is won.
export class LifeMap {
  constructor(sim) {
    this.sim = sim;
    this.texture = createMapTexture(sim.grid, THREE.LinearFilter);
    const cellCount = sim.grid.width * sim.grid.height;
    this.life = new Float32Array(cellCount);
    this.goals = new Float32Array(cellCount);
    this.secondsUntilGoals = 0;
  }

  update(dt, secondsSinceWin) {
    this.secondsUntilGoals -= dt;
    if (this.secondsUntilGoals <= 0) {
      this.secondsUntilGoals = SECONDS_BETWEEN_GOALS;
      if (this.sim.won) {
        this.#spreadFromBuds(secondsSinceWin * WAVE_SPEED);
      } else {
        this.#followVines();
      }
    }
    this.#approachGoals(dt);
  }

  dispose() {
    this.texture.dispose();
  }

  #followVines() {
    this.goals.fill(0);
    for (const { points } of this.sim.plants) {
      const start = this.sim.hasFrost ? Math.max(0, points.length - MAX_TOWER_POINTS) : 0;
      for (let i = start; i < points.length; i += POINTS_PER_SAMPLE) {
        this.#wakeCellsAround(points[i]);
      }
    }
  }

  #wakeCellsAround({ x, y }) {
    const { grid } = this.sim;
    const centerColumn = Math.floor(x);
    const centerRow = Math.floor(y);
    for (let row = centerRow - 2; row <= centerRow + 2; row++) {
      for (let column = centerColumn - 2; column <= centerColumn + 2; column++) {
        if (!grid.isInside(column, row)) {
          continue;
        }
        const cell = grid.indexOf(column, row);
        const goal = 1.15 - Math.hypot(column + 0.5 - x, row + 0.5 - y) / VINE_REACH;
        this.goals[cell] = Math.max(this.goals[cell], Math.min(1, goal));
      }
    }
  }

  #spreadFromBuds(radius) {
    const { grid, buds } = this.sim;
    for (let cell = 0; cell < this.goals.length; cell++) {
      const { x, y } = grid.centerOf(cell);
      if (buds.some((bud) => Math.hypot(x - bud.x, y - bud.y) < radius)) {
        this.goals[cell] = 1;
      }
    }
  }

  #approachGoals(dt) {
    const rise = dt * (this.sim.won ? 3 : 1.3);
    const fall = dt * 0.8;
    const { data } = this.texture.image;
    for (let cell = 0; cell < this.life.length; cell++) {
      const goal = this.goals[cell];
      const life = this.life[cell];
      if (goal === life) {
        continue;
      }
      this.life[cell] = goal > life ? Math.min(goal, life + rise) : Math.max(goal, life - fall);
      data[cell] = this.life[cell] * 255;
      this.texture.needsUpdate = true;
    }
  }
}
