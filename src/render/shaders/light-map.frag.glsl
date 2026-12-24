// Computes which parts of the level the sun and glowcaps can see. It follows the same
// line-of-sight rule as Grid.solidLength, so what looks lit is what a plant can feel.
// Red and blue: sharp sunlight and glowcap light, for air and open surfaces.
// Green and alpha: soft versions that sink a little way into stone.
varying vec2 vUv;
uniform sampler2D uSolidCells;
uniform vec2 uMapSize;
uniform vec4 uLitArea;
uniform vec3 uSun;
uniform vec3 uGlowcaps[MAX_GLOWCAPS];
uniform float uSunRange;
uniform float uGlowcapRange;

float solidAt(ivec2 cell) {
  if (cell.x < 0 || cell.y < 0 || cell.x >= int(uMapSize.x) || cell.y >= int(uMapSize.y)) {
    return 1.0;
  }
  return texelFetch(uSolidCells, cell, 0).r;
}

float solidLength(vec2 from, vec2 to) {
  vec2 delta = to - from;
  float lineLength = length(delta);
  if (lineLength < 0.001) {
    return 0.0;
  }
  ivec2 cell = ivec2(floor(from));
  ivec2 lastCell = ivec2(floor(to));
  ivec2 direction = ivec2(delta.x > 0.0 ? 1 : -1, delta.y > 0.0 ? 1 : -1);
  vec2 stride = vec2(
    abs(delta.x) < 1e-5 ? 1e5 : abs(1.0 / delta.x),
    abs(delta.y) < 1e-5 ? 1e5 : abs(1.0 / delta.y)
  );
  vec2 next = stride * vec2(
    delta.x > 0.0 ? float(cell.x) + 1.0 - from.x : from.x - float(cell.x),
    delta.y > 0.0 ? float(cell.y) + 1.0 - from.y : from.y - float(cell.y)
  );
  float travelled = 0.0;
  float solid = 0.0;
  for (int i = 0; i < 26; i++) {
    float nearest = min(min(next.x, next.y), 1.0);
    solid += solidAt(cell) * (nearest - travelled) * lineLength;
    travelled = nearest;
    if (nearest >= 1.0 || cell == lastCell || solid > 4.0) {
      break;
    }
    if (next.x < next.y) {
      cell.x += direction.x;
      next.x += stride.x;
    } else {
      cell.y += direction.y;
      next.y += stride.y;
    }
  }
  return solid;
}

float sharpVisibility(float solid) {
  return clamp(1.0 - solid / OPAQUE_THICKNESS, 0.0, 1.0);
}

void main() {
  vec2 point = uLitArea.xy + vUv * uLitArea.zw;
  vec4 light = vec4(0.0);

  if (uSun.z > 0.0 && distance(point, uSun.xy) < uSunRange + 1.5) {
    float solid = solidLength(point, uSun.xy);
    light.r = sharpVisibility(solid) * uSun.z;
    light.g = exp(-solid * 1.7) * uSun.z;
  }
  for (int i = 0; i < MAX_GLOWCAPS; i++) {
    float away = distance(point, uGlowcaps[i].xy);
    if (uGlowcaps[i].z <= 0.0 || away > uGlowcapRange) {
      continue;
    }
    float solid = solidLength(point, uGlowcaps[i].xy);
    float falloff = pow(1.0 - away / uGlowcapRange, 1.4) * uGlowcaps[i].z;
    light.b += sharpVisibility(solid) * falloff;
    light.a += exp(-solid * 1.9) * falloff;
  }
  gl_FragColor = light;
}
