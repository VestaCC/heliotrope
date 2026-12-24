// Shared by everything solid in a level. Defines choose the variant:
//   TILES   level geometry from the tile atlas
//   SPRITE  cut-out sprites from the sprite sheet
//   VINE    stem segments with a pulse of sap running through them
uniform float uTime;
varying vec3 vPosition;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vTint;
varying float vSoftness;
varying float vGlow;

#ifdef TILES
  attribute vec4 aOpenEdges;
  attribute float aTile;
  attribute float aSoftness;
  attribute float aIsBackWall;
  varying vec4 vOpenEdges;
  varying float vTile;
  varying float vIsBackWall;
#endif
#ifdef SPRITE
  attribute float aCell;
  attribute float aGrowth;
  varying float vCell;
  uniform sampler2D uLifeMap;
  uniform vec2 uMapSize;
#endif
#ifdef VINE
  attribute float aPointIndex;
  uniform float uPulse;
#endif

void main() {
  vec3 localPosition = position;
  mat4 toWorld = modelMatrix;
  vTint = vec3(1.0);
  vSoftness = 0.0;
  vGlow = 0.0;
  vUv = uv;
  #ifdef USE_INSTANCING
    toWorld = modelMatrix * instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vTint = instanceColor;
  #endif
  #ifdef SPRITE
    vCell = aCell;
    // 1 grows as its spot comes alive, 2 withers away, 0 stays as it is.
    if (aGrowth > 0.5) {
      vec4 base = toWorld * vec4(0.0, 0.0, 0.0, 1.0);
      float alive = smoothstep(0.25, 0.75, texture2D(uLifeMap, base.xy / uMapSize).r);
      float size = aGrowth > 1.5 ? 1.0 - alive : alive;
      localPosition *= size;
      localPosition.x += sin(uTime * 1.4 + base.x * 2.1) * 0.05 * max(0.0, localPosition.y) * size;
    }
  #endif
  #ifdef TILES
    vOpenEdges = aOpenEdges;
    vTile = aTile;
    vSoftness = aSoftness;
    vIsBackWall = aIsBackWall;
  #endif
  #ifdef VINE
    vGlow = smoothstep(0.93, 1.0, fract(uPulse - aPointIndex * 0.045)) * 0.35;
  #endif

  vec4 worldPosition = toWorld * vec4(localPosition, 1.0);
  vPosition = worldPosition.xyz;
  vNormal = normalize(mat3(toWorld) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
