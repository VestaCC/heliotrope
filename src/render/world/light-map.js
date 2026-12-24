import * as THREE from 'three';
import { GLOWCAP_RANGE, SUN_RANGE } from '../../game/constants.js';
import { OPAQUE_THICKNESS } from '../../game/grid.js';
import { glowcapPower } from '../../game/light.js';
import { shaders } from '../shaders/index.js';
import { createMapTexture } from './map-texture.js';

const TEXELS_PER_TILE = 8;
const MARGIN = 4;
const TOWER_WINDOW_HEIGHT = 40;
const MAX_GLOWCAPS = 8;

// Renders what the sun and glowcaps can see into a texture that every material reads.
export class LightMap {
  constructor(renderer, sim) {
    this.renderer = renderer;
    this.sim = sim;
    const { width, height } = sim.grid;
    // The lit part of the map: left, bottom, width, height.
    this.litArea = new THREE.Vector4(
      -MARGIN,
      -MARGIN,
      width + MARGIN * 2,
      sim.hasFrost ? TOWER_WINDOW_HEIGHT : height + MARGIN * 2,
    );
    this.solidCells = createMapTexture(sim.grid, THREE.NearestFilter);
    this.target = new THREE.WebGLRenderTarget(
      this.litArea.z * TEXELS_PER_TILE,
      this.litArea.w * TEXELS_PER_TILE,
      {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
        type: renderer.textureType,
      },
    );
    this.material = new THREE.ShaderMaterial({
      ...shaders.lightMap,
      defines: { MAX_GLOWCAPS, OPAQUE_THICKNESS },
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uSolidCells: { value: this.solidCells },
        uMapSize: { value: new THREE.Vector2(width, height) },
        uLitArea: { value: this.litArea },
        uSun: { value: new THREE.Vector3() },
        uGlowcaps: { value: Array.from({ length: MAX_GLOWCAPS }, () => new THREE.Vector3()) },
        uSunRange: { value: SUN_RANGE },
        uGlowcapRange: { value: GLOWCAP_RANGE },
      },
    });
    this.revision = -1;
    this.updateSolidCells();
  }

  get texture() {
    return this.target.texture;
  }

  updateSolidCells() {
    const { grid } = this.sim;
    if (this.revision === grid.revision) {
      return;
    }
    const { data } = this.solidCells.image;
    for (let cell = 0; cell < data.length; cell++) {
      data[cell] = grid.isSolid(grid.columnOf(cell), grid.rowOf(cell)) ? 255 : 0;
    }
    this.solidCells.needsUpdate = true;
    this.revision = grid.revision;
  }

  centerOn(y) {
    this.litArea.y = Math.floor(y - TOWER_WINDOW_HEIGHT / 2);
  }

  render(sunStrength) {
    const { uSun, uGlowcaps } = this.material.uniforms;
    const { sun, glowcaps } = this.sim;
    uSun.value.set(sun.x, sun.y, sunStrength);
    const charged = glowcaps.filter((glowcap) => glowcap.charge > 0);
    uGlowcaps.value.forEach((uniform, i) => {
      const glowcap = charged[i];
      if (glowcap) {
        const strength = glowcap.isLit ? 1 : glowcap.charge * 0.6;
        uniform.set(glowcap.x, glowcap.y, glowcapPower(glowcap) * strength);
      } else {
        uniform.set(0, 0, 0);
      }
    });
    this.renderer.fillTarget(this.material, this.target);
  }

  dispose() {
    this.material.dispose();
    this.target.dispose();
    this.solidCells.dispose();
  }
}
