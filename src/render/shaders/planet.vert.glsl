varying vec3 vPosition;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vUv;
varying float vCell;

#ifdef SPRITE
  attribute float aCell;
#else
  attribute vec3 aDeadColor;
  attribute vec3 aLiveColor;
  attribute float aIsAlive;
#endif

void main() {
  mat4 toWorld = modelMatrix * instanceMatrix;
  vec4 worldPosition = toWorld * vec4(position, 1.0);
  vUv = uv;
  #ifdef SPRITE
    vCell = aCell;
    vColor = vec3(1.0);
    // Plants are lit like the ground they stand on.
    vNormal = normalize((modelMatrix * vec4(instanceMatrix[1].xyz, 0.0)).xyz);
  #else
    vCell = 0.0;
    vColor = mix(aDeadColor, aLiveColor, aIsAlive);
    vNormal = normalize(mat3(toWorld) * normal);
  #endif
  vPosition = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
