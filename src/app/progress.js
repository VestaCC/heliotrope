import { LEVELS, POLLEN_PER_LEVEL } from '../game/levels.js';
import { clamp } from '../game/math.js';

const STORAGE_KEY = 'heliotrope.v1';
const LEVEL_COUNT = LEVELS.length;

// What the player has done, kept in this browser. Without storage the game still
// works, but forgets everything when the page closes.
export class Progress {
  constructor() {
    this.#reset();
    this.settings = { music: true, effects: true, shake: !prefersReducedMotion() };
    this.#load();
  }

  get finishedCount() {
    return this.results.filter(Boolean).length;
  }

  get hasFinishedAll() {
    return this.finishedCount === LEVEL_COUNT;
  }

  get pollenCount() {
    return this.results.reduce((total, result) => total + (result?.pollen ?? 0), 0);
  }

  get totalSeconds() {
    return this.results.reduce((total, result) => total + (result?.seconds ?? 0), 0);
  }

  // The first open level that isn't finished yet, or else the last open one.
  get nextLevel() {
    const next = this.results.findIndex((result, i) => !result && i < this.unlockedCount);
    return next === -1 ? this.unlockedCount - 1 : next;
  }

  isUnlocked(levelIndex) {
    return levelIndex < this.unlockedCount;
  }

  unlockAfter(levelIndex) {
    this.unlockedCount = Math.max(this.unlockedCount, Math.min(LEVEL_COUNT, levelIndex + 2));
    this.save();
  }

  // Keeps the best of old and new. Returns whether this was the fastest finish so far.
  recordLevel(levelIndex, pollen, seconds) {
    const before = this.results[levelIndex];
    const isFastest = !before?.seconds || seconds < before.seconds;
    this.results[levelIndex] = {
      pollen: Math.max(pollen, before?.pollen ?? 0),
      seconds: isFastest ? seconds : before.seconds,
    };
    this.unlockAfter(levelIndex);
    return isFastest;
  }

  // Returns whether the score is a new best.
  recordClimb(score, height) {
    const isBest = score > this.climb.bestScore;
    this.climb = {
      bestScore: Math.max(this.climb.bestScore, score),
      bestHeight: Math.max(this.climb.bestHeight, height),
      runs: this.climb.runs + 1,
    };
    this.save();
    return isBest;
  }

  markEndingSeen() {
    this.hasSeenEnding = true;
    this.save();
  }

  erase() {
    this.#reset();
    this.save();
  }

  // The stored names must stay as they are, or existing saves are lost.
  save() {
    const levels = {};
    this.results.forEach((result, i) => {
      if (result) {
        levels[i] = { pollen: result.pollen, time: result.seconds };
      }
    });
    const { bestScore, bestHeight, runs } = this.climb;
    const { music, effects, shake } = this.settings;
    const stored = {
      levels,
      open: this.unlockedCount,
      climb: { best: bestScore, height: bestHeight, runs },
      set: { music, sfx: effects, shake },
      ended: this.hasSeenEnding,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // Storage is full or blocked.
    }
  }

  #reset() {
    this.results = new Array(LEVEL_COUNT).fill(null);
    this.unlockedCount = 1;
    this.climb = { bestScore: 0, bestHeight: 0, runs: 0 };
    this.hasSeenEnding = false;
  }

  // Checks every value, because a save may be damaged or come from an older version.
  #load() {
    const stored = readStorage();
    if (!stored) {
      return;
    }
    this.results = this.results.map((_, i) => readResult(stored.levels?.[i]));
    this.unlockedCount = clamp(Math.floor(readNumber(stored.open, 1)), 1, LEVEL_COUNT);
    this.climb = {
      bestScore: Math.max(0, readNumber(stored.climb?.best, 0)),
      bestHeight: Math.max(0, readNumber(stored.climb?.height, 0)),
      runs: Math.max(0, readNumber(stored.climb?.runs, 0)),
    };
    this.settings = {
      music: stored.set?.music !== false,
      effects: stored.set?.sfx !== false,
      shake: stored.set?.shake !== false,
    };
    this.hasSeenEnding = Boolean(stored.ended);
  }
}

function prefersReducedMotion() {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function readStorage() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return typeof stored === 'object' ? stored : null;
  } catch {
    return null;
  }
}

function readNumber(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function readResult(stored) {
  if (!stored || typeof stored !== 'object') {
    return null;
  }
  return {
    pollen: clamp(Math.floor(readNumber(stored.pollen, 0)), 0, POLLEN_PER_LEVEL),
    seconds: readNumber(stored.time, 0) > 0 ? stored.time : null,
  };
}
