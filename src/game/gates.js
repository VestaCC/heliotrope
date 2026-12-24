import { GATE_LINGER_SECONDS, TIP_RADIUS } from './constants.js';
import { brightestLight } from './light.js';

const EYE_SENSITIVITY = 0.05;

export function updateGates(sim, dt) {
  for (const eye of sim.eyes) {
    updateEye(sim, eye);
  }
  for (const gate of sim.gates) {
    updateGate(sim, gate, dt);
  }
}

function updateEye(sim, eye) {
  const isLit = seesLight(sim, eye);
  if (isLit !== eye.isLit) {
    eye.isLit = isLit;
    sim.emit(isLit ? 'eyeOpened' : 'eyeClosed', eye);
  }
}

// An open night gate would shut on light that only reaches the eye through that same gate,
// block it, and open again for ever. So the eye looks as if its gate were already shut.
function seesLight(sim, eye) {
  const { gate } = eye;
  const isOpenNightGate = gate.isNightGate && gate.isOpen;
  if (isOpenNightGate) {
    gate.isOpen = false;
  }
  const isLit = brightestLight(sim, eye.x, eye.y).brightness > EYE_SENSITIVITY;
  if (isOpenNightGate) {
    gate.isOpen = true;
  }
  return isLit;
}

function updateGate(sim, gate, dt) {
  const isEyeLit = sim.eyes.some((eye) => eye.gate === gate && eye.isLit);
  if (!gate.isNightGate) {
    gate.secondsLeft = isEyeLit ? GATE_LINGER_SECONDS : Math.max(0, gate.secondsLeft - dt);
  }
  const shouldBeOpen = gate.isNightGate ? !isEyeLit : gate.secondsLeft > 0;
  if (shouldBeOpen === gate.isOpen || (!shouldBeOpen && isDoorwayOccupied(sim, gate))) {
    return;
  }
  gate.isOpen = shouldBeOpen;
  sim.grid.revision++;
  sim.emit(shouldBeOpen ? 'gateOpened' : 'gateClosed', sim.grid.centerOf(gate.cells[0]), { gate });
}

function isDoorwayOccupied(sim, gate) {
  const { grid, sun } = sim;
  return (
    gate.cells.includes(grid.indexAt(sun.x, sun.y)) ||
    gate.cells.some((cell) => sim.vineCells[cell] > 0 || isCellTouched(sim, cell))
  );
}

function isCellTouched(sim, cell) {
  const column = sim.grid.columnOf(cell);
  const row = sim.grid.rowOf(cell);
  const hasTip = sim.plants.some(
    (plant) =>
      plant.x > column - TIP_RADIUS &&
      plant.x < column + 1 + TIP_RADIUS &&
      plant.y > row - TIP_RADIUS &&
      plant.y < row + 1 + TIP_RADIUS,
  );
  const hasCaterpillar = sim.caterpillars.some(
    (caterpillar) =>
      caterpillar.isAlive &&
      ((caterpillar.column === column && caterpillar.row === row) ||
        (caterpillar.nextColumn === column && caterpillar.nextRow === row)),
  );
  return hasTip || hasCaterpillar;
}
