import { TIME_STEP } from '../game/constants.js';
import { CHAPTERS, LEVELS } from '../game/levels.js';
import { Simulation } from '../game/simulation.js';
import { createTower } from '../game/tower.js';
import { WorldView } from '../render/world-view.js';

export const LONGEST_FRAME = 0.1;
const SECONDS_OF_BLOOM = 3;
const SECONDS_AFTER_FREEZING = 1.3;
export const POLLEN_SCORE = 5;

// One attempt at a level or at the tower, from its first frame to its last.
export class GameSession {
  static forLevel(renderer, levelIndex) {
    const level = LEVELS[levelIndex];
    return new GameSession(renderer, level, level.chapter, levelIndex);
  }

  static forClimb(renderer) {
    const seed = Math.floor(Math.random() * 2 ** 31);
    const chapter = Math.floor(Math.random() * CHAPTERS.length);
    return new GameSession(renderer, createTower(seed), chapter, null);
  }

  constructor(renderer, level, chapter, levelIndex) {
    this.level = level;
    this.chapter = chapter;
    this.levelIndex = levelIndex;
    this.isClimb = levelIndex === null;
    this.sim = new Simulation(level);
    this.view = new WorldView(renderer, this.sim, { chapter });
    this.secondsSinceEnd = 0;
    this.unusedTime = 0;
    // Set by the app: when the level is won, and once the results are on screen.
    this.isFastest = false;
    this.isFinale = false;
    this.hasShownResults = false;
  }

  get climbHeight() {
    return Math.max(0, Math.floor(this.sim.maxHeight) - 1);
  }

  get climbScore() {
    return this.climbHeight + this.sim.pollenCount * POLLEN_SCORE;
  }

  // The ending gets a moment on screen before the results cover it.
  get isReadyForResults() {
    const { sim, secondsSinceEnd } = this;
    const pause = sim.won ? SECONDS_OF_BLOOM : SECONDS_AFTER_FREEZING;
    return !this.hasShownResults && (sim.won || sim.lost) && secondsSinceEnd > pause;
  }

  // Advances the rules in fixed steps, then the view. Returns the events that happened.
  update(dt, readInput) {
    const { sim } = this;
    const events = [];
    this.unusedTime = Math.min(this.unusedTime + dt, LONGEST_FRAME);
    while (this.unusedTime >= TIME_STEP) {
      this.unusedTime -= TIME_STEP;
      sim.step(readInput());
      events.push(...sim.events);
      sim.events.length = 0;
    }
    this.view.update(dt, events);
    if (sim.won || sim.lost) {
      this.secondsSinceEnd += dt;
    }
    return events;
  }

  render() {
    this.view.render();
  }

  dispose() {
    this.view.dispose();
  }
}
