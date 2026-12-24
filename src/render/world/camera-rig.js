import * as THREE from 'three';
import { clamp } from '../../game/math.js';

const FIELD_OF_VIEW = 30;
const SMALLEST_TILE = 20;
const TOWER_ROWS_IN_VIEW = 17;
const FOLLOW_TILE = 26;
const FOLLOW_ROWS_IN_VIEW = 12;

// Frames the level. Where the whole level would be too small to see, as on an upright
// phone, it zooms in and follows the plant instead.
export class CameraRig {
  constructor(renderer, sim) {
    this.renderer = renderer;
    this.sim = sim;
    this.camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 200);
    this.x = sim.grid.width / 2;
    this.y = sim.grid.height / 2;
    // CSS pixels covered by the bars above and below the level.
    this.padding = { top: 60, bottom: 60 };
    this.isFollowing = false;
    this.isShakeEnabled = true;
    this.shake = 0;
    this.leanX = null;
    this.leanY = null;
    this.resize();
  }

  resize() {
    const { cssWidth, cssHeight, width, height } = this.renderer;
    this.pixelsPerTile = this.#chooseZoom(cssWidth, cssHeight);
    this.viewWidth = cssWidth / this.pixelsPerTile;
    this.viewHeight = cssHeight / this.pixelsPerTile;
    this.distance = this.viewHeight / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
    this.camera.aspect = width / height;
    this.camera.near = Math.max(0.5, this.distance - 12);
    this.camera.far = this.distance + 40;
    this.camera.updateProjectionMatrix();
    this.shouldJump = true;
  }

  addShake(amount) {
    this.shake = Math.max(this.shake, amount);
  }

  update(dt) {
    const target = this.#findTarget();
    const blend = this.shouldJump ? 1 : 1 - Math.exp(-dt * (this.sim.hasFrost ? 3.2 : 3));
    this.shouldJump = false;
    this.x += (target.x - this.x) * blend;
    this.y += (target.y - this.y) * blend;
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.#leanTowardSun(dt);

    const { position } = this.camera;
    position.set(this.x + this.leanX, this.y + this.leanY + 0.6, this.distance);
    this.camera.lookAt(this.x, this.y, 0);
    const strength = this.isShakeEnabled ? this.shake * this.shake * 0.35 : 0;
    position.x += (Math.random() - 0.5) * strength;
    position.y += (Math.random() - 0.5) * strength;
    this.camera.updateMatrixWorld();
  }

  // Where a point on the screen touches the plane the plants grow in.
  screenToWorld(screenX, screenY) {
    const { cssWidth, cssHeight } = this.renderer;
    const origin = this.camera.position;
    const direction = new THREE.Vector3(
      (screenX / cssWidth) * 2 - 1,
      1 - (screenY / cssHeight) * 2,
      0.5,
    )
      .unproject(this.camera)
      .sub(origin);
    const steps = -origin.z / direction.z;
    return { x: origin.x + direction.x * steps, y: origin.y + direction.y * steps };
  }

  worldToScreen(x, y) {
    const point = new THREE.Vector3(x, y, 0).project(this.camera);
    return {
      x: ((point.x + 1) / 2) * this.renderer.cssWidth,
      y: ((1 - point.y) / 2) * this.renderer.cssHeight,
    };
  }

  // Sets whether to follow the plant, and returns the size of a tile in CSS pixels.
  #chooseZoom(cssWidth, cssHeight) {
    const { width, height } = this.sim.grid;
    this.isFollowing = false;
    if (this.sim.hasFrost) {
      return Math.min(cssWidth / (width + 0.6), Math.max(cssHeight / TOWER_ROWS_IN_VIEW, 18));
    }
    const freeHeight = Math.max(80, cssHeight - this.padding.top - this.padding.bottom);
    const wholeLevel = Math.min(freeHeight / height, cssWidth / width);
    if (wholeLevel >= SMALLEST_TILE) {
      return wholeLevel;
    }
    this.isFollowing = true;
    const closeUp = Math.min(FOLLOW_TILE, freeHeight / Math.min(height, FOLLOW_ROWS_IN_VIEW));
    return Math.max(wholeLevel, closeUp);
  }

  #findTarget() {
    const { grid, hasFrost, lost, plants } = this.sim;
    if (hasFrost) {
      const y = Math.max(this.viewHeight / 2 - 2.2, plants[0].y + this.viewHeight * 0.1);
      return { x: grid.width / 2, y: lost ? this.y : y };
    }
    return this.isFollowing ? this.#findFollowTarget() : this.#findLevelCenter();
  }

  #findLevelCenter() {
    const { width, height } = this.sim.grid;
    const { top, bottom } = this.padding;
    return { x: width / 2, y: height / 2 + (top - bottom) / 2 / this.pixelsPerTile };
  }

  #findFollowTarget() {
    const { grid, plants, pruneTarget, sun, won } = this.sim;
    const center = this.#findLevelCenter();
    const growing = plants.find((plant) => !plant.hasBloomed) ?? plants[0];
    const plant = (plants.length > 1 && pruneTarget) || growing;
    const halfWidth = this.viewWidth / 2;
    const lowest = this.viewHeight / 2 - this.padding.bottom / this.pixelsPerTile;
    const highest = grid.height - this.viewHeight / 2 + this.padding.top / this.pixelsPerTile;
    const wantedX = plant.x * 0.72 + sun.x * 0.28;
    const wantedY = plant.y * 0.72 + sun.y * 0.28;

    let { x, y } = center;
    if (!won && this.viewWidth < grid.width) {
      x = clamp(wantedX, halfWidth - 0.4, grid.width - halfWidth + 0.4);
    }
    if (lowest < highest) {
      y = clamp(wantedY, lowest, highest);
    }
    return { x, y };
  }

  #leanTowardSun(dt) {
    const { grid, hasFrost, sun } = this.sim;
    const strength = this.isFollowing || hasFrost ? 0 : 0.05;
    const wantedX = strength * (sun.x - grid.width / 2);
    const wantedY = strength * (sun.y - grid.height / 2);
    const blend = Math.min(1, dt * 2);
    this.leanX ??= wantedX;
    this.leanY ??= wantedY;
    this.leanX += (wantedX - this.leanX) * blend;
    this.leanY += (wantedY - this.leanY) * blend;
  }
}
