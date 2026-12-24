attribute vec4 aColor;
attribute float aSize;
uniform float uPixelsPerTile;
varying vec4 vColor;

void main() {
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(1.0, floor(aSize * uPixelsPerTile + 0.5));
}
