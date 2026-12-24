import * as THREE from 'three';
import { hexToVector } from '../art/color.js';
import { getSpriteTexture } from '../art/sprite-sheet.js';
import { shaders } from '../shaders/index.js';

// Creates the materials of one level. They all share the level's light and life maps
// through `sharedUniforms`, and remember to be disposed together.
export class Materials {
  constructor(sharedUniforms, tileAtlas) {
    this.sharedUniforms = sharedUniforms;
    this.created = [];
    this.tiles = this.#createWorldMaterial('TILES', { atlas: tileAtlas });
    this.vine = this.#createWorldMaterial('VINE', { minimumLight: 0.34 });
    this.leaf = this.#createWorldMaterial('SPRITE', { minimumLight: 0.3 });
    this.flower = this.#createWorldMaterial('SPRITE', { minimumLight: 0.55, emission: 0.12 });
    this.item = this.#createWorldMaterial('SPRITE', { minimumLight: 0.7, emission: 0.35 });
    this.ledgePlant = this.#createWorldMaterial('SPRITE');
    this.bramble = this.#createWorldMaterial('SPRITE', { minimumLight: 0.24 });
  }

  createPlain(color, emission = 0, minimumLight = 0) {
    return this.#createWorldMaterial('PLAIN', { color, emission, minimumLight });
  }

  createOverlay(shader, blending = THREE.NormalBlending) {
    return this.#track(
      new THREE.ShaderMaterial({
        ...shader,
        uniforms: this.sharedUniforms,
        transparent: true,
        depthWrite: false,
        blending,
      }),
    );
  }

  createRing({ innerRadius, dashes, dashGap, isAlwaysOnTop = false }) {
    return this.#track(
      new THREE.ShaderMaterial({
        ...shaders.ring,
        transparent: true,
        depthWrite: false,
        depthTest: !isAlwaysOnTop,
        uniforms: {
          uColor: { value: new THREE.Vector4(1, 1, 1, 1) },
          uInnerRadius: { value: innerRadius },
          uDashes: { value: dashes },
          uDashGap: { value: dashGap },
          uRotation: { value: 0 },
        },
      }),
    );
  }

  createSky(night, morning) {
    return this.#track(
      new THREE.ShaderMaterial({
        ...shaders.sky,
        uniforms: {
          uNight: { value: night },
          uMorning: { value: morning },
          uDawn: this.sharedUniforms.uDawn,
        },
      }),
    );
  }

  dispose() {
    this.created.forEach((material) => material.dispose());
  }

  #createWorldMaterial(variant, options = {}) {
    const { atlas, color = '#ffffff', emission = 0, minimumLight = 0 } = options;
    return this.#track(
      new THREE.ShaderMaterial({
        ...shaders.world,
        defines: { [variant]: 1 },
        side: variant === 'SPRITE' ? THREE.DoubleSide : THREE.FrontSide,
        uniforms: {
          ...this.sharedUniforms,
          uAtlas: { value: atlas ?? getSpriteTexture() },
          uColor: { value: hexToVector(color) },
          uEmission: { value: emission },
          uMinimumLight: { value: minimumLight },
        },
      }),
    );
  }

  #track(material) {
    this.created.push(material);
    return material;
  }
}
