uniform float uFrostHeight;
uniform float uTime;
varying vec3 vPosition;

void main() {
  float column = floor(vPosition.x * 8.0);
  float spike = 0.35 * hash(vec2(column, 3.0)) + 0.5 * pow(hash(vec2(floor(column / 3.0), 9.0)), 3.0);
  float depth = uFrostHeight + spike + 0.06 * sin(uTime * 2.0 + column) - vPosition.y;
  if (depth < 0.0) discard;

  bool isRim = depth < 0.14;
  float glitter = 0.9 + 0.2 * step(0.85, hash(floor(vPosition.xy * 8.0)));
  vec3 ice = mix(vec3(0.62, 0.84, 0.98), vec3(0.13, 0.2, 0.42), clamp(depth / 5.0, 0.0, 1.0)) * glitter;
  gl_FragColor = isRim ? vec4(0.95, 1.0, 1.0, 1.0) : vec4(ice, 0.74);
}
