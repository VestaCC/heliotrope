import * as THREE from 'three';

// A texture with one byte per map cell, readable by the shaders.
export function createMapTexture(grid, filter) {
  const texture = new THREE.DataTexture(
    new Uint8Array(grid.width * grid.height),
    grid.width,
    grid.height,
    THREE.RedFormat,
    THREE.UnsignedByteType,
  );
  texture.minFilter = filter;
  texture.magFilter = filter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}
