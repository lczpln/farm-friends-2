import {
  FOUL_WATER,
  WATER_LAMP,
  WATER_LITTER,
  WATER_MIRROR,
  WATER_RINGS,
  WATER_TONES,
  type WaterKind,
} from '../../constants/water'
import { MIRRORED, MIRRORED_STEP, NO_BANK } from './waterMap'
import { NOISE_SIDE } from './waterNoise'

/** The textures the shader reads, in the order it is given them. */
export const WATER_TEXTURE_UNITS = { uMap: 0, uPeople: 1, uNoise: 2 } as const

const TONES = WATER_TONES.day.length
const float = (value: number): string => value.toFixed(3)
const colour = (value: number): string =>
  `vec3(${[16, 8, 0].map((shift) => float(((value >> shift) & 0xff) / 0xff)).join(', ')})`

const INPUTS = /* glsl */ `
precision highp float;
varying vec2 outTexCoord;
uniform sampler2D uMap;      // shore distance, bank above, what is mirrored (WATER_MAP)
uniform sampler2D uPeople;   // whoever walks the banks, mirrored
uniform sampler2D uNoise;    // two soft layers and two dice rolls a px
uniform vec4 uWater;         // what uMap covers (world px: corner, size)
uniform vec4 uPicture;       // what is being painted
uniform vec4 uPeopleArea;    // what uPeople covers
uniform float uTime;
uniform float uGlitter;
uniform float uRain;
uniform float uLowSun;
uniform float uNight;
uniform float uLampShine;
uniform float uFoam;         // 1 = foam along the shore
uniform float uRingTones;    // how many tones a ring's crest lies over the water
uniform vec3 uTone[${TONES}];
uniform vec3 uShallow;
uniform vec3 uSpark;
uniform vec3 uLamp[${WATER_LAMP.most}];   // a mirrored flame: place, 1 = there is one
uniform vec3 uLampLight[${WATER_LAMP.most}];
uniform vec4 uRing[${WATER_RINGS.most}];  // a ring: place, radius, strength
uniform vec3 uCalm;          // still water round the float: centre and reach
`

const SHAPES = /* glsl */ `
vec4 noise(vec2 p) { return texture2D(uNoise, (floor(p) + 0.5) / ${float(NOISE_SIDE)}); }

vec4 mapAt(vec2 world) { return texture2D(uMap, (world - uWater.xy + 0.5) / uWater.zw) * 255.0; }

vec3 toneOf(float i) {
  if (i < 3.5) return i < 1.5 ? (i < 0.5 ? uTone[0] : uTone[1]) : (i < 2.5 ? uTone[2] : uTone[3]);
  return i < 5.5 ? (i < 4.5 ? uTone[4] : uTone[5]) : (i < 6.5 ? uTone[6] : uTone[7]);
}

/** A 4x4 checker, 0..1, for a step between two tones. */
float checker(vec2 p) {
  vec2 a = mod(p, 2.0);
  vec2 b = mod(floor(p / 2.0), 2.0);
  return (4.0 * (2.0 * a.x + 3.0 * a.y - 4.0 * a.x * a.y) + 2.0 * b.x + 3.0 * b.y - 4.0 * b.x * b.y + 0.5) / 16.0;
}

/** Whoever is mirrored at a px (a = someone is). They are read by their shape: a row slides by one px at most. */
vec4 personAt(vec2 world, float slide) {
  vec2 at = (world + vec2(clamp(slide, -1.0, 1.0), 0.0) - uPeopleArea.xy + 0.5) / uPeopleArea.zw;
  if (at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0) return vec4(0.0);
  return texture2D(uPeople, vec2(at.x, 1.0 - at.y));
}

/** What the bank mirrored at a px is made of (MIRRORED). */
float bankAt(vec2 world, float slide) { return floor(mapAt(world + vec2(slide, 0.0)).b / ${float(MIRRORED_STEP)} + 0.5); }

/** The hue leaves, wood or stone leave in the water. */
vec3 hueOf(float kind) {
  if (kind < ${float(MIRRORED.leaves + 0.5)}) return vec3(0.30, 0.50, 0.40);
  return kind < ${float(MIRRORED.wood + 0.5)} ? vec3(0.52, 0.36, 0.36) : vec3(0.46, 0.48, 0.54);
}
`

const RINGS = /* glsl */ `
/** 1 on a ring's crest, -1 in the trough inside it. Rings are as squashed as the ground. */
float ringAt(vec2 world, vec4 ring) {
  float off = length((world - ring.xy) * vec2(1.0, 2.0)) - ring.z;
  return ring.w * (step(abs(off), 1.0) - step(abs(off + 3.0), 1.2));
}

/** The rings of raindrops: two grids of cells, a drop in some of them, each at its own beat. */
float rainRings(vec2 world) {
  float sum = 0.0;
  vec2 cellSize = vec2(30.0, 16.0);
  for (int layer = 0; layer < 2; layer++) {
    if (uRain <= 0.0) break;
    float other = float(layer);
    vec2 at = world + other * vec2(15.0, 9.0);
    vec2 cell = floor(at / cellSize);
    float beat = uTime * 1.3 + noise(cell * 3.0 + other * 40.0).b * 9.0;
    vec4 dice = noise(cell * 5.0 + floor(beat) * vec2(17.0, 31.0) + other * 90.0);
    if (dice.b > uRain * 0.6) continue;
    float age = fract(beat);
    vec2 centre = floor((cell + 0.5) * cellSize + (dice.rg - 0.5) * vec2(10.0, 4.0));
    float off = length((at - centre) * vec2(1.0, 2.0)) - (1.0 + age * 10.0);
    sum += step(abs(off), 0.9) * step(age, 0.8) - step(abs(off + 2.6), 0.9) * step(age, 0.5);
  }
  return sum;
}
`

const LIGHTS = /* glsl */ `
/** 1 on a dash of sun or moon: short, opening and closing, gathered where the light falls. */
float glitterAt(vec2 world) {
  float gathered = noise(world * vec2(0.22, 0.5) + vec2(uTime * 0.6, 40.0)).g;
  vec2 cellSize = vec2(14.0, 6.0);
  vec2 at = world + vec2(mod(floor(world.y / cellSize.y), 2.0) * 7.0, 0.0);
  vec2 cell = floor(at / cellSize);
  float beat = uTime * 0.9 + noise(cell * vec2(5.0, 7.0)).b;
  vec4 dice = noise(cell * vec2(3.0, 11.0) + floor(beat) * vec2(29.0, 13.0));
  if (dice.b > uGlitter * smoothstep(0.45, 0.95, gathered) * 0.75) return 0.0;
  float open = sin(fract(beat) * 3.1416) * (1.5 + dice.a * 4.0);
  vec2 off = mod(at, cellSize) - floor(vec2(7.0 + (dice.r - 0.5) * 4.0, 1.0 + dice.g * 4.0));
  return step(abs(off.x), open) * step(abs(off.y), 0.5);
}

/** 1 on a lamp's light: a broken column that widens under its mirrored flame and fades out. */
float lampAt(vec2 world, vec2 lamp) {
  vec2 off = world - lamp;
  float sway = floor((noise(vec2(floor(uTime * 8.0) * 3.0, world.y * 3.0)).r - 0.5) * (4.0 + max(off.y, 0.0) * 0.16) + 0.5);
  float wide = ${float(WATER_LAMP.halfWidthPx)} * (0.35 + 0.65 * smoothstep(-8.0, 26.0, off.y)) * (1.0 - smoothstep(30.0, 84.0, off.y));
  float row = noise(vec2(floor(uTime * 6.0) * 5.0, world.y * 7.0)).b;
  return step(abs(off.x + sway), wide) * step(-10.0, off.y) * step(0.34 + max(off.y, 0.0) * 0.007, row);
}
`

const { foam: FOAM, oil: OIL, sludge: SLUDGE } = FOUL_WATER
const vec = ({ width, height }: { width: number; height: number }): string => `vec2(${float(width)}, ${float(height)})`

/** What lies on the polluted water. The clean one's program has none of it, so it costs the other waters nothing. */
const FOUL = /* glsl */ `
uniform vec3 uLitter[${WATER_LITTER.most}]; // a piece of litter: place and reach (0 = none)

/** The noise eased between its px: stretched wide, its px would show as straight cuts between near black and light tones. */
vec4 softNoise(vec2 p) {
  vec2 corner = floor(p);
  vec2 part = p - corner;
  return mix(mix(noise(corner), noise(corner + vec2(1.0, 0.0)), part.x), mix(noise(corner + vec2(0.0, 1.0)), noise(corner + 1.0), part.x), part.y);
}

/** Bends the grid the noise is made on, which else shows as square corners. */
vec2 wavy(vec2 p) {
  return p + vec2(sin(p.y * 0.21) * 4.0 + sin(p.y * 0.083 + 1.0) * 9.0, sin(p.x * 0.071) * 3.0 + sin(p.x * 0.031 + 2.0) * 5.0);
}

/** Bands of colour by how thick the oil lies, from the rim in. */
vec3 oilTone(float band) {
  return band < 1.5 ? (band < 0.5 ? ${colour(OIL.colours[0])} : ${colour(OIL.colours[1])}) : (band < 2.5 ? ${colour(OIL.colours[2])} : ${colour(OIL.colours[3])});
}

/** A film of oil in some of the cells of a wide grid, drawn out along the stream; it thins out before the bank. */
vec3 oilOver(vec3 water, vec2 afloat, float shore) {
  vec2 cellSize = ${vec(OIL.cell)};
  vec2 cell = floor(afloat / cellSize);
  vec4 dice = noise(cell * vec2(13.0, 7.0) + 50.0);
  if (dice.b > ${float(OIL.share)}) return water;
  vec2 off = (afloat - (cell + 0.5 + (dice.rg - 0.5) * 0.3) * cellSize) * vec2(1.0, 2.0);
  vec2 film = vec2(off.y - off.x, off.x + off.y) * 0.707 / vec2(${float(OIL.longPx)}, ${float(OIL.widePx)});
  // Bent by the water, so no film is a neat ellipse.
  vec4 bend = softNoise(afloat * vec2(0.28, 0.56) + 20.0) - 0.5;
  film += bend.rg * vec2(0.7, 1.1);
  float thick = 1.0 - length(film) * (0.85 + dice.a * 0.35);
  thick = min(thick, (shore - ${float(OIL.bankPx)}) / ${float(OIL.widePx)});
  if (thick <= 0.0) return water;
  float band = mod(floor(thick * 5.0 + dice.r * 4.0), 4.0);
  return mix(water, oilTone(band), ${float(OIL.strength)});
}

/** The height of a clump of bubbles at a px of its cell: 0 = open water, 2 = the lit side of a bubble. */
float bubblesAt(vec2 off, vec4 dice, float spin) {
  float top = 0.0;
  for (int i = 0; i < ${FOAM.bubbles}; i++) {
    float n = float(i);
    float angle = n * 2.4 + spin;
    vec2 from = off - vec2(cos(angle), sin(angle)) * sqrt(n) * ${float(FOAM.spreadPx)} * (0.5 + dice.r);
    // Big ones in the middle, crumbs at the rim: they touch, or they read as pebbles.
    float radius = (1.0 - n / ${float(FOAM.bubbles)}) * (3.0 + dice.r * 3.0) + 1.2 + fract(dice.g * 9.0 + n * 0.37) * 1.2;
    if (length(from) > radius) continue;
    top = length(from + vec2(radius * 0.35)) < radius * 0.62 ? 2.0 : 1.0;
  }
  return top;
}

/** Clumps of dirty foam, each turning slowly, the shade of each under it. */
vec3 foamOver(vec3 water, vec2 afloat) {
  vec2 cellSize = ${vec(FOAM.cell)};
  vec2 cell = floor(afloat / cellSize);
  vec4 dice = noise(cell * vec2(5.0, 11.0) + 120.0);
  if (dice.b > ${float(FOAM.share)}) return water;
  // A few big clumps among crumbs, each whole inside its cell.
  float size = mix(${float(FOAM.size.least)}, ${float(FOAM.size.most)}, dice.a * dice.a);
  vec2 room = cellSize * 0.5 - ${vec(FOAM.reach)} * size;
  vec2 centre = floor((cell + 0.5) * cellSize + (vec2(dice.g, fract(dice.r * 7.0)) * 2.0 - 1.0) * room);
  vec2 off = (afloat - centre) * vec2(0.75, 1.9) / size;
  float spin = floor((uTime * ${float(FOAM.turnsPerSecond)} + dice.g) * 32.0) / 32.0 * 6.2832;
  float top = bubblesAt(off, dice, spin);
  if (top > 0.0) return top > 1.5 ? ${colour(FOAM.light)} : ${colour(FOAM.body)};
  return bubblesAt(off - vec2(0.0, 3.8), dice, spin) > 0.0 ? ${colour(FOAM.shade)} : water;
}

/** Sludge, oil and foam drift down the stream together, a px at a time. */
vec3 foulAt(vec3 water, vec2 world, float shore) {
  float gone = floor(uTime * ${float(FOUL_WATER.driftPxPerSecond)});
  vec2 parted = world;
  for (int i = 0; i < ${WATER_LITTER.most}; i++) {
    float reach = uLitter[i].z;
    if (reach <= 0.0) break;
    vec2 off = (world - uLitter[i].xy) * vec2(1.0, 2.0);
    float away = length(off);
    // The dark water it lies in, with a lighter ripple round it.
    if (away < reach) return mix(water, away < reach - 2.0 ? uTone[0] : uTone[5], away < reach - 2.0 ? 0.6 : 0.5);
    // What drifts by goes round: beside the litter lies what would have come over its middle.
    float bent = reach * ${float(WATER_LITTER.bendReach)};
    if (away < bent) parted = uLitter[i].xy + off / away * (away - reach) * bent / (bent - reach) * vec2(1.0, 0.5);
  }
  vec2 afloat = floor(parted) + vec2(gone, -floor(gone * 0.5));
  if (softNoise(wavy(afloat) * vec2(0.22, 0.6) + vec2(30.0, 170.0)).g < ${float(SLUDGE.share)}) water = mix(water, ${colour(SLUDGE.colour)}, ${float(SLUDGE.strength)});
  vec3 clean = water;
  water = foamOver(water, afloat);
  // The oil pushes the foam aside, or its best colours would lie under it.
  vec3 oily = oilOver(clean, afloat, shore);
  if (oily != clean) water = oily;
  // The night's blue light would swallow what gives the water away.
  return water == clean ? water : min(water * (1.0 + uNight * ${float(FOUL_WATER.nightGlow)}), 1.0);
}
`

const paintOf = (foul: boolean): string => /* glsl */ `
void main() {
  vec2 world = floor(uPicture.xy + vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uPicture.zw);
  vec4 map = mapAt(world);
  float shore = floor(map.r + 0.5);
  if (shore < 0.5) discard;
  float above = floor(map.g + 0.5);
  float reach = above > ${float(NO_BANK - 1)} ? 90.0 : above;
  // The bank's own dark mirror, a line right under it.
  float lip = step(above, 3.0);
  float calm = step(length((world - uCalm.xy) * vec2(1.0, 2.0)), uCalm.z);
  float t = floor(uTime * 8.0) / 8.0${foul ? ` * ${float(FOUL_WATER.pace)}` : ''};

  float rings = rainRings(world);
  for (int i = 0; i < ${WATER_RINGS.most}; i++) {
    if (uRing[i].w <= 0.0) break;
    rings += ringAt(world, uRing[i]);
  }

  // Wide flat bands that slide past each other; under a low sun the light ones narrow, for they burn there.
  vec2 flow = ${foul ? 'wavy(world)' : 'world'};
  float band = noise(vec2(flow.x * 0.18 + t * 1.6, flow.y * 1.25 + sin(flow.x * 0.045 + t * 0.6) * 3.0)).r * 0.6
             + noise(vec2(flow.x * 0.1 - t * 1.1, flow.y * 0.7)).g * 0.4;
  float tone = 2.0 + step(0.36, band) + step(0.56 + uLowSun * 0.05, band) + step(0.74 + uLowSun * 0.05, band);
  tone = clamp(mix(tone, 0.0, lip) + rings * uRingTones, 0.0, ${float(TONES - 1)});

  // The bed rises to the bank in two steps, a checker between them.
  float edge = shore + (checker(world) - 0.5) * 3.0;
  float shallow = (step(edge, 22.0) + step(edge, 11.0)) * 0.17 * (1.0 - lip);
  vec3 colour = mix(toneOf(tone), uShallow * (0.75 + tone * 0.085), shallow);

  // The mirror: one flat shape with a wavy rim, crossed here and there by a thin light band.
  float slide = floor(sin(world.y * 0.42 + t * 2.2) * (1.0 + min(reach, 80.0) * 0.045) + sin(world.y * 0.19 - t * 1.3) * 1.5 + 0.5);
  vec4 person = personAt(world, slide);
  float bank = bankAt(world, slide);
  float place = world.y + floor(sin(world.x * 0.05 + t * 0.5) * 3.0 + 0.5) - floor(t * 2.0);
  float crossed = step(mod(place, 21.0), 2.5) * step(0.45, noise(vec2(world.x * 0.3 - t * 2.0, floor(place / 21.0) * 37.0)).g) * (1.0 - calm);
  // Far from the bank the wide light bands cross it too, so a wall of trees never darkens a whole stream.
  crossed = max(crossed, step(${float(WATER_MIRROR.farPx)}, reach) * step(0.58, band) * (1.0 - calm));
  if (lip < 0.5 && rings < 0.5) {
    if (person.a > 0.5) colour = mix(uTone[1], person.rgb, 0.62);
    else if (bank > 0.5 && crossed < 0.5) {
      // One tone a material, near the water's own, and a lighter one along the side the sun comes from.
      float lit = 1.0 - step(0.5, bankAt(world + vec2(0.0, 4.0), slide + 5.0));
      colour = mix(mix(uTone[0], hueOf(bank) * 0.5, 0.5), uTone[3], 0.36 + 0.3 * lit);
    }
  }
${foul ? `  colour = mix(colour, toneOf(tone), ${float(FOUL_WATER.mirrorLoss)});\n  if (lip < 0.5 && rings < 0.5) colour = foulAt(colour, world, shore);\n` : ''}  float mirrored = step(0.5, person.a) + step(0.5, bank) * (1.0 - crossed);

  float foam = uFoam * step(shore, 3.4 + 1.6 * sin(t * 1.2 + world.x * 0.08)) * step(1.5, shore);
  if (foam > 0.5 && lip < 0.5 && calm < 0.5) colour = mix(uTone[6], colour, 0.25);
  if (lip < 0.5 && shore > 5.0 && calm < 0.5) colour = mix(colour, uSpark, glitterAt(world) * (mirrored > 0.5 ? 0.45 : 0.85));
  for (int i = 0; i < ${WATER_LAMP.most}; i++) {
    if (uLamp[i].z < 0.5) break;
    colour = mix(colour, uLampLight[i], lampAt(world, uLamp[i].xy) * uLampShine);
  }
  gl_FragColor = vec4(colour, 1.0);
}
`

/** The painted water, one world px at a time. */
export const waterFragment = ({ foul }: WaterKind): string =>
  INPUTS + SHAPES + RINGS + LIGHTS + (foul ? FOUL : '') + paintOf(foul)
