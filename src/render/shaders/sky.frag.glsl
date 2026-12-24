uniform sampler2D uNight;
uniform sampler2D uMorning;
uniform float uDawn;
varying vec2 vUv;

void main() {
  vec3 night = texture2D(uNight, vUv).rgb * 0.85;
  gl_FragColor = vec4(mix(night, texture2D(uMorning, vUv).rgb, uDawn), 1.0);
}
