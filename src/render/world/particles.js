import * as THREE from 'three';
import { shaders } from '../shaders/index.js';

const DEFAULTS = {
  z: 0.4,
  velocityX: 0,
  velocityY: 0,
  velocityZ: 0,
  gravity: 0,
  drag: 1,
  life: 1,
  size: 0.1,
  color: [1, 1, 1],
  opacity: 1,
  target: null,
};

// Small squares that fly, fall and fade.
export class Particles {
  constructor(parent, capacity = 700) {
    this.capacity = capacity;
    this.particles = [];
    this.positions = this.#createAttribute(3);
    this.colors = this.#createAttribute(4);
    this.sizes = this.#createAttribute(1);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', this.positions);
    this.geometry.setAttribute('aColor', this.colors);
    this.geometry.setAttribute('aSize', this.sizes);
    this.material = new THREE.ShaderMaterial({
      ...shaders.particles,
      transparent: true,
      depthWrite: false,
      uniforms: { uPixelsPerTile: { value: 1 } },
    });
    const mesh = new THREE.Points(this.geometry, this.material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    parent.add(mesh);
  }

  add(options) {
    if (this.particles.length >= this.capacity) {
      this.particles.shift();
    }
    this.particles.push({ ...DEFAULTS, age: 0, ...options });
  }

  burst(x, y, { count, colors, speed = 2, life = 0.7, size = 0.1, gravity = 0, drag = 1 }) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.35 + Math.random() * 0.8);
      const color = colors.length > 1 ? pickRandom(colors) : colors[0];
      this.add({
        x,
        y,
        velocityX: Math.cos(angle) * velocity,
        velocityY: Math.sin(angle) * velocity,
        velocityZ: (Math.random() - 0.3) * velocity * 0.4,
        color,
        life: life * (0.6 + Math.random() * 0.7),
        size: size * (0.7 + Math.random() * 0.6),
        gravity,
        drag,
      });
    }
  }

  update(dt, pixelsPerTile) {
    this.material.uniforms.uPixelsPerTile.value = pixelsPerTile;
    for (const particle of this.particles) {
      particle.age += dt;
    }
    this.particles = this.particles.filter((particle) => particle.age < particle.life);
    this.particles.forEach((particle, i) => {
      moveParticle(particle, dt);
      this.#writeParticle(particle, i);
    });
    this.geometry.setDrawRange(0, this.particles.length);
    for (const attribute of [this.positions, this.colors, this.sizes]) {
      attribute.needsUpdate = true;
    }
  }

  #createAttribute(size) {
    const attribute = new THREE.BufferAttribute(new Float32Array(this.capacity * size), size);
    attribute.setUsage(THREE.DynamicDrawUsage);
    return attribute;
  }

  #writeParticle({ x, y, z, age, life, size, color, opacity }, i) {
    const remaining = 1 - age / life;
    this.positions.setXYZ(i, x, y, z);
    this.colors.setXYZW(i, ...color, opacity * Math.min(1, remaining * 2.5));
    this.sizes.setX(i, size * (0.5 + 0.5 * remaining));
  }
}

export function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function moveParticle(particle, dt) {
  const { target, age, life, gravity, drag } = particle;
  if (target) {
    // Speeds up as it closes in.
    const blend = Math.min(1, dt * (2 + (age / life) * 14));
    particle.x += (target.x - particle.x) * blend;
    particle.y += (target.y - particle.y) * blend;
  }
  const slowdown = Math.exp(-drag * dt);
  particle.velocityX *= slowdown;
  particle.velocityY = (particle.velocityY - gravity * dt) * slowdown;
  particle.velocityZ *= slowdown;
  particle.x += particle.velocityX * dt;
  particle.y += particle.velocityY * dt;
  particle.z += particle.velocityZ * dt;
}
