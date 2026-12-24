import { clamp } from './math.js';
import { createRandom } from './random.js';

const TOWER_WIDTH = 15;
const TOWER_HEIGHT = 420;

const FIRST_LEDGE = 6;
const EASY_FLOORS = 8;
const HARDEST_FLOOR = 26;

// The tower is a tall stack of floors. Each floor is a ledge with at least one gap
// and an open room above it, so there is always a way up.
export function createTower(seed) {
  const builder = new TowerBuilder(seed);
  return {
    name: 'The Climb',
    sap: 26,
    sapPerDew: 8,
    hasFrost: true,
    sunStart: [7, TOWER_HEIGHT - 5],
    map: builder.build(),
  };
}

class TowerBuilder {
  constructor(seed) {
    this.random = createRandom(seed);
    // Built from the ground up, so row 0 is the bottom. Maps are written top down.
    this.rows = Array.from({ length: TOWER_HEIGHT }, () => [
      '#',
      ...'.'.repeat(TOWER_WIDTH - 2),
      '#',
    ]);
    this.gateCount = 0;
    this.previousGap = null;
  }

  build() {
    this.rows[0].fill('#');
    this.rows[1][7] = 'S';
    this.rows[4][this.#integer(4, 10)] = 'o';
    let row = FIRST_LEDGE;
    for (let floor = 0; row < TOWER_HEIGHT - 12; floor++) {
      row += this.#buildFloor(row, floor);
    }
    return this.rows.reverse().map((symbols) => symbols.join(''));
  }

  #integer(min, max) {
    return min + Math.floor(this.random() * (max - min + 1));
  }

  #isOpen(column, row) {
    return this.rows[row]?.[column] === '.';
  }

  #fillGap(row, gap, symbol) {
    this.rows[row].fill(symbol, gap.start, gap.start + gap.width);
  }

  #buildFloor(row, floor) {
    const difficulty = Math.min(1, floor / HARDEST_FLOOR);
    const gaps = this.#chooseGaps(difficulty);
    this.rows[row].fill('#', 1, TOWER_WIDTH - 1);
    for (const gap of gaps) {
      this.#fillGap(row, gap, '.');
    }
    this.#addObstacle(row, floor, gaps, difficulty);
    this.#addCaterpillar(row, floor, difficulty);
    const roomHeight = difficulty > 0.5 ? this.#integer(5, 6) : this.#integer(4, 5);
    this.#addFloatingBlocks(row, roomHeight);
    const dewCount = floor < EASY_FLOORS || this.random() < 0.8 - difficulty * 0.35 ? 2 : 1;
    this.#scatter('o', dewCount, 30, row, roomHeight);
    this.#scatter('*', 1, 20, row, roomHeight);
    return roomHeight + 1;
  }

  #chooseGaps(difficulty) {
    const width = difficulty > 0.6 ? 2 : this.#integer(2, 3);
    const lastStart = TOWER_WIDTH - 1 - width;
    let start = this.#integer(1, lastStart);
    if (this.previousGap !== null && Math.abs(start - this.previousGap) < 3) {
      const isRight = start > TOWER_WIDTH / 2;
      start = isRight ? this.#integer(1, 4) : this.#integer(lastStart - 4, lastStart);
    }
    start = clamp(start, 1, lastStart);
    this.previousGap = start;

    const gaps = [{ start, width }];
    if (this.random() < 0.45 - difficulty * 0.25) {
      const isRight = start > TOWER_WIDTH / 2;
      const second = isRight
        ? this.#integer(1, 3)
        : this.#integer(TOWER_WIDTH - 5, TOWER_WIDTH - 3);
      if (Math.abs(second - start) > width + 1) {
        gaps.push({ start: second, width: 2 });
      }
    }
    return gaps;
  }

  #addObstacle(row, floor, gaps, difficulty) {
    // Each limit includes the ones before it: 26% brambles, 20% gates, 22% blight.
    const roll = this.random();
    if (floor >= 2 && roll < 0.26) {
      gaps.forEach((gap) => this.#fillGap(row, gap, '%'));
    } else if (floor >= 4 && roll < 0.46) {
      this.#addGate(row, gaps);
    } else if (floor >= 3 && roll < 0.68) {
      gaps.forEach((gap) => this.#addBlight(row, gap, difficulty));
    }
  }

  #addGate(row, [gap, ...otherGaps]) {
    const color = this.gateCount % 3;
    this.gateCount++;
    this.#fillGap(row, gap, 'ABC'[color]);
    otherGaps.forEach((other) => this.#fillGap(row, other, '#'));
    const isRight = gap.start > TOWER_WIDTH / 2;
    const offset = isRight ? -this.#integer(2, 4) : gap.width + this.#integer(1, 3);
    const eyeColumn = clamp(gap.start + offset, 2, TOWER_WIDTH - 3);
    this.rows[row - 2][eyeColumn] = '123'[color];
  }

  #addBlight(row, { start, width }, difficulty) {
    const left = start - 1;
    const right = start + width;
    if (left > 0 && this.rows[row][left] === '#') {
      this.rows[row + 1][left] = 'x';
    }
    if (this.random() < difficulty && right < TOWER_WIDTH - 1 && this.rows[row][right] === '#') {
      this.rows[row + 1][right] = 'x';
    }
  }

  #addCaterpillar(row, floor, difficulty) {
    if (floor >= 5 && this.random() < 0.22 + difficulty * 0.4) {
      const column = this.#integer(2, TOWER_WIDTH - 3);
      if (this.rows[row][column] === '#' && this.#isOpen(column, row + 1)) {
        this.rows[row + 1][column] = 'w';
      }
    }
  }

  #addFloatingBlocks(row, roomHeight) {
    if (roomHeight >= 5 && this.random() < 0.7) {
      const width = this.#integer(2, 4);
      const start = this.#integer(2, TOWER_WIDTH - 3 - width);
      for (let column = start; column < start + width; column++) {
        if (this.#isOpen(column, row + 3)) {
          this.rows[row + 3][column] = '#';
        }
      }
    }
  }

  #scatter(symbol, count, maxTries, ledgeRow, roomHeight) {
    let placed = 0;
    for (let i = 0; placed < count && i < maxTries; i++) {
      const column = this.#integer(1, TOWER_WIDTH - 2);
      const row = ledgeRow + this.#integer(1, roomHeight - 1);
      if (this.#isOpen(column, row)) {
        this.rows[row][column] = symbol;
        placed++;
      }
    }
  }
}
