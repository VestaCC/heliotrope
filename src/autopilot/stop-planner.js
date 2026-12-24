import { SAP_PER_DEWDROP } from '../game/constants.js';
import { sapLeft } from '../game/vine.js';

// Real vines cut corners that a cell-by-cell route can't.
const VINE_TO_ROUTE_RATIO = 0.95;

// Decides what a plant should visit on the way to its bud, and in which order.
// Returns null when no order can be done on the sap available.
export function planStops(sim, routes, plant, collectPollen) {
  const solution = sim.level.solution ?? {};
  if (collectPollen && solution.stops) {
    return [...solution.stops.map((stop) => resolveStop(sim, stop)), plant.bud];
  }
  const plantIndex = sim.plants.indexOf(plant);
  const pollen = sim.pollen.filter(
    (grain, i) =>
      collectPollen && !grain.isTaken && (solution.pollenOwners?.[i] ?? 0) === plantIndex,
  );
  const dewdrops = sim.dewdrops.filter((dewdrop) => !dewdrop.isTaken);
  const items = [
    ...pollen.map((item) => ({ item, isRequired: true, sap: 0 })),
    ...dewdrops.map((item) => ({ item, isRequired: false, sap: SAP_PER_DEWDROP })),
  ];
  const order = findShortestOrder(routes, plant, items);
  return order && [...order.map(({ item }) => item), plant.bud];
}

function resolveStop(sim, stop) {
  if (Array.isArray(stop)) {
    const [column, line] = stop;
    return { x: column + 0.5, y: sim.grid.height - line - 0.5, isTaken: false, isWaypoint: true };
  }
  return sim.pollen[stop];
}

function findShortestOrder(routes, plant, items) {
  const places = [plant, ...items.map(({ item }) => item), plant.bud];
  const lengths = places.map((from) =>
    places.map((to) => (from === to ? 0 : (routes.findRoute(from, to)?.length ?? Infinity))),
  );
  const budPlace = places.length - 1;
  let best = null;

  const tryFrom = (place, visited, length, sap) => {
    if (best && length >= best.length) {
      return;
    }
    if (items.every((entry) => !entry.isRequired || visited.includes(entry))) {
      const total = length + lengths[place][budPlace];
      if (total * VINE_TO_ROUTE_RATIO <= sap && (!best || total < best.length)) {
        best = { length: total, order: visited };
      }
    }
    items.forEach((entry, i) => {
      const total = length + lengths[place][i + 1];
      if (!visited.includes(entry) && total * VINE_TO_ROUTE_RATIO <= sap) {
        tryFrom(i + 1, [...visited, entry], total, sap + entry.sap);
      }
    });
  };

  tryFrom(0, [], 0, sapLeft(plant));
  return best?.order ?? null;
}
