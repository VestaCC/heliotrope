import { PlantKind, VINE_STUB_POINTS } from '../game/constants.js';
import { distanceBetween } from '../game/math.js';
import { sapLeft } from '../game/vine.js';
import { guideLightSeeker, guideShadeSeeker } from './guides.js';
import { CaterpillarHunter, clearTheWay } from './hazards.js';
import { RouteFinder } from './route-finder.js';
import { planStops } from './stop-planner.js';
import { SunPositions } from './sun-positions.js';

const STEPS_BETWEEN_ROUTES = 6;
const STEPS_BETWEEN_CLIMB_GOALS = 30;
const THIRSTY_BELOW_SAP = 26;
const DEW_PREFERENCE = 7;

// Plays the game by itself. The tests use it to prove that every level can be finished.
export class Autopilot {
  constructor(sim, { collectPollen = true } = {}) {
    this.sim = sim;
    this.collectPollen = collectPollen;
    this.routes = new RouteFinder(sim);
    this.positions = new SunPositions(sim);
    this.hunter = new CaterpillarHunter(sim, this.positions);
    this.input = { x: sim.sun.x, y: sim.sun.y, blaze: false, prune: false };
    this.plant = null;
    this.stops = null;
    this.route = null;
    this.routeRevision = -1;
    this.stepsUntilRoute = 0;
    this.stepsUntilClimbGoal = 0;
    this.isStuck = false;
  }

  step() {
    const order = this.#decide() ?? {};
    this.input = {
      x: order.x ?? this.input.x,
      y: order.y ?? this.input.y,
      blaze: order.blaze ?? false,
      prune: order.prune ?? false,
    };
    return this.input;
  }

  #decide() {
    const { sim, positions } = this;
    if (sim.won || sim.lost || this.isStuck) {
      return null;
    }
    const plant = sim.plants.find((candidate) => !candidate.hasBloomed);
    if (plant !== this.plant && plant.length > 0.05) {
      return this.#startOver(plant);
    }
    this.#updateStops(plant);
    if (!this.stops) {
      this.isStuck = true;
      return null;
    }
    this.#updateRoute();
    if (!this.route) {
      return null;
    }
    const { points } = this.route;
    const guide = plant.kind === PlantKind.LIGHT_SEEKER ? guideLightSeeker : guideShadeSeeker;
    return (
      this.hunter.nextOrder(plant) ??
      clearTheWay(sim, positions, plant, points) ??
      guide(sim, positions, plant, points, this.input)
    );
  }

  // Prunes a plant that grew while the sun was busy with another one.
  #startOver(plant) {
    if (this.sim.pruneTarget === plant && this.positions.isLit(this.input)) {
      return { prune: true };
    }
    const { x, y } = plant.points[VINE_STUB_POINTS - 1];
    return { x, y, prune: true };
  }

  #updateStops(plant) {
    if (plant !== this.plant) {
      this.plant = plant;
      this.stops = null;
    }
    if (this.sim.hasFrost) {
      this.#updateClimbGoal();
    } else if (!this.stops) {
      this.stops = planStops(this.sim, this.routes, plant, this.collectPollen);
      this.route = null;
    }
    if (!this.stops) {
      return;
    }
    const [next] = this.stops;
    if (next.isWaypoint && distanceBetween(next, plant) < 0.9) {
      next.isTaken = true;
    }
    while (this.stops.length > 1 && this.stops[0].isTaken) {
      this.stops.shift();
      this.route = null;
    }
  }

  #updateRoute() {
    this.stepsUntilRoute--;
    const { revision } = this.sim.grid;
    if (!this.route || this.routeRevision !== revision || this.stepsUntilRoute <= 0) {
      this.route = this.routes.findRoute(this.plant, this.stops[0]);
      this.routeRevision = revision;
      this.stepsUntilRoute = STEPS_BETWEEN_ROUTES;
    }
  }

  // In the tower the goal is always some way above, or water when sap runs low.
  #updateClimbGoal() {
    const { plant, stops } = this;
    this.stepsUntilClimbGoal--;
    const isStillGood =
      stops &&
      !stops[0].isTaken &&
      this.stepsUntilClimbGoal > 0 &&
      distanceBetween(stops[0], plant) > 0.8;
    if (isStillGood) {
      return;
    }
    const wayUp = this.#findWayUp();
    const isThirsty = sapLeft(plant) < THIRSTY_BELOW_SAP;
    const water = isThirsty ? this.#findWater(wayUp?.cost ?? Infinity) : null;
    const fallback = { x: plant.x, y: plant.y + 3, isTaken: false };
    this.stops = [water ?? wayUp?.goal ?? fallback];
    this.stepsUntilClimbGoal = STEPS_BETWEEN_CLIMB_GOALS;
    this.route = null;
  }

  #findWayUp() {
    const { plant, routes, sim } = this;
    for (let climb = 8; climb >= 4; climb--) {
      const row = Math.floor(plant.y) + climb;
      let best = null;
      for (let column = 1; column < sim.grid.width - 1; column++) {
        const goal = { x: column + 0.5, y: row + 0.5, isTaken: false };
        const route = routes.cellCost(column, row) <= 1.6 ? routes.findRoute(plant, goal) : null;
        if (route && route.cost < (best?.cost ?? Infinity)) {
          best = { goal, cost: route.cost };
        }
      }
      if (best) {
        return best;
      }
    }
    return null;
  }

  #findWater(costToBeat) {
    const { plant, routes, sim } = this;
    let lowest = costToBeat;
    let nearest = null;
    for (const dewdrop of sim.dewdrops) {
      const isInReach =
        dewdrop.y >= plant.y - 3 && dewdrop.y <= plant.y + 9 && dewdrop.y >= sim.frostHeight + 2;
      const route = !dewdrop.isTaken && isInReach ? routes.findRoute(plant, dewdrop) : null;
      if (route && route.cost - DEW_PREFERENCE < lowest) {
        lowest = route.cost - DEW_PREFERENCE;
        nearest = dewdrop;
      }
    }
    return nearest;
  }
}
