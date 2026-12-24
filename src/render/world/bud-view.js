import * as THREE from 'three';
import { hexToUnits } from '../art/color.js';
import { createBox, createSpriteGeometry } from '../geometry.js';

const PETALS_PER_LAYER = 7;
const LAYERS = [
  { height: 1.15, twist: 0, closedAngle: 1.12, openAngle: 0.12 },
  { height: 0.85, twist: 0.45, closedAngle: 1, openAngle: 0.5 },
];

export class BudView {
  constructor(bud, species, materials, parent) {
    this.bud = bud;
    this.openness = 0;
    this.group = new THREE.Group();
    this.group.position.set(bud.x, bud.y, 0);
    parent.add(this.group);

    const geometry = createSpriteGeometry(species.petal, { isCentered: false });
    this.petals = LAYERS.flatMap((layer) =>
      Array.from({ length: PETALS_PER_LAYER }, (_, i) =>
        this.#createPetal(layer, i, geometry, materials.item),
      ),
    );
    const heart = materials.createPlain('#ffd257', 0.5, 0.6);
    this.heart = createBox([0.34, 0.34, 0.34], [0, 0, 0], heart);
    this.group.add(this.heart);

    const ringMaterial = materials.createRing({ innerRadius: 0.86, dashes: 10, dashGap: 0 });
    ringMaterial.uniforms.uColor.value.set(...hexToUnits(species.stem[2]), 0.75);
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ringMaterial);
    this.ring.position.z = 0.35;
    this.ring.renderOrder = 6;
    this.group.add(this.ring);
  }

  update(dt, time) {
    this.openness += (Number(this.bud.isOpen) - this.openness) * Math.min(1, dt * 3.2);
    const { openness } = this;
    const breath = Math.sin(time * 2.4) * 0.05 * (1 - openness);
    for (const { hinge, layer } of this.petals) {
      hinge.rotation.x = (1 - openness) * layer.closedAngle + openness * layer.openAngle + breath;
    }
    this.group.scale.setScalar((0.8 + openness * 0.55) * (1 + breath * 0.6));
    this.group.rotation.z = Math.sin(time * 0.8) * 0.08 + openness * 0.4;
    this.heart.scale.setScalar(0.7 + openness * 0.9);
    this.ring.visible = !this.bud.isOpen;
    this.ring.scale.setScalar(2 + Math.sin(time * 2.4) * 0.12);
    this.ring.rotation.z = -time * 0.4;
  }

  #createPetal(layer, index, geometry, material) {
    const arm = new THREE.Group();
    const hinge = new THREE.Group();
    const petal = new THREE.Mesh(geometry, material);
    arm.rotation.z = (index * Math.PI * 2) / PETALS_PER_LAYER + layer.twist;
    hinge.position.y = 0.06;
    petal.scale.set(0.62, layer.height, 1);
    this.group.add(arm.add(hinge.add(petal)));
    return { hinge, layer };
  }
}
