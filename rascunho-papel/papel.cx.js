// Scratch, not part of the game: three candidate pairs (open + close) for the seed card's paper receipt.
// Soft, warm, round, short: no drive, soft attacks, little above 3.5 kHz.

// A small touch of room; two gentle low-passes in a row so the paper has no hiss, and no rumble under 150 Hz.
const SALA = (mix = 0.07) => reverb({ size: 0.25, damp: 0.7, mix })
const MACIO = (cutoff) => [filter({ type: "hp", cutoff: 150, q: 0.6 }), filter({ type: "lp", cutoff, q: 0.6 }), filter({ type: "lp", cutoff: cutoff * 1.15, q: 0.6 })]

/** Airy page swish: pink noise that swells and fades, its band gliding from -> to. `rise` is the swell's share. */
const sopro = (from, to, dur, o = {}) => {
  const rise = o.rise ?? 0.45
  return noise({ color: "pink", dur: dur * 0.8, env: [dur * rise, dur * (0.8 - rise), 0.35, dur * 0.2],
    filter: { type: "bp", from, to, q: o.q ?? 0.6 }, vol: o.vol ?? 1, seed: o.seed })
}

/** The paper lands: a tiny low pat, felt more than heard. */
const pouso = (o = {}) => [
  noise({ color: "brown", dur: 0.014, env: [0.006, 0.03, 0, 0.02], filter: { type: "lp", cutoff: 750, q: 0.6 }, vol: (o.vol ?? 1) * 0.6, seed: o.seed }),
  tone({ wave: "sine", freq: 190, to: 145, slide: 0.05, dur: 0.02, env: [0.006, 0.045, 0, 0.03], vol: (o.vol ?? 1) * 0.22 }),
]

/** Warm wooden bar (marimba): the note, its soft overtone two octaves up gone at once, and a felt mallet. */
const madeira = (note, o = {}) => {
  const freq = { G4: 392, D5: 587.33 }[note]
  const vol = o.vol ?? 1, decay = o.decay ?? 0.22
  return [
    tone({ wave: "sine", freq, dur: 0.02, env: [0.006, decay, 0, decay * 0.6], vol }),
    tone({ wave: "sine", freq: freq * 4, dur: 0.01, env: [0.005, 0.045, 0, 0.03], vol: vol * 0.1 }),
    noise({ color: "brown", dur: 0.01, env: [0.005, 0.018, 0, 0.012], filter: { type: "lp", cutoff: 900, q: 0.6 }, vol: vol * 0.18, seed: o.seed }),
  ]
}

// A) "folha": a page being turned, no tear at all.
sfx("a-abre", { norm: -18, fx: [...MACIO(2600), SALA()] },
  sopro(700, 1500, 0.38, { rise: 0.5, seed: 501 }),
  at(0.41, pouso({ vol: 0.4, seed: 502 })))
sfx("a-fecha", { norm: -21, fx: [...MACIO(2300), SALA()] },
  sopro(1400, 650, 0.24, { rise: 0.35, seed: 503 }),
  at(0.225, pouso({ vol: 0.42, seed: 504 })))

// B) "rasgo macio": thick craft paper pulled slowly by hand, one gesture. 12 rounded fibre ticks sit under the body,
// unevenly spaced and closing up towards the end. Each: [when, how long, its pitch, level].
const FIBRAS = [
  [0.045, 0.014, 900, 0.5], [0.103, 0.012, 1050, 0.65], [0.148, 0.015, 860, 0.7], [0.201, 0.011, 1150, 0.6],
  [0.238, 0.013, 980, 0.8], [0.281, 0.010, 1250, 0.7], [0.309, 0.012, 1080, 0.85], [0.341, 0.009, 1300, 0.7],
  [0.364, 0.010, 1160, 0.75], [0.390, 0.008, 1400, 0.6], [0.409, 0.008, 1280, 0.5], [0.431, 0.007, 1450, 0.35],
]
sfx("b-abre", { norm: -18, fx: [...MACIO(2200), SALA(0.05)] },
  noise({ color: "pink", dur: 0.36, env: [0.09, 0.12, 0.8, 0.13], filter: { type: "bp", from: 380, to: 850, q: 0.8 }, vol: 0.85, seed: 511 }),
  FIBRAS.map(([t, d, f, v], i) => at(t, noise({ color: "pink", dur: d * 0.5, env: [d * 0.45, d * 0.55, 0, d * 0.3],
    filter: { type: "bp", cutoff: f, q: 1.1 }, vol: v * 1.25, seed: 520 + i }))))
sfx("b-fecha", { norm: -21, fx: [...MACIO(1900), SALA(0.05)] },
  sopro(800, 380, 0.24, { rise: 0.35, q: 0.8, seed: 541 }),
  at(0.22, pouso({ vol: 0.5, seed: 542 })))

// C) "papel e notinha": A's swish, quieter, with two warm wooden notes, up as it opens and down as it closes.
sfx("c-abre", { norm: -18, fx: [...MACIO(2800), SALA(0.1)] },
  sopro(700, 1500, 0.34, { rise: 0.5, vol: 1, seed: 551 }),
  at(0.10, madeira("G4", { vol: 0.42, seed: 552 })),
  at(0.22, madeira("D5", { vol: 0.42, decay: 0.28, seed: 553 })))
sfx("c-fecha", { norm: -21, fx: [...MACIO(2400), SALA(0.1)] },
  sopro(1300, 650, 0.2, { rise: 0.35, vol: 0.75, seed: 561 }),
  at(0.04, madeira("D5", { vol: 0.36, decay: 0.16, seed: 562 })),
  at(0.15, madeira("G4", { vol: 0.4, decay: 0.22, seed: 563 })))
