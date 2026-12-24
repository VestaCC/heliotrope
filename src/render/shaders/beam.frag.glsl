// Light hanging in the air around the sun, with a faint rim where it stops reaching plants.
uniform sampler2D uLightMap;
uniform vec4 uLitArea;
uniform vec3 uSunPosition;
uniform vec3 uSunColor;
uniform vec3 uGlowcapColor;
uniform float uSunRange;
uniform float uTime;
uniform float uHeat;
uniform float uDawn;
varying vec3 vPosition;

void main() {
  vec2 position = (vPosition.xy - uLitArea.xy) / uLitArea.zw;
  if (position != clamp(position, 0.0, 1.0)) discard;

  vec4 light = texture2D(uLightMap, position);
  vec2 fromSun = vPosition.xy - uSunPosition.xy;
  float falloff = clamp(1.0 - length(fromSun) / uSunRange, 0.0, 1.0);
  float angle = atan(fromSun.y, fromSun.x);
  float rays = 0.75 + 0.25 * sin(angle * 9.0 + uTime * 0.5) * sin(angle * 14.0 - uTime * 0.31);
  float rim = smoothstep(0.012, 0.0, abs(falloff - 0.02)) * 0.2;
  float haze = (falloff * falloff * 0.3 + pow(falloff, 7.0) * 0.6) * rays + rim;

  vec3 color = uSunColor * light.r * haze * (1.0 + uHeat * 0.8);
  color += uGlowcapColor * light.b * 0.16;
  gl_FragColor = vec4(color * (1.0 - uDawn * 0.8), 1.0);
}
