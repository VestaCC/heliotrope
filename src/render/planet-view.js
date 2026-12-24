import * as THREE from 'three';
import { getSpriteTexture } from './art/sprite-sheet.js';
import { hash } from './hash.js';
import {
  Ground,
  PLANET_RADIUS,
  PlanetPlants,
  createSurfaceBlocks,
  spherePoint,
} from './planet/planet-surface.js';
import { shaders } from './shaders/index.js';
import { SunAvatar } from './sun-avatar.js';
import { Particles } from './world/particles.js';

const FIELD_OF_VIEW = 30;
const STARS = 500;
const SUN_DEPTH = 7.5;
const SPIN_AXIS = new THREE.Vector3(0.12, 1, 0).normalize();
const SPIN_SPEED = 0.09;
const FRONT = new THREE.Vector3(0.05, 0.22, 1).normalize();

// The little planet behind the menus. Each finished level brings its patch back to life,
// and the pointer moves the sun that lights it.
export class PlanetView {
  constructor(renderer, levels) {
    this.renderer = renderer;
    this.time = 0;
    this.life = levels.map(() => 0);
    this.goals = levels.map(() => 0);
    this.isLifeChanging = true;
    this.patches = levels.map((_, i) => spherePoint(i + 1, levels.length + 2));
    // The level whose patch should face the camera, or null to drift.
    this.focusLevel = null;
    this.brightness = 1;
    // How far the planet sits from the middle of the screen, to make room for menus.
    this.offset = 0.25;
    this.position = null;
    this.sun = { x: 3, y: 3 };
    this.sunGoal = { x: 3, y: 3 };

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 200);
    this.uniforms = {
      uSunPosition: { value: new THREE.Vector3() },
      uAtlas: { value: getSpriteTexture() },
      uBrightness: { value: 1 },
    };
    this.#createPlanet(levels);
    this.scene.add(createStars());
    this.avatar = new SunAvatar(this.scene, 1.5);
    this.particles = new Particles(this.scene, 200);
    this.resize();
  }

  // `progress` holds one number from 0 to 1 for every level.
  setProgress(progress, isInstant = false) {
    this.goals = progress;
    if (isInstant) {
      this.life = [...progress];
    }
    this.isLifeChanging = true;
  }

  resize() {
    const { width, height, cssHeight } = this.renderer;
    const aspect = width / height;
    const slope = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
    this.isWide = aspect > 1.05;
    this.isShort = cssHeight < 640;
    this.distance = (this.isWide ? 7.6 : 7.4 / Math.min(1, aspect * 1.25)) / slope;
    this.viewHeight = 2 * this.distance * slope;
    this.camera.aspect = aspect;
    this.camera.far = this.distance + 100;
    this.camera.position.set(0, 0, this.distance);
    this.camera.updateProjectionMatrix();
    this.position = null;
  }

  point(screenX, screenY) {
    const { cssWidth, cssHeight } = this.renderer;
    this.sunGoal = {
      x: (screenX / cssWidth - 0.5) * this.viewHeight * this.camera.aspect,
      y: (0.5 - screenY / cssHeight) * this.viewHeight,
    };
  }

  update(dt) {
    this.time += dt;
    const { uBrightness, uSunPosition } = this.uniforms;
    uBrightness.value += (this.brightness - uBrightness.value) * Math.min(1, dt * 4);
    this.#turn(dt);
    this.#updateLife(dt);
    this.#updatePosition(dt);

    const blend = Math.min(1, dt * 7);
    this.sun.x += (this.sunGoal.x - this.sun.x) * blend;
    this.sun.y += (this.sunGoal.y - this.sun.y) * blend;
    uSunPosition.value.set(this.sun.x, this.sun.y, SUN_DEPTH);
    this.avatar.update(this.sun.x, this.sun.y, this.time, 1, 0);
    this.#addSparks(dt);
    this.particles.update(dt, this.renderer.height / this.viewHeight);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  #createPlanet(levels) {
    const blocks = createSurfaceBlocks(this.patches);
    const { uniforms } = this;
    this.ground = new Ground(
      blocks,
      levels,
      new THREE.ShaderMaterial({ ...shaders.planet, uniforms }),
    );
    this.plants = new PlanetPlants(
      blocks,
      levels,
      new THREE.ShaderMaterial({
        ...shaders.planet,
        uniforms,
        defines: { SPRITE: 1 },
        side: THREE.DoubleSide,
      }),
    );
    // Hides the far side behind the gaps between blocks.
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(PLANET_RADIUS - 0.1, 24, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.07, 0.11) }),
    );
    this.planet = new THREE.Group().add(this.ground.mesh, core, this.plants.mesh);
    this.scene.add(this.planet);
  }

  #turn(dt) {
    const { quaternion } = this.planet;
    if (this.focusLevel === null) {
      quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(SPIN_AXIS, dt * SPIN_SPEED));
      return;
    }
    const patch = this.patches[this.focusLevel].clone().applyQuaternion(quaternion).normalize();
    const goal = new THREE.Quaternion().setFromUnitVectors(patch, FRONT).multiply(quaternion);
    quaternion.slerp(goal, 1 - Math.exp(-dt * 3));
  }

  #updateLife(dt) {
    if (!this.isLifeChanging) {
      return;
    }
    const blend = Math.min(1, dt * 1.6);
    this.life = this.life.map((life, i) => {
      const change = this.goals[i] - life;
      return Math.abs(change) < 0.004 ? this.goals[i] : life + change * blend;
    });
    this.isLifeChanging = this.life.some((life, i) => life !== this.goals[i]);
    this.ground.showLife(this.life);
    this.plants.showLife(this.life);
  }

  #updatePosition(dt) {
    const viewWidth = this.viewHeight * this.camera.aspect;
    const rise = this.isShort ? 1.08 : 0.68;
    const goal = this.isWide
      ? { x: viewWidth * this.offset, y: 0 }
      : { x: 0, y: this.viewHeight * rise * this.offset };
    this.position ??= goal;
    const blend = Math.min(1, dt * 4);
    this.position = {
      x: this.position.x + (goal.x - this.position.x) * blend,
      y: this.position.y + (goal.y - this.position.y) * blend,
    };
    const bob = Math.sin(this.time * 0.6) * 0.12;
    this.planet.position.set(this.position.x, this.position.y + bob, 0);
  }

  #addSparks(dt) {
    if (Math.random() < dt * 8) {
      const angle = Math.random() * Math.PI * 2;
      this.particles.add({
        x: this.sun.x + Math.cos(angle) * 0.6,
        y: this.sun.y + Math.sin(angle) * 0.6,
        z: 6,
        velocityY: -0.4,
        velocityX: (Math.random() - 0.5) * 0.6,
        color: [1.5, 1.1, 0.5],
        life: 0.9,
        size: 0.12,
      });
    }
  }
}

function createStars() {
  const positions = [];
  for (let i = 0; i < STARS; i++) {
    const star = spherePoint(i, STARS).multiplyScalar(60 + hash(i) * 20);
    if (star.z < 5) {
      positions.push(...star.toArray());
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const color = new THREE.Color(0.55, 0.64, 0.8);
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color, size: 1, sizeAttenuation: false }),
  );
}
