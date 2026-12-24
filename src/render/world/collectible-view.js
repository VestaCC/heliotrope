import * as THREE from 'three';
import { createSpriteGeometry } from '../geometry.js';

// A dewdrop or a grain of pollen.
export class CollectibleView {
  constructor(item, { sprite, size, isSpinning }, materials, parent, index) {
    this.item = item;
    this.size = size;
    this.isSpinning = isSpinning;
    this.phase = index * 1.3;
    this.presence = 1;
    this.mesh = new THREE.Mesh(createSpriteGeometry(sprite), materials.item);
    this.mesh.position.set(item.x, item.y, 0.1);
    parent.add(this.mesh);
  }

  update(dt, time) {
    const { item, mesh, phase } = this;
    this.presence += (Number(!item.isTaken) - this.presence) * Math.min(1, dt * 12);
    const pulse = this.isSpinning ? 1 + 0.08 * Math.sin(time * 5 + phase) : 1;
    mesh.visible = this.presence > 0.03;
    mesh.position.y = item.y + Math.sin(time * 2 + phase) * 0.07;
    mesh.scale.setScalar(this.size * this.presence * pulse);
    if (this.isSpinning) {
      mesh.rotation.z = time * 0.6 + phase;
    }
  }
}
