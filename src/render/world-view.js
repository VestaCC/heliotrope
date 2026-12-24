import * as THREE from 'three';
import { SCORCH_RADIUS, SUN_RANGE } from '../game/constants.js';
import { clamp } from '../game/math.js';
import { createPixelTexture } from './art/canvas.js';
import { hexToVector } from './art/color.js';
import { paintMorningSky, paintNightSky } from './art/sky-painting.js';
import { getSpecies } from './art/species.js';
import { Sprite } from './art/sprite-names.js';
import { THEMES } from './art/themes.js';
import { createTileAtlas } from './art/tile-atlas.js';
import { shaders } from './shaders/index.js';
import { SunAvatar } from './sun-avatar.js';
import { AmbientEffects } from './world/ambient-effects.js';
import { BlightView } from './world/blight-view.js';
import { BrambleView } from './world/bramble-view.js';
import { BudView } from './world/bud-view.js';
import { ButterflyView } from './world/butterfly-view.js';
import { CameraRig } from './world/camera-rig.js';
import { CaterpillarView } from './world/caterpillar-view.js';
import { CollectibleView } from './world/collectible-view.js';
import { playEventEffect } from './world/event-effects.js';
import { EyeView } from './world/eye-view.js';
import { GateView } from './world/gate-view.js';
import { GlowcapView } from './world/glowcap-view.js';
import { createLedgePlants } from './world/ledge-plants.js';
import { createLevelGeometry, createOuterRock } from './world/level-geometry.js';
import { LifeMap } from './world/life-map.js';
import { LightMap } from './world/light-map.js';
import { createMapTexture } from './world/map-texture.js';
import { Materials } from './world/materials.js';
import { Particles } from './world/particles.js';
import { addPot } from './world/pot.js';
import { VineView } from './world/vine-view.js';

const AMBIENT_STRENGTH = 2.35;
const SUN_DEPTH = 0.95;
const SKY_DEPTH = -9;
const FROST_SIZE = 40;
// Far below anything the camera can see.
const NO_FROST = -1000;
const DAWN_DELAY_SECONDS = 0.5;
const DAWN_SECONDS = 2.2;
const LEVEL_VINE_CAPACITY = 1000;
const TOWER_VINE_CAPACITY = 1500;

const themeTextures = new Map();

// Themes are painted once and kept, because painting them is slow.
function getThemeTextures(theme) {
  if (!themeTextures.has(theme)) {
    themeTextures.set(theme, {
      tileAtlas: createTileAtlas(theme),
      nightSky: createPixelTexture(paintNightSky(theme)),
      morningSky: createPixelTexture(paintMorningSky(theme)),
    });
  }
  return themeTextures.get(theme);
}

// Shows one running simulation.
export class WorldView {
  constructor(renderer, sim, { chapter }) {
    this.renderer = renderer;
    this.sim = sim;
    this.chapter = chapter;
    this.theme = THEMES[chapter];
    this.time = 0;
    this.secondsSinceWin = 0;
    this.sunBrightness = 1;

    this.scene = new THREE.Scene();
    this.cameraRig = new CameraRig(renderer, sim);
    this.lightMap = new LightMap(renderer, sim);
    this.lifeMap = new LifeMap(sim);
    this.gloomMap = createMapTexture(sim.grid, THREE.LinearFilter);
    this.gloomMap.image.data.set(sim.grid.gloom.map((isGloomy) => isGloomy * 255));
    this.uniforms = this.#createUniforms();
    this.textures = getThemeTextures(this.theme);
    this.materials = new Materials(this.uniforms, this.textures.tileAtlas);

    this.#createScenery();
    this.#createOverlays();
    this.particles = new Particles(this.scene);
    this.#createThings();
    this.#createPlayer();
    this.butterflies = [];
    this.ambientEffects = new AmbientEffects(
      sim,
      this.particles,
      this.cameraRig,
      this.#speciesOf(sim.plants[0]).stem,
    );
    this.resize();
  }

  resize() {
    const { cameraRig } = this;
    cameraRig.resize();
    this.sky.scale.setScalar(Math.max(1, cameraRig.viewWidth / 34, cameraRig.viewHeight / 17));
  }

  update(dt, events) {
    const { sim } = this;
    this.time += dt;
    events.forEach((event) => this.#showEvent(event));
    this.lightMap.updateSolidCells();
    if (sim.won) {
      this.secondsSinceWin += dt;
    }
    this.sunBrightness += (Number(sim.sun.isLit) - this.sunBrightness) * Math.min(1, dt * 14);
    this.#updateUniforms();
    this.lifeMap.update(dt, this.secondsSinceWin);
    this.cameraRig.update(dt);
    this.#updateThings(dt);
    this.#updatePlayer();
    this.ambientEffects.update(dt, this.dawn);
    this.particles.update(dt, this.renderer.height / this.cameraRig.viewHeight);
    this.#moveWithCamera();
  }

  render() {
    this.lightMap.render(this.sunBrightness);
    this.renderer.render(this.scene, this.cameraRig.camera);
  }

  dispose() {
    this.scene.traverse((object) => {
      object.geometry?.dispose();
      if (object.isInstancedMesh) {
        object.dispose();
      }
      if (object.material) {
        object.material.dispose();
      }
    });
    this.materials.dispose();
    this.lightMap.dispose();
    this.lifeMap.dispose();
    this.gloomMap.dispose();
  }

  // Morning arrives, from 0 to 1, once the level is won.
  get dawn() {
    return clamp((this.secondsSinceWin - DAWN_DELAY_SECONDS) / DAWN_SECONDS, 0, 1);
  }

  #speciesOf(plant) {
    return getSpecies(this.chapter, plant.kind);
  }

  #createUniforms() {
    const { sim, theme, lightMap, lifeMap, gloomMap } = this;
    const { width, height } = sim.grid;
    const ambient = hexToVector(theme.ambient).multiplyScalar(AMBIENT_STRENGTH);
    return {
      uLightMap: { value: lightMap.texture },
      uLifeMap: { value: lifeMap.texture },
      uGloomMap: { value: gloomMap },
      uLitArea: { value: lightMap.litArea },
      uMapSize: { value: new THREE.Vector2(width, height) },
      uSunPosition: { value: new THREE.Vector3(sim.sun.x, sim.sun.y, SUN_DEPTH) },
      uAmbient: { value: ambient },
      uSunColor: { value: new THREE.Vector3() },
      uGlowcapColor: { value: new THREE.Vector3(0.35, 0.95, 0.9) },
      uMossColor: { value: hexToVector(theme.moss[1]) },
      uSunRange: { value: SUN_RANGE },
      uTime: { value: 0 },
      uDawn: { value: 0 },
      uHeat: { value: 0 },
      uPulse: { value: 0 },
      uFrostHeight: { value: NO_FROST },
    };
  }

  #createScenery() {
    const { grid } = this.sim;
    const { scene, materials, textures } = this;
    const skyMaterial = materials.createSky(textures.nightSky, textures.morningSky);
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(46, 23), skyMaterial);
    const stone = new THREE.Mesh(createLevelGeometry(grid), materials.tiles);
    stone.frustumCulled = false;
    const plain = materials.createPlain(this.theme.rock.dead[3]);
    const outerRock = createOuterRock(grid).map((geometry) => new THREE.Mesh(geometry, plain));
    scene.add(this.sky, stone, ...outerRock, createLedgePlants(grid, materials.ledgePlant));
  }

  #createOverlays() {
    const { grid, hasFrost } = this.sim;
    const beam = this.materials.createOverlay(shaders.beam, THREE.AdditiveBlending);
    this.beam = this.#addOverlay(beam, 0.45, 5);
    this.beam.scale.set(this.lightMap.litArea.z, this.lightMap.litArea.w, 1);
    if (grid.gloom.includes(1)) {
      const gloom = this.#addOverlay(this.materials.createOverlay(shaders.gloom), 0.42, 4);
      gloom.position.set(grid.width / 2, grid.height / 2, 0.42);
      gloom.scale.set(grid.width, grid.height, 1);
    }
    if (hasFrost) {
      this.frost = this.#addOverlay(this.materials.createOverlay(shaders.frost), 0.8, 7);
      this.frost.scale.set(grid.width + 40, FROST_SIZE, 1);
    }
  }

  #addOverlay(material, depth, renderOrder) {
    const overlay = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    overlay.position.z = depth;
    overlay.renderOrder = renderOrder;
    overlay.frustumCulled = false;
    this.scene.add(overlay);
    return overlay;
  }

  #createThings() {
    const { sim, scene, materials } = this;
    const { grid } = sim;
    const capacity = sim.hasFrost ? TOWER_VINE_CAPACITY : LEVEL_VINE_CAPACITY;
    this.vines = sim.plants.map(
      (plant) => new VineView(plant, this.#speciesOf(plant), materials, scene, capacity),
    );
    this.brambles = new BrambleView(sim, materials, scene);
    this.blight = new BlightView(sim, materials, scene);
    this.gates = sim.gates.map((gate) => new GateView(gate, grid, materials, scene));
    this.eyes = sim.eyes.map((eye) => new EyeView(eye, materials, scene));
    this.glowcaps = sim.glowcaps.map((glowcap) => new GlowcapView(glowcap, grid, materials, scene));
    const dewdrop = { sprite: Sprite.DEWDROP, size: 0.8, isSpinning: false };
    const pollen = { sprite: Sprite.POLLEN, size: 0.95, isSpinning: true };
    this.collectibles = [
      ...sim.dewdrops.map((item) => ({ item, look: dewdrop })),
      ...sim.pollen.map((item) => ({ item, look: pollen })),
    ].map(({ item, look }, i) => new CollectibleView(item, look, materials, scene, i));
    this.buds = sim.buds.map((bud) => new BudView(bud, this.#speciesOf(bud), materials, scene));
    sim.plants.forEach((plant) => addPot(plant, this.#speciesOf(plant), materials, scene));
    this.caterpillars = sim.caterpillars.map(
      (caterpillar) => new CaterpillarView(caterpillar, grid, materials, scene),
    );
  }

  #createPlayer() {
    const createRing = (options, renderOrder) => {
      const ring = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        this.materials.createRing(options),
      );
      ring.renderOrder = renderOrder;
      ring.visible = false;
      this.scene.add(ring);
      return ring;
    };
    this.pruneRing = createRing({ innerRadius: 0.86, dashes: 10, dashGap: 0 }, 6);
    this.pruneRing.scale.setScalar(1.15);
    this.pruneRing.material.uniforms.uColor.value.set(1, 0.95, 0.8, 0.55);
    this.avatar = new SunAvatar(this.scene);
    this.scorchRing = createRing(
      { innerRadius: 0.9, dashes: 12, dashGap: -0.2, isAlwaysOnTop: true },
      9,
    );
    this.scorchRing.scale.setScalar(SCORCH_RADIUS * 2);
  }

  #showEvent(event) {
    playEventEffect(event, this.chapter, this.particles, this.cameraRig);
    if (event.type === 'becameButterfly') {
      const { sim } = this;
      const getHome = () =>
        sim.plants.find((plant) => !plant.hasBloomed) ?? sim.buds[0] ?? sim.plants[0];
      this.butterflies.push(
        new ButterflyView(event.x, event.y, getHome, this.materials, this.scene),
      );
    }
  }

  #updateUniforms() {
    const { uniforms, sim, time } = this;
    const { sun } = sim;
    uniforms.uTime.value = time;
    uniforms.uPulse.value = time * 0.55;
    uniforms.uDawn.value = this.dawn;
    uniforms.uHeat.value = sun.heat;
    uniforms.uFrostHeight.value = sim.hasFrost ? sim.frostHeight : NO_FROST;
    uniforms.uSunPosition.value.set(sun.x, sun.y, SUN_DEPTH);
    uniforms.uSunColor.value.set(
      1 + sun.heat * 0.45,
      0.86 - sun.heat * 0.12,
      0.6 - sun.heat * 0.24,
    );
  }

  #updateThings(dt) {
    const { sim, time, particles, cameraRig } = this;
    const bottomOfView = sim.hasFrost ? cameraRig.y - cameraRig.viewHeight / 2 : null;
    this.vines.forEach((view) => view.update(dt, time, sim.sun, bottomOfView));
    this.caterpillars.forEach((view) => view.update(dt, time));
    this.butterflies.forEach((view) => view.update(dt));
    this.brambles.update(dt, time, particles);
    this.blight.update(dt, time);
    this.gates.forEach((view) => view.update(dt, time));
    this.eyes.forEach((view) => view.update(dt, sim.sun));
    this.glowcaps.forEach((view) => view.update(dt, time, particles));
    this.collectibles.forEach((view) => view.update(dt, time));
    this.buds.forEach((view) => view.update(dt, time));
  }

  #updatePlayer() {
    const { sim, time, pruneRing, scorchRing } = this;
    const { sun, pruneTarget } = sim;
    this.avatar.update(sun.x, sun.y, time, this.sunBrightness, sun.heat);

    scorchRing.visible = sun.heat > 0.02;
    scorchRing.position.set(sun.x, sun.y, 0);
    scorchRing.material.uniforms.uColor.value.set(1, 0.45, 0.2, sun.heat * 0.6);
    scorchRing.material.uniforms.uRotation.value = time * 4;

    // With two plants to choose from, mark the one that pruning would act on.
    const growing = sim.plants.filter((plant) => !plant.hasBloomed);
    pruneRing.visible = growing.length > 1 && pruneTarget !== null;
    if (pruneRing.visible) {
      pruneRing.position.set(pruneTarget.x, pruneTarget.y, 0.42);
      pruneRing.rotation.z = time;
    }
  }

  #moveWithCamera() {
    const { sim, cameraRig, lightMap, beam } = this;
    if (sim.hasFrost) {
      lightMap.centerOn(cameraRig.y);
      this.frost.position.set(sim.grid.width / 2, sim.frostHeight + 2 - FROST_SIZE / 2, 0.8);
    }
    const { x, y, z: width, w: height } = lightMap.litArea;
    beam.position.set(x + width / 2, y + height / 2, 0.45);
    this.sky.position.set(cameraRig.x, cameraRig.y + 0.5, SKY_DEPTH);
  }
}
