// One direction of a blur. With a threshold it also keeps only the bright parts.
uniform sampler2D uSource;
uniform vec2 uStep;
uniform float uThreshold;
varying vec2 vUv;

vec3 brightSample(float offset) {
  vec3 color = texture2D(uSource, vUv + offset * uStep).rgb;
  if (uThreshold <= 0.0) {
    return color;
  }
  float brightness = max(color.r, max(color.g, color.b));
  return color * smoothstep(uThreshold, uThreshold + 0.35, brightness);
}

void main() {
  vec3 color = brightSample(0.0) * 0.28;
  color += (brightSample(1.4) + brightSample(-1.4)) * 0.23;
  color += (brightSample(3.2) + brightSample(-3.2)) * 0.13;
  gl_FragColor = vec4(color, 1.0);
}
