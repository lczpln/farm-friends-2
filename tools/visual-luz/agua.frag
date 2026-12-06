// Water pass sketch for the game (not wired in yet): the same math as agua-shader.py, in GLSL ES 1.0.
// Runs on the water cells only, at ART pixel resolution (the game renders at 180 x 320 art px, then scales by a whole
// number), so it costs one cheap fragment per art pixel of water: about 22k on a phone screen of river.
// Inputs:
//   uDepth   a small texture baked once per map on the CPU: distance to the bank in art px (r), water mask (a)
//   uRamp    the @agua ramp as an 8 x 1 texture (mlab ramp art agua), uFoam = @algodao: every output is a palette tone
//   uTime    seconds; uOrigin = the camera's top-left in world art px (so the pattern sticks to the world, not the screen)
precision mediump float;
uniform sampler2D uDepth;
uniform sampler2D uRamp;
uniform vec3 uFoam;
uniform float uTime;
uniform vec2 uOrigin;
uniform vec2 uDepthSize;
varying vec2 vWorld;            // world position in art px (integer + 0.5 at pixel centres)

float hash2(vec2 p, float s) {  // a cheap hash that stays stable on mediump (no big sin())
  p = floor(p);
  vec3 q = fract(vec3(p.xyx) * 0.1031 + s * 0.013);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float vnoise(vec2 p, float s) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  float a = hash2(i, s), b = hash2(i + vec2(1, 0), s), c = hash2(i + vec2(0, 1), s), d = hash2(i + vec2(1, 1), s);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float bayer4(vec2 p) {          // 4 x 4 ordered dither, 0..1
  vec2 q = mod(floor(p), 4.0);
  float a = mod(q.x, 2.0), b = mod(q.y, 2.0), c = floor(q.x / 2.0), d = floor(q.y / 2.0);
  return (8.0 * mod(a + b, 2.0) + 4.0 * b + 2.0 * mod(c + d, 2.0) + d) / 16.0;   // a Bayer-like order, enough for a test
}
void main() {
  vec2 px = floor(vWorld) + 0.5;
  vec4 dm = texture2D(uDepth, px / uDepthSize);
  if (dm.a < 0.5) discard;
  float dist = dm.r * 12.0, t = uTime * 0.25;
  float n1 = vnoise(vec2(px.x / 7.0, (px.y - t * 16.0) / 3.0), 3.0);
  float n2 = vnoise(vec2(px.x / 11.0 + sin(t * 6.283) * 0.3, (px.y + t * 8.0) / 6.0), 7.0);
  float tone = 3.2 - 1.6 * clamp(dist / 8.0, 0.0, 1.0) + (n1 - 0.5) * 1.6 + (n2 - 0.5) * 1.0;
  float sky = vnoise(vec2(px.x / 18.0, (px.y - t * 6.0) / 9.0), 11.0);
  tone += clamp((sky - 0.62) * 9.0, 0.0, 2.2);
  float idx = clamp(floor(tone + bayer4(px) * 0.9 - 0.45), 0.0, 7.0);
  vec3 col = texture2D(uRamp, vec2((idx + 0.5) / 8.0, 0.5)).rgb;
  float fn = vnoise(vec2(px.x / 2.5, (px.y - t * 16.0) / 2.5), 5.0);
  if ((dist <= 1.5 && fn > 0.45) || (dist <= 2.5 && fn > 0.78)) col = texture2D(uRamp, vec2(7.5 / 8.0, 0.5)).rgb;
  if (dist <= 1.0 && fn > 0.7) col = uFoam;
  float g = hash2(px, 21.0);
  if (g > 0.9965 && fract(g * 97.0 + t) < 0.25 && dist > 2.0) col = uFoam;
  gl_FragColor = vec4(col, 1.0);
}
