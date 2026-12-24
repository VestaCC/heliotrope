import * as THREE from 'three';
import { Sprite } from '../art/sprite-names.js';
import { createSpriteGeometry } from '../geometry.js';

const WING_SIZE = 0.62;

export class ButterflyView {
  // `getHome` returns the place to flutter around, which may move.
  constructor(x, y, getHome, materials, parent) {
    this.x = x;
    this.y = y;
    this.getHome = getHome;
    this.age = 0;
    this.time = Math.random() * 9;
    this.group = new THREE.Group();
    parent.add(this.group);
    this.wings = [-1, 1].map((side) => {
      const hinge = new THREE.Group();
      const wing = new THREE.Mesh(createSpriteGeometry(Sprite.WING), materials.flower);
      wing.position.set(0.5, 0.05, 0);
      hinge.scale.setScalar(WING_SIZE);
      this.group.add(hinge.add(wing));
      return { side, hinge };
    });
  }

  update(dt) {
    this.time += dt;
    this.age += dt;
    const { time, age } = this;
    const home = this.getHome();
    const goalX = home.x + Math.sin(time * 0.7) * 2.2 + Math.sin(time * 1.9) * 0.6;
    const goalY = home.y + 1 + Math.cos(time * 0.9) * 1.2 + Math.sin(time * 2.7) * 0.4;
    const blend = Math.min(1, dt * Math.min(1.2, age * 0.5));
    const lift = age < 1 ? dt * 1.2 : 0;
    this.x += (goalX - this.x) * blend;
    this.y += (goalY - this.y) * blend + lift;
    this.group.position.set(this.x, this.y, 0.75);
    this.group.rotation.z = Math.sin(time * 1.3) * 0.3;

    const flap = Math.abs(Math.sin(time * 9)) * 1.25;
    for (const { side, hinge } of this.wings) {
      hinge.rotation.y = side > 0 ? -flap : Math.PI + flap;
    }
  }
}
