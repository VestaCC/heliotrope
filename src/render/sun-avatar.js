import * as THREE from 'three';

const RAYS = 8;

// Colors above 1 glow. Each fades to its `dark` version when the sun goes out.
const FACE = { lit: [1.5, 1.2, 0.72], dark: [0.45, 0.4, 0.42], hotter: [0, -0.2, -0.3] };
const EDGE = { lit: [1.25, 0.78, 0.34], dark: [0.3, 0.26, 0.32], hotter: [0, -0.2, -0.1] };

// The player: a small sun with a face, drawn on top of everything.
export class SunAvatar {
  constructor(parent, size = 1.22) {
    this.size = size;
    this.group = new THREE.Group();
    this.rays = new THREE.Group();
    this.faceMaterial = createGlowMaterial(FACE.lit);
    this.edgeMaterial = createGlowMaterial(EDGE.lit);
    const ink = createGlowMaterial([0.16, 0.08, 0.05]);
    const blush = createGlowMaterial([1.3, 0.5, 0.4]);
    const add = (width, height, x, y, layer, material) => {
      const part = createLayer(width, height, x, y, layer, material);
      this.group.add(part);
      return part;
    };

    this.group.add(this.rays);
    for (let i = 0; i < RAYS; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI * 2) / RAYS;
      arm.add(createLayer(0.1, i % 2 ? 0.16 : 0.24, 0, 0.52, 0, this.edgeMaterial));
      this.rays.add(arm);
    }
    add(0.56, 0.4, 0, 0, 1, this.edgeMaterial);
    add(0.4, 0.56, 0, 0, 1, this.edgeMaterial);
    add(0.48, 0.36, 0, 0.02, 2, this.faceMaterial);
    add(0.36, 0.48, 0, 0.01, 2, this.faceMaterial);
    this.eyes = [-1, 1].map((side) => add(0.07, 0.12, side * 0.1, 0.05, 3, ink));
    [-1, 1].forEach((side) => add(0.07, 0.04, side * 0.17, -0.05, 3, blush));
    this.mouth = add(0.09, 0.035, 0, -0.08, 3, ink);
    parent.add(this.group);
  }

  // `brightness` is 0 when the sun is out, and `heat` is 1 in a full blaze.
  update(x, y, time, brightness, heat) {
    const { group, rays, mouth } = this;
    const pulse = 1 + heat * 0.45 + Math.sin(time * 3) * 0.03;
    group.position.set(x, y, 0);
    group.scale.setScalar(this.size * (0.72 + 0.28 * brightness) * pulse);
    rays.rotation.z = -time * 0.5;
    rays.scale.setScalar(0.3 + 0.7 * brightness + heat * (0.25 + 0.1 * Math.sin(time * 30)));
    setGlow(this.faceMaterial, FACE, brightness, heat);
    setGlow(this.edgeMaterial, EDGE, brightness, heat);

    const isBlazing = heat > 0.4;
    const openness = chooseEyeOpenness(time, brightness, isBlazing);
    this.eyes.forEach((eye) => {
      eye.scale.y = openness;
    });
    mouth.scale.set(isBlazing ? 1.5 : 1, isBlazing ? 2.4 : 1, 1);
  }
}

function createGlowMaterial(color) {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(...color),
    depthTest: false,
    transparent: true,
  });
}

function createLayer(width, height, x, y, layer, material) {
  const part = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.02), material);
  part.position.set(x, y, layer * 0.01);
  part.renderOrder = 10 + layer;
  return part;
}

function setGlow(material, { lit, dark, hotter }, brightness, heat) {
  const channels = lit.map(
    (value, i) => dark[i] + (value - dark[i] + hotter[i] * heat) * brightness,
  );
  material.color.setRGB(...channels);
}

function chooseEyeOpenness(time, brightness, isBlazing) {
  const isBlinking = time % 3.7 < 0.12;
  if (brightness < 0.5 || isBlinking) {
    return 0.2;
  }
  return isBlazing ? 0.55 : 1;
}
