uniform sampler2D uGloomMap;
uniform sampler2D uLightMap;
uniform vec4 uLitArea;
uniform vec2 uMapSize;
uniform float uTime;
uniform float uDawn;
varying vec3 vPosition;

void main() {
  vec2 pixel = floor(vPosition.xy * 10.0) / 10.0;
  float swirl = noise(pixel * 0.9 + vec2(uTime * 0.14, uTime * 0.05)) * 0.6
    + noise(pixel * 2.1 - vec2(uTime * 0.1, 0.0)) * 0.4;
  float gloom = texture2D(uGloomMap, (pixel + (swirl - 0.5) * 0.35) / uMapSize).r;
  if (gloom < 0.4) discard;

  float edge = 1.0 - smoothstep(0.4, 0.75, gloom);
  float isCloud = step(0.52, swirl);
  float glowcapLight = texture2D(uLightMap, (vPosition.xy - uLitArea.xy) / uLitArea.zw).b;
  float opacity = (0.42 + 0.3 * isCloud + edge * 0.2) * (1.0 - uDawn);
  opacity *= 1.0 - clamp(glowcapLight * 0.9, 0.0, 0.7);
  vec3 color = mix(vec3(0.05, 0.03, 0.12), vec3(0.19, 0.11, 0.33), isCloud * 0.6 + edge * 0.6);
  gl_FragColor = vec4(color, opacity);
}
