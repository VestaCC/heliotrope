// Steps a simulation and returns the types of all events, in order.
// `input` is one input for the whole time, or a function that makes one for each step.
export function runFor(sim, seconds, input) {
  const eventTypes = [];
  for (let step = 0; step < seconds * 60; step++) {
    sim.step(typeof input === 'function' ? input(step) : input);
    eventTypes.push(...sim.events.map((event) => event.type));
    sim.events.length = 0;
  }
  return eventTypes;
}

// A walled room with symbols placed at given columns and lines.
export function createRoom(width, height, symbols, options = {}) {
  const map = Array.from({ length: height }, (_, line) =>
    Array.from({ length: width }, (_unused, column) => {
      const isEdge = line === 0 || column === 0 || line === height - 1 || column === width - 1;
      return symbols[`${column},${line}`] ?? (isEdge ? '#' : '.');
    }).join(''),
  );
  return { name: 'Test room', chapter: 0, sap: 50, map, ...options };
}

// The same symbol on every inner line of one column.
export function createColumn(column, height, symbol) {
  const symbols = {};
  for (let line = 1; line < height - 1; line++) {
    symbols[`${column},${line}`] = symbol;
  }
  return symbols;
}
