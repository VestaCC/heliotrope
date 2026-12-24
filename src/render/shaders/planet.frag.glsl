uniform vec3 uSunPosition;
uniform sampler2D uAtlas;
uniform float uBrightness;
varying vec3 vPosition;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vUv;
varying float vCell;

void main() {
  vec3 color = vColor;
  #ifdef SPRITE
    vec2 texel = (floor(clamp(vUv, 0.0, 0.999) * 16.0) + 0.5) / 16.0;
    vec2 cell = vec2(mod(vCell, 8.0), floor(vCell / 8.0));
    vec4 sprite = texture2D(uAtlas, vec2((cell.x + texel.x) / 8.0, 1.0 - (cell.y + 1.0 - texel.y) / 8.0));
    if (sprite.a < 0.5) discard;
    color = sprite.rgb;
  #endif
  vec3 normal = normalize(vNormal);
  vec3 toSun = uSunPosition - vPosition;
  float away = length(toSun);
  float sunlight = smoothstep(-0.12, 0.9, dot(normal, toSun / away)) / (1.0 + away * away * 0.018);
  vec3 light = vec3(0.2, 0.25, 0.36) + vec3(1.0, 0.86, 0.6) * sunlight * 1.9;
  vec3 rim = vec3(0.16, 0.26, 0.42) * pow(1.0 - abs(normal.z), 2.0) * 0.4;
  gl_FragColor = vec4((color * light + rim) * uBrightness, 1.0);
}
