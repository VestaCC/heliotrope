// A dashed circle.
uniform vec4 uColor;
uniform float uInnerRadius;
uniform float uDashes;
uniform float uDashGap;
uniform float uRotation;
varying vec2 vUv;

void main() {
  vec2 point = vUv - 0.5;
  float radius = length(point) * 2.0;
  float angle = atan(point.y, point.x);
  if (radius > 1.0 || radius < uInnerRadius || sin(angle * uDashes + uRotation) < uDashGap) discard;
  gl_FragColor = uColor;
}
