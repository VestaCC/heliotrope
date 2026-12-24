import { MINIMUM_LIGHT, PlantKind } from '../../game/constants.js';
import { hexToUnits } from '../art/color.js';
import { pickRandom } from './particles.js';

const SECONDS_BETWEEN_MOTES = 0.07;
const SECONDS_BETWEEN_SNORES = 1.1;
const PETAL_PINK = [1.2, 0.75, 0.9];
const PETAL_GOLD = [1.2, 1.1, 0.7];
// The letter z, as columns and rows of dots.
const SNORE_DOTS = [
  [0, 0],
  [1, 0],
  [2, 0],
  [1, 1],
  [0, 2],
  [1, 2],
  [2, 2],
];

// The particles that are always around: light flowing into plants, dust, snores and petals.
export class AmbientEffects {
  constructor(sim, particles, cameraRig, stemColors) {
    this.sim = sim;
    this.particles = particles;
    this.cameraRig = cameraRig;
    this.leafColor = hexToUnits(stemColors[2]);
    this.secondsUntilMotes = 0;
    this.secondsUntilSnore = 0;
  }

  update(dt, dawn) {
    const { sim } = this;
    if (sim.sun.heat > 0.3 && Math.random() < dt * 50) {
      this.#addSpark();
    }
    this.secondsUntilMotes -= dt;
    if (this.secondsUntilMotes <= 0) {
      this.secondsUntilMotes = SECONDS_BETWEEN_MOTES;
      const isFed = (plant) => !plant.hasBloomed && plant.light > MINIMUM_LIGHT && !sim.won;
      sim.plants.filter(isFed).forEach((plant) => this.#addLightMote(plant));
      if (Math.random() < 0.5) {
        this.#addDust(dawn);
      }
    }
    this.secondsUntilSnore -= dt;
    if (this.secondsUntilSnore <= 0) {
      this.secondsUntilSnore = SECONDS_BETWEEN_SNORES;
      const isAsleep = (plant) =>
        !plant.hasBloomed && plant.light <= MINIMUM_LIGHT && !plant.stunSeconds;
      sim.plants.filter(isAsleep).forEach((plant) => this.#addSnore(plant));
    }
    if (dawn > 0.2 && Math.random() < dt * 26) {
      this.#addPetal();
    }
  }

  #addSpark() {
    const { sun } = this.sim;
    const angle = Math.random() * Math.PI * 2;
    this.particles.add({
      x: sun.x + Math.cos(angle) * 0.4,
      y: sun.y + Math.sin(angle) * 0.4,
      z: 1,
      velocityX: Math.cos(angle) * 2.5,
      velocityY: Math.sin(angle) * 2.5 + 0.8,
      color: [2, 1, 0.3],
      life: 0.45,
      drag: 3,
    });
  }

  // Motes run from the light into a light seeker, and stream away behind a shade seeker.
  #addLightMote(plant) {
    const source = this.#findLightSource(plant);
    const angle = Math.random() * Math.PI * 2;
    if (plant.kind === PlantKind.SHADE_SEEKER) {
      this.particles.add({
        x: plant.x + Math.cos(angle) * 0.2,
        y: plant.y + Math.sin(angle) * 0.2,
        z: 0.3,
        velocityX: (plant.x - source.x) * 0.5,
        velocityY: (plant.y - source.y) * 0.5,
        color: [0.8, 0.7, 1.2],
        life: 0.5,
        size: 0.06,
      });
      return;
    }
    const isFromGlowcap = this.sim.glowcaps.includes(source);
    this.particles.add({
      x: source.x + Math.cos(angle) * 0.35,
      y: source.y + Math.sin(angle) * 0.35,
      z: 0.5,
      target: plant,
      color: isFromGlowcap ? [0.5, 1.3, 1.1] : [1.5, 1.2, 0.6],
      life: 0.62,
      size: 0.07,
      opacity: 0.9,
    });
  }

  #findLightSource({ lightSource, bud }) {
    if (lightSource === 'sun') {
      return this.sim.sun;
    }
    return lightSource === 'bud' ? bud : lightSource;
  }

  #addDust(dawn) {
    const { x: centerX, y: centerY, viewWidth, viewHeight } = this.cameraRig;
    const x = centerX + (Math.random() - 0.5) * viewWidth;
    const y = centerY + (Math.random() - 0.5) * viewHeight;
    if (this.sim.grid.isSolid(Math.floor(x), Math.floor(y))) {
      return;
    }
    this.particles.add({
      x,
      y,
      z: -1 + Math.random() * 1.2,
      velocityX: 0.15,
      velocityY: 0.08 + Math.random() * 0.1,
      color: dawn > 0.3 ? PETAL_GOLD : [0.45, 0.5, 0.6],
      opacity: 0.5,
      life: 3.5,
      size: 0.05,
      drag: 0,
    });
  }

  #addSnore(plant) {
    for (const [column, row] of SNORE_DOTS) {
      this.particles.add({
        x: plant.x + 0.35 + column * 0.075,
        y: plant.y + 0.55 - row * 0.075,
        z: 0.6,
        velocityX: 0.18,
        velocityY: 0.45,
        color: [0.75, 0.82, 0.95],
        life: 1.2,
        size: 0.08,
        drag: 0,
      });
    }
  }

  #addPetal() {
    const { x, y, viewWidth, viewHeight } = this.cameraRig;
    this.particles.add({
      x: x + (Math.random() - 0.5) * viewWidth,
      y: y + viewHeight / 2,
      z: 0.7,
      velocityX: (Math.random() - 0.5) * 0.9,
      velocityY: -1 - Math.random(),
      color: pickRandom([PETAL_PINK, PETAL_PINK, this.leafColor, PETAL_GOLD]),
      life: 6,
      size: 0.13,
      drag: 0,
    });
  }
}
