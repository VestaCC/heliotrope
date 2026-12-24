import * as THREE from 'three';

// A one-tile square that shows one cell of the sprite sheet.
export function createSpriteGeometry(sprite, { isCentered = true } = {}) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  if (!isCentered) {
    geometry.translate(0, 0.5, 0);
  }
  const { count } = geometry.attributes.position;
  const fill = (value) => new THREE.BufferAttribute(new Float32Array(count).fill(value), 1);
  geometry.setAttribute('aCell', fill(sprite));
  geometry.setAttribute('aGrowth', fill(0));
  return geometry;
}

export function createBox([width, height, depth], [x, y, z], material) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  box.position.set(x, y, z);
  return box;
}
