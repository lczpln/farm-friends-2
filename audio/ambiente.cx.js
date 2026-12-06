// Ambience beds per biome, night and village (24 s loops). One-shots of birds, frogs, insects are scattered
// deterministically; the client may add extra one-shots (rooster at dawn, distant dog, hawk) on top.

const AMB = 24
const AR = () => reverb({ size: 0.7, damp: 0.6, mix: 0.25 })

// Bird calls (own, generic): sabiá-like phrase, bem-te-vi-like three notes, small twitter.
const canto = (r, pan) => {
  const f = 2200 + r() * 1300, kind = Math.floor(r() * 3)
  if (kind === 0) return [0, 0.16, 0.3].map((t, i) => at(t, piu(f * (1 + i * 0.12), f * (1.05 + i * 0.1), 0.1, { vib: 18, depth: 0.4, vol: 0.18, pan })))
  if (kind === 1) return [at(0, piu(f, f * 1.3, 0.08, { vol: 0.2, pan })), at(0.14, piu(f * 1.4, f * 1.2, 0.12, { vol: 0.2, pan })), at(0.32, piu(f * 1.25, f * 0.95, 0.22, { vib: 9, vol: 0.2, pan }))]
  return Array.from({ length: 5 + Math.floor(r() * 4) }, (_, i) => at(i * 0.06, piu(f * 1.5, f * 1.9, 0.035, { vol: 0.12, pan })))
}
const passaros = (n, seed) => espalhar(n, AMB, seed, (r) => canto(r, r() * 1.6 - 0.8))
// Water: river flow = several band-passed noises + bubbles.
const correnteza = (vol, seed) => [
  noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 900, q: 0.6 }, tremolo: { rate: 0.21, depth: 0.25 }, vol: vol }),
  noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 2600, q: 1 }, tremolo: { rate: 0.33, depth: 0.35 }, vol: vol * 0.4, pan: 0.3 }),
  espalhar(220, AMB, seed, (r) => bolha(350 + r() * 900, { up: 1.3 + r() * 0.6, vol: 0.04 + r() * 0.06, pan: r() * 1.4 - 0.7 })),
]
// Frogs: low croaks (pulsed band-passed saw).
const sapo = (r, pan) => tone({ wave: "saw", freq: 110 + r() * 60, dur: 0.18, env: [0.01, 0.05, 0.8, 0.05], tremolo: { rate: 28 + r() * 10, depth: 0.9 }, filter: { type: "bp", cutoff: 600, q: 2 }, vol: 0.2, pan })
// Crickets: short chirp bursts at ~4.5 kHz; cicada: a long buzzing swell.
const grilo = (f, pan, n = 3) => Array.from({ length: n }, (_, i) => at(i * 0.05, tone({ wave: "sine", freq: f, dur: 0.025, env: [0.003, 0.01, 0.8, 0.01], tremolo: { rate: 200, depth: 0.6 }, vol: 0.05, pan })))
const cigarra = (r, pan) => noise({ freq: 8000 + r() * 1500, dur: 3 + r() * 3, env: [1.2, 1, 0.8, 1.5], filter: { type: "bp", cutoff: 5500 + r() * 800, q: 4 }, tremolo: { rate: 60, depth: 0.5 }, vol: 0.12, pan })
const folhas = (vol, seed) => noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 2500, q: 0.6 }, tremolo: { rate: 0.0833, depth: 0.7 }, vol, seed })

sfx("amb_rio", { dur: AMB, loop: true, norm: -14, fx: [AR()] },
  correnteza(0.35, 800), passaros(14, 801),
  espalhar(10, AMB, 802, (r) => sapo(r, r() * 1.2 - 0.6)))
sfx("amb_mata", { dur: AMB, loop: true, norm: -14, fx: [AR()] },
  folhas(0.12, 810), passaros(34, 811),
  espalhar(3, AMB, 812, (r) => cigarra(r, r() * 1.2 - 0.6)),
  // a woodpecker-ish knock now and then
  espalhar(3, AMB - 1, 813, (r) => Array.from({ length: 6 }, (_, i) => at(i * 0.07, toc(700 + r() * 200, { vol: 0.25 })))))
sfx("amb_serra", { dur: AMB, loop: true, norm: -12, fx: [AR()] },
  noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 600, q: 0.7 }, tremolo: { rate: 0.0833, depth: 0.6 }, vol: 0.5 }),
  passaros(6, 821),
  // a hawk's high cry, far
  at(9, piu(2900, 2300, 0.7, { vib: 6, depth: 0.3, vol: 0.12, pan: -0.5 })), at(9.9, piu(2800, 2100, 0.5, { vol: 0.08, pan: -0.5 })))
sfx("amb_campo", { dur: AMB, loop: true, norm: -13, fx: [AR()] },
  folhas(0.1, 830),
  espalhar(5, AMB, 831, (r) => cigarra(r, r() * 1.4 - 0.7)),
  passaros(8, 832),
  // a seriema-like far call (own): a rising series
  at(15, Array.from({ length: 7 }, (_, i) => at(i * 0.18, piu(900 + i * 60, 1100 + i * 70, 0.12, { vol: 0.08, pan: 0.6 })))))
sfx("amb_noite", { dur: AMB, loop: true, norm: -13, fx: [AR()] },
  noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 400, q: 0.5 }, vol: 0.12 }),
  espalhar(90, AMB, 840, (r) => grilo(4300 + r() * 600, r() * 1.6 - 0.8, 2 + Math.floor(r() * 3))),
  espalhar(30, AMB, 841, (r) => sapo(r, r() * 1.4 - 0.7)),
  // owl: two soft low hoots
  at(11, tone({ wave: "sine", freq: 400, to: 370, dur: 0.25, env: [0.05, 0.1, 0.6, 0.15], vol: 0.08, pan: 0.5 })),
  at(11.5, tone({ wave: "sine", freq: 380, to: 330, dur: 0.45, env: [0.05, 0.1, 0.6, 0.25], vibrato: { rate: 5, depth: 0.2 }, vol: 0.07, pan: 0.5 })))
// Village: murmur of people (many soft vowel-ish voices), chickens, a distant church bell at the start.
sfx("amb_vila", { dur: AMB, loop: true, norm: -14, fx: [AR()] },
  espalhar(140, AMB, 850, (r, i) => voz(140 + r() * 120, 120 + r() * 140, 0.12 + r() * 0.25, { formant: 500 + r() * 700, formant2: 1500 + r() * 800, q: 2, env: [0.03, 0.05, 0.7, 0.05], vol: 0.025, breath: 0.4, pan: r() * 1.4 - 0.7, seed: 860 + i })),
  noise({ color: "brown", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "lp", cutoff: 500 }, vol: 0.15 }),
  at(2, [0, 1.4, 2.8].map((t) => at(t, sino("A4", { ratio: 2.4, index: 2.2, fmDecay: 0.4, dur: 0.05, decay: 2.5, release: 1.5, vol: 0.18, pan: -0.4 })))),
  at(16, play("galinha_2", { vol: 0.25, pan: 0.5 })), passaros(6, 851))
