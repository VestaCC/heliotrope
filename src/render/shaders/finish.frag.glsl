// Adds the glow and a vignette, then dithers onto a few color levels for the pixel-art look.
uniform sampler2D uSource;
uniform sampler2D uBloom;
uniform float uLevels;
varying vec2 vUv;

const float BAYER[16] = float[16](
  0.0, 8.0, 2.0, 10.0,
  12.0, 4.0, 14.0, 6.0,
  3.0, 11.0, 1.0, 9.0,
  15.0, 7.0, 13.0, 5.0
);
const float GAMMA = 0.85;

void main() {
  vec3 color = texture2D(uSource, vUv).rgb + texture2D(uBloom, vUv).rgb * 0.75;
  vec2 fromCenter = vUv - 0.5;
  color *= 1.0 - dot(fromCenter, fromCenter) * 0.7;

  float brightest = max(color.r, max(color.g, color.b));
  color /= 1.0 + max(brightest - 0.8, 0.0) * 0.55;

  ivec2 pixel = ivec2(mod(gl_FragCoord.xy, 4.0));
  float threshold = (BAYER[pixel.x + pixel.y * 4] + 0.5) / 16.0 * 0.75 + 0.125;
  vec3 level = floor(pow(max(color, 0.0), vec3(GAMMA)) * uLevels + threshold);
  gl_FragColor = vec4(pow(level / uLevels, vec3(1.0 / GAMMA)), 1.0);
}
