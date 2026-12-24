import * as THREE from 'three';

export function hexToBytes(hex) {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

// Red, green and blue from 0 to 1.
export function hexToUnits(hex) {
  return hexToBytes(hex).map((value) => value / 255);
}

export function hexToVector(hex) {
  return new THREE.Vector3(...hexToUnits(hex));
}

export function darken(hex, factor) {
  const channels = hexToBytes(hex).map((value) =>
    Math.round(value * factor)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${channels.join('')}`;
}
