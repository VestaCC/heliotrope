import beam from './beam.frag.glsl';
import blur from './blur.frag.glsl';
import finish from './finish.frag.glsl';
import flatVertex from './flat.vert.glsl';
import frost from './frost.frag.glsl';
import gloom from './gloom.frag.glsl';
import lightMap from './light-map.frag.glsl';
import noise from './noise.glsl';
import particlesFragment from './particles.frag.glsl';
import particlesVertex from './particles.vert.glsl';
import planetFragment from './planet.frag.glsl';
import planetVertex from './planet.vert.glsl';
import ring from './ring.frag.glsl';
import screenVertex from './screen.vert.glsl';
import sky from './sky.frag.glsl';
import worldFragment from './world.frag.glsl';
import worldVertex from './world.vert.glsl';

const withNoise = (source) => `${noise}\n${source}`;

export const shaders = {
  lightMap: { vertexShader: screenVertex, fragmentShader: lightMap },
  blur: { vertexShader: screenVertex, fragmentShader: blur },
  finish: { vertexShader: screenVertex, fragmentShader: finish },
  world: { vertexShader: worldVertex, fragmentShader: withNoise(worldFragment) },
  beam: { vertexShader: flatVertex, fragmentShader: beam },
  gloom: { vertexShader: flatVertex, fragmentShader: withNoise(gloom) },
  frost: { vertexShader: flatVertex, fragmentShader: withNoise(frost) },
  sky: { vertexShader: flatVertex, fragmentShader: sky },
  ring: { vertexShader: flatVertex, fragmentShader: ring },
  particles: { vertexShader: particlesVertex, fragmentShader: particlesFragment },
  planet: { vertexShader: planetVertex, fragmentShader: planetFragment },
};
