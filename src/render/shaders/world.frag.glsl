uniform sampler2D uLightMap;
uniform sampler2D uLifeMap;
uniform sampler2D uAtlas;
uniform vec4 uLitArea;
uniform vec2 uMapSize;
uniform vec3 uSunPosition;
uniform vec3 uAmbient;
uniform vec3 uSunColor;
uniform vec3 uGlowcapColor;
uniform vec3 uColor;
uniform vec3 uMossColor;
uniform float uSunRange;
uniform float uDawn;
uniform float uEmission;
uniform float uMinimumLight;
uniform float uFrostHeight;
varying vec3 vPosition;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vTint;
varying float vSoftness;
varying float vGlow;

#ifdef TILES
  varying vec4 vOpenEdges;
  varying float vTile;
  varying float vIsBackWall;

  vec4 atlasTexel(float row, vec2 texel) {
    return texture2D(uAtlas, vec2((vTile + texel.x) / 8.0, 1.0 - (row + 1.0 - texel.y) / 8.0));
  }

  float lifeHere() {
    vec2 outside = max(max(-vPosition.xy, vPosition.xy - uMapSize), 0.0);
    float fade = 1.0 - max(outside.x, outside.y) * 0.4 * (1.0 - uDawn * 0.6);
    return texture2D(uLifeMap, clamp(vPosition.xy / uMapSize, 0.0, 1.0)).r * clamp(fade, 0.0, 1.0);
  }

  vec3 chiselEdges(vec3 color, vec2 pixel) {
    if (vOpenEdges.x > 0.5 && pixel.y > 14.5) color *= 1.45;
    if (vOpenEdges.y > 0.5 && pixel.y < 0.5) color *= 0.6;
    if (vOpenEdges.z > 0.5 && pixel.x < 0.5) color *= 1.2;
    if (vOpenEdges.w > 0.5 && pixel.x > 14.5) color *= 0.72;
    return color;
  }

  vec3 tileColor(vec3 normal) {
    float life = lifeHere();
    bool isRock = vIsBackWall < 0.5;
    vec2 pixel = floor(fract(vUv * 0.9999) * 16.0);
    vec2 texel = (pixel + 0.5) / 16.0;
    float grain = hash(floor(vPosition.xy * 16.0) + floor(vPosition.z * 16.0));
    float firstRow = isRock ? 0.0 : 2.0;
    float isAlive = step(grain * 0.8 + 0.1, life);
    vec3 color = mix(atlasTexel(firstRow, texel).rgb, atlasTexel(firstRow + 1.0, texel).rgb, isAlive);

    if (isRock) {
      color = chiselEdges(color, pixel);
      vec4 moss = atlasTexel(4.0, texel);
      bool isMossy = life > 0.35 + 0.3 * hash(vec2(pixel.x, vTile));
      if (vOpenEdges.x > 0.5 && moss.a > 0.5 && isMossy) {
        color = moss.rgb;
      }
      if (normal.y > 0.7) {
        vec3 carpet = uMossColor * (0.8 + 0.4 * grain);
        color = mix(color * 1.15, carpet, step(0.3 + grain * 0.35, life));
      }
    }
    if (vPosition.y < uFrostHeight + 0.4 * hash(vec2(floor(vPosition.x * 8.0), 1.0))) {
      color = mix(color, vec3(0.62, 0.82, 0.95), 0.75);
    }
    return color;
  }
#endif

#ifdef SPRITE
  varying float vCell;

  vec3 spriteColor() {
    vec2 cell = vec2(mod(vCell, 8.0), floor(vCell / 8.0));
    vec2 texel = (floor(clamp(vUv, 0.0, 0.9999) * 16.0) + 0.5) / 16.0;
    vec2 position = vec2((cell.x + texel.x) / 8.0, 1.0 - (cell.y + 1.0 - texel.y) / 8.0);
    vec4 color = texture2D(uAtlas, position);
    if (color.a < 0.5) discard;
    return color.rgb * vTint;
  }
#endif

vec4 lightAt(vec2 point) {
  vec2 position = (point - uLitArea.xy) / uLitArea.zw;
  if (position != clamp(position, 0.0, 1.0)) {
    return vec4(0.0);
  }
  return texture2D(uLightMap, position);
}

vec3 illuminate(vec3 normal) {
  vec4 light = lightAt(vPosition.xy + normal.xy * 0.22);
  float sunlight = mix(light.r, light.g, vSoftness);
  float glowcapLight = mix(light.b, light.a, vSoftness);

  vec3 toSun = uSunPosition - vPosition;
  float falloff = pow(clamp(1.0 - length(toSun.xy) / uSunRange, 0.0, 1.0), 1.15);
  float facing = dot(normal, normalize(toSun + vec3(0.0, 0.0, 0.6)));

  vec3 total = uAmbient * (0.55 + 0.45 * normal.z);
  #ifdef TILES
    // Stone stands out from the wall behind it, even in the dark.
    total *= vIsBackWall < 0.5 ? 1.35 : 0.95;
  #endif
  total += uSunColor * sunlight * falloff * clamp(facing * 0.75 + 0.35, 0.0, 1.0) * 1.75;
  total += uGlowcapColor * glowcapLight * (0.6 + 0.4 * normal.z) * 1.5;

  float daylight = 0.62 + 0.38 * max(normal.y * 0.7 + normal.z * 0.6, 0.0);
  total = mix(total, max(total, vec3(1.0, 0.94, 0.82) * daylight), uDawn);
  return max(total, vec3(uMinimumLight));
}

void main() {
  vec3 normal = normalize(vNormal);
  if (!gl_FrontFacing) {
    normal = -normal;
  }
  vec3 color = uColor * vTint;
  #ifdef SPRITE
    color = spriteColor();
  #endif
  #ifdef TILES
    color = tileColor(normal);
  #endif
  gl_FragColor = vec4(color * illuminate(normal) + color * (uEmission + vGlow), 1.0);
}
