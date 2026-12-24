import * as THREE from 'three';
import { shaders } from './shaders/index.js';

const SHORT_SIDE_PIXELS = 300;
const MAX_PIXEL_RATIO = 3;
const COLOR_LEVELS = 22;
const BLOOM_THRESHOLD = 0.75;
const BACKGROUND = 0x05070c;

THREE.ColorManagement.enabled = false;

function createScreenMaterial(shader, uniforms) {
  return new THREE.ShaderMaterial({ ...shader, uniforms, depthTest: false, depthWrite: false });
}

// Draws scenes at a low resolution, then adds glow and the pixel-art finish.
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.webgl = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    this.webgl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.webgl.autoClear = false;
    this.webgl.setPixelRatio(1);

    this.textureType = this.#chooseTextureType();
    this.frame = this.#createTarget(THREE.NearestFilter, true);
    this.bloomA = this.#createTarget(THREE.LinearFilter, false);
    this.bloomB = this.#createTarget(THREE.LinearFilter, false);

    this.screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.screenQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.screenQuad.frustumCulled = false;
    this.screenScene = new THREE.Scene().add(this.screenQuad);

    this.blurMaterial = createScreenMaterial(shaders.blur, {
      uSource: { value: null },
      uStep: { value: new THREE.Vector2() },
      uThreshold: { value: 0 },
    });
    this.finishMaterial = createScreenMaterial(shaders.finish, {
      uSource: { value: this.frame.texture },
      uBloom: { value: this.bloomB.texture },
      uLevels: { value: COLOR_LEVELS },
    });
    this.#recoverFromLostContext();
    this.resize();
  }

  resize() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const pixelRatio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    // Each game pixel covers a whole number of screen pixels, so all of them look alike.
    const pixelSize = Math.max(
      1,
      Math.round((Math.min(width, height) * pixelRatio) / SHORT_SIDE_PIXELS),
    );
    this.width = Math.ceil((width * pixelRatio) / pixelSize);
    this.height = Math.ceil((height * pixelRatio) / pixelSize);
    this.cssWidth = (this.width * pixelSize) / pixelRatio;
    this.cssHeight = (this.height * pixelSize) / pixelRatio;

    this.webgl.setSize(this.width, this.height, false);
    this.canvas.style.width = `${this.cssWidth}px`;
    this.canvas.style.height = `${this.cssHeight}px`;
    this.frame.setSize(this.width, this.height);
    for (const target of [this.bloomA, this.bloomB]) {
      target.setSize(
        Math.max(1, Math.floor(this.width / 2)),
        Math.max(1, Math.floor(this.height / 2)),
      );
    }
  }

  render(scene, camera) {
    this.webgl.setRenderTarget(this.frame);
    this.webgl.setClearColor(BACKGROUND, 1);
    this.webgl.clear();
    this.webgl.render(scene, camera);
    this.#blur(this.frame, this.bloomA, 1 / this.bloomA.width, 0, BLOOM_THRESHOLD);
    this.#blur(this.bloomA, this.bloomB, 0, 1 / this.bloomA.height, 0);
    this.fillTarget(this.finishMaterial, null);
  }

  // Fills a render target, or the canvas itself when the target is null.
  fillTarget(material, target) {
    this.screenQuad.material = material;
    this.webgl.setRenderTarget(target);
    this.webgl.render(this.screenScene, this.screenCamera);
  }

  // The graphics driver can take the page's 3D context away. Starting over is the way back.
  #recoverFromLostContext() {
    this.canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => window.location.reload());
  }

  #blur(source, target, stepX, stepY, threshold) {
    const { uSource, uStep, uThreshold } = this.blurMaterial.uniforms;
    uSource.value = source.texture;
    uStep.value.set(stepX, stepY);
    uThreshold.value = threshold;
    this.fillTarget(this.blurMaterial, target);
  }

  #createTarget(filter, depthBuffer) {
    return new THREE.WebGLRenderTarget(4, 4, {
      minFilter: filter,
      magFilter: filter,
      depthBuffer,
      type: this.textureType,
    });
  }

  #chooseTextureType() {
    const { extensions } = this.webgl;
    const hasFloatTargets =
      extensions.has('EXT_color_buffer_float') || extensions.has('EXT_color_buffer_half_float');
    return hasFloatTargets ? THREE.HalfFloatType : THREE.UnsignedByteType;
  }
}
