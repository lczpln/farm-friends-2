// Shared timbres for farm-friends-2. Included first by jogo.cx.js; the other files use these helpers.
// Direction (docs/audio/sound-map.md): warm, acoustic-feeling, soft; no harsh squares up front.

// ---- building blocks ----------------------------------------------------------------------

/** Wooden "toc": a short sine knock with a band of noise, the UI family's timbre. */
function toc(freq, o = {}) {
  return [
    tone({ wave: "sine", freq, to: freq * 0.82, slide: 0.05, dur: 0.012, env: [0.0005, 0.045, 0, 0.03], vol: o.vol ?? 1, pan: o.pan ?? 0 }),
    tone({ wave: "fm", freq: freq * 2, fm: { ratio: 2.4, index: 1.4, decay: 0.02 }, dur: 0.008, env: [0.0005, 0.02, 0, 0.015], vol: (o.vol ?? 1) * 0.25, pan: o.pan ?? 0 }),
    noise({ dur: 0.006, env: [0.0005, 0.012, 0, 0.008], filter: { type: "bp", cutoff: freq * 3, q: 2 }, vol: (o.vol ?? 1) * 0.35, pan: o.pan ?? 0, seed: o.seed }),
  ]
}

/** Small bell (coins, sparkles): inharmonic FM, bright then mellow. */
function sino(freq, o = {}) {
  return tone({ wave: "fm", freq, fm: { ratio: o.ratio ?? 3.5, index: o.index ?? 2.2, decay: o.fmDecay ?? 0.12 }, dur: o.dur ?? 0.04, env: [0.001, o.decay ?? 0.25, 0, o.release ?? 0.25], vol: o.vol ?? 1, pan: o.pan ?? 0 })
}

/** Plucked string. bright 0..1, damp 0..1 (nylon ~0.6, steel ~0.35), ring = seconds to -60 dB. */
function corda(freq, dur, o = {}) {
  return tone({ wave: "pluck", freq, dur, pluck: { bright: o.bright ?? 0.55, damp: o.damp ?? 0.5, decay: o.ring ?? 2 }, env: [0, 0, 1, o.release ?? 0.08], vol: o.vol ?? 1, pan: o.pan ?? 0 })
}

/** Impact: low body + noise transient (tools, landings, falls). */
function baque(freq, o = {}) {
  return [
    tone({ wave: "sine", freq, to: freq * (o.drop ?? 0.55), slide: o.slide ?? 0.08, dur: o.body ?? 0.04, env: [0.001, o.decay ?? 0.09, 0, 0.06], vol: o.vol ?? 1, pan: o.pan ?? 0 }),
    noise({ color: o.color ?? "pink", dur: o.crack ?? 0.02, env: [0.0005, 0.03, 0, 0.03], filter: { type: o.ftype ?? "bp", cutoff: o.cutoff ?? 1800, q: o.q ?? 1 }, vol: (o.vol ?? 1) * (o.noise ?? 0.7), pan: o.pan ?? 0, seed: o.seed }),
  ]
}

/** Water bubble: a sine sweeping up (the classic "bloop"). */
function bolha(freq, o = {}) {
  return tone({ wave: "sine", freq, to: freq * (o.up ?? 1.8), slide: o.slide ?? 0.04, dur: o.dur ?? 0.04, env: [0.002, 0.03, 0.2, 0.03], vol: o.vol ?? 0.6, pan: o.pan ?? 0 })
}

/** Bird chirp: a fast sine sweep with vibrato. */
function piu(freq, to, dur, o = {}) {
  return tone({ wave: "sine", freq, to, slide: dur, dur, env: [0.004, dur * 0.5, 0.5, 0.02], vibrato: o.vib ? { rate: o.vib, depth: o.depth ?? 0.6 } : undefined, vol: o.vol ?? 0.3, pan: o.pan ?? 0 })
}

/** Breathy voice/animal call: a saw through a band-pass, with a pitch contour. */
function voz(freq, to, dur, o = {}) {
  return [
    tone({ wave: "saw", freq, to, slide: o.slide ?? dur, dur, env: o.env ?? [0.02, 0.05, 0.8, 0.06], filter: { type: "bp", cutoff: o.formant ?? 900, q: o.q ?? 1.6 }, vibrato: o.vib ? { rate: o.vib, depth: o.depth ?? 0.3 } : undefined, vol: o.vol ?? 0.6, pan: o.pan ?? 0 }),
    tone({ wave: "saw", freq, to, slide: o.slide ?? dur, dur, env: o.env ?? [0.02, 0.05, 0.8, 0.06], filter: { type: "bp", cutoff: o.formant2 ?? 2400, q: 3 }, vol: (o.vol ?? 0.6) * 0.3, pan: o.pan ?? 0 }),
    noise({ color: "pink", dur, env: o.env ?? [0.02, 0.05, 0.8, 0.06], filter: { type: "bp", cutoff: o.formant ?? 900, q: 1 }, vol: (o.vol ?? 0.6) * (o.breath ?? 0.15), pan: o.pan ?? 0, seed: o.seed }),
  ]
}

/** Scatter n one-shots over a loop of `len` seconds, deterministic from a seed. */
function espalhar(n, len, seed, make) {
  const r = rng(seed)
  return Array.from({ length: n }, (_, i) => at(r() * len, make(r, i)))
}

// ---- instruments for the music ----------------------------------------------------------

// Viola caipira: doubled courses (two strings a few cents apart), steel, bright.
// Strings ring past the step (let-ring), like a real hand on the viola.
const RING = (d) => d + 0.35
inst("viola", (f, d, acc) => [
  corda(f, RING(d), { bright: acc ? 0.75 : 0.6, damp: 0.38, ring: 1.8, vol: 0.32 }),
  corda(f * 1.004, RING(d), { bright: 0.5, damp: 0.42, ring: 1.6, vol: 0.22, pan: 0.15 }),
])
// Violão (nylon): duller, rounder.
inst("violao", (f, d, acc) => corda(f, RING(d), { bright: acc ? 0.5 : 0.4, damp: 0.62, ring: 1.6, vol: 0.42 }))
// Cavaquinho: small, bright, short.
inst("cavaco", (f, d, acc) => corda(f, d + 0.15, { bright: 0.8, damp: 0.35, ring: 0.7, vol: acc ? 0.34 : 0.28 }))
// Bass (baixo de violão / bass line): plucked low.
inst("baixo", (f, d) => [corda(f, d, { bright: 0.3, damp: 0.7, ring: 1.4, vol: 0.55 }), tone({ wave: "sine", freq: f, dur: d * 0.8, env: [0.005, 0.15, 0.4, 0.1], vol: 0.25 })])
// Sanfona (accordion): two detuned reeds through a soft filter, bellows tremolo.
inst("sanfona", (f, d, acc) => [
  tone({ wave: "saw", freq: f, dur: d, env: [0.03, 0.05, 0.85, 0.06], filter: { type: "lp", cutoff: 2600, q: 0.7 }, tremolo: { rate: 5.5, depth: 0.12 }, vol: acc ? 0.13 : 0.11 }),
  tone({ wave: "square", duty: 0.35, freq: f * 1.006, dur: d, env: [0.03, 0.05, 0.85, 0.06], filter: { type: "lp", cutoff: 1800, q: 0.7 }, vol: 0.06, pan: 0.2 }),
  tone({ wave: "saw", freq: f * 0.5 * 0.997, dur: d, env: [0.03, 0.05, 0.85, 0.06], filter: { type: "lp", cutoff: 900 }, vol: 0.05, pan: -0.2 }),
])
// Pífano / flute: sine with breath noise and a late vibrato.
inst("pifano", (f, d, acc) => [
  tone({ wave: "sine", freq: f, dur: d, env: [0.04, 0.08, 0.8, 0.08], vibrato: { rate: 5, depth: 0.2, delay: 0.18 }, vol: acc ? 0.3 : 0.26 }),
  tone({ wave: "triangle", freq: f * 2, dur: d, env: [0.04, 0.08, 0.6, 0.08], vol: 0.03 }),
  noise({ color: "pink", dur: d, env: [0.02, 0.06, 0.4, 0.06], filter: { type: "bp", cutoff: f * 2, q: 3 }, vol: 0.05 }),
])
// Music box / celesta for nights.
inst("caixinha", (f, d) => [sino(f, { ratio: 4, index: 1.2, fmDecay: 0.2, dur: 0.02, decay: 1.2, release: 0.8, vol: 0.22 }), tone({ wave: "sine", freq: f, dur: 0.02, env: [0.001, 1.4, 0, 0.6], vol: 0.12 })])
// Soft pad (strings/organ feel) for harmony underneath.
inst("pad", { wave: "triangle", env: [0.4, 0.3, 0.7, 0.8], vol: 0.06, vibrato: { rate: 4, depth: 0.08 } })

// Percussion: zabumba (deep drum, accent = open hit), triângulo, ganzá (shaker), wood block.
inst("zabumba", (_f, _d, acc) => [
  tone({ wave: "sine", freq: acc ? 105 : 120, to: 55, slide: 0.15, dur: 0.05, env: [0.001, 0.22, 0, 0.12], vol: acc ? 0.75 : 0.5 }),
  noise({ color: "brown", dur: 0.03, env: [0.001, 0.05, 0, 0.04], filter: { type: "lp", cutoff: 700 }, vol: 0.4 }),
])
inst("bacalhau", () => [noise({ dur: 0.01, env: [0.0005, 0.03, 0, 0.02], filter: { type: "bp", cutoff: 2500, q: 1.5 }, vol: 0.25 }), tone({ wave: "triangle", freq: 330, to: 260, dur: 0.02, env: [0.001, 0.03, 0, 0.02], vol: 0.15 })])
inst("triangulo", (_f, _d, acc) => tone({ wave: "fm", freq: 2650, fm: { ratio: 1.41, index: acc ? 2.5 : 1.2, decay: 0.05 }, dur: acc ? 0.06 : 0.015, env: [0.0005, acc ? 0.5 : 0.08, 0, acc ? 0.4 : 0.05], vol: acc ? 0.07 : 0.045 }))
inst("ganza", (_f, _d, acc) => noise({ dur: 0.03, env: [0.008, 0.03, 0, 0.03], filter: { type: "hp", cutoff: 5000 }, vol: acc ? 0.12 : 0.07 }))
inst("bloco", (_f, _d, acc) => toc(acc ? 900 : 760, { vol: 0.35 }))
