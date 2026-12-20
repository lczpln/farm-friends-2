// Weather (game-design.md 6a): loops whose volume the client drives from rain rate and wind speed, plus one-shots.

// Rain = a bed of filtered noise + many tiny drop transients scattered over the loop.
const gotinhas = (n, len, seed, o = {}) => espalhar(n, len, seed, (r, i) =>
  noise({ dur: 0.002 + r() * 0.004, env: [0, 0.006, 0, 0.01], filter: { type: "bp", cutoff: (o.lo ?? 2500) + r() * (o.span ?? 5000), q: 1.2 }, vol: (o.vol ?? 0.3) * (0.3 + r()), pan: r() * 1.6 - 0.8, seed: seed * 10 + i }))

sfx("chuva_fraca_loop", { dur: 12, loop: true, norm: -7 },
  noise({ color: "pink", dur: 12.5, env: [0.3, 0, 1, 0.3], filter: { type: "bp", cutoff: 4200, q: 0.5 }, vol: 0.25, tremolo: { rate: 0.13, depth: 0.2 } }),
  gotinhas(380, 12, 700, { vol: 0.35 }))
sfx("chuva_forte_loop", { dur: 12, loop: true, norm: -10 },
  noise({ color: "pink", dur: 12.5, env: [0.3, 0, 1, 0.3], filter: { type: "lp", cutoff: 7000 }, vol: 0.6, tremolo: { rate: 0.09, depth: 0.25 } }),
  noise({ color: "brown", dur: 12.5, env: [0.3, 0, 1, 0.3], filter: { type: "lp", cutoff: 400 }, vol: 0.35 }),
  gotinhas(1400, 12, 710, { vol: 0.3, lo: 1500 }))
// Under a roof: dull drumming on tiles, gutter trickle.
sfx("chuva_telhado_loop", { dur: 12, loop: true, norm: -15 },
  noise({ color: "brown", dur: 12.5, env: [0.3, 0, 1, 0.3], filter: { type: "lp", cutoff: 900 }, vol: 0.45 }),
  espalhar(700, 12, 720, (r, i) => tone({ wave: "sine", freq: 300 + r() * 500, to: 200, dur: 0.004, env: [0, 0.02, 0, 0.02], vol: 0.06 + r() * 0.12, pan: r() * 1.4 - 0.7 })),
  espalhar(40, 12, 721, (r) => bolha(700 + r() * 700, { up: 1.5, vol: 0.1, pan: 0.6 })))
sfx("gotas", { norm: -14, fx: [reverb({ size: 0.5, mix: 0.25 })] },
  espalhar(8, 2.5, 730, (r) => bolha(900 + r() * 1200, { up: 1.3 + r() * 0.4, vol: 0.4 + r() * 0.4, pan: r() * 1.2 - 0.6 })))

// Thunder: a crack (close only), then rolling low rumbles with a slow tremolo.
const ribombo = (len, seed, o = {}) => [
  noise({ color: "brown", dur: len, env: [o.attack ?? 0.05, len * 0.4, 0.4, len * 0.5], filter: { type: "lp", from: o.lp ?? 900, to: 120 }, tremolo: { rate: 3.5, depth: 0.5 }, vol: 1, seed }),
  noise({ color: "brown", dur: len * 0.7, env: [0.3, len * 0.3, 0.3, len * 0.4], filter: { type: "lp", cutoff: 250 }, tremolo: { rate: 1.7, depth: 0.6 }, vol: 0.8, seed: seed + 1 }),
]
sfx("trovao_perto", { norm: -8, fx: [reverb({ size: 0.9, damp: 0.6, mix: 0.3 }), limiter({ ceiling: 0.95 })] },
  noise({ dur: 0.08, env: [0.001, 0.06, 0.2, 0.08], filter: { type: "hp", cutoff: 1200 }, vol: 0.8, seed: 740 }),
  at(0.03, ribombo(3.2, 741, { attack: 0.01, lp: 2500 })))
sfx("trovao_longe", { norm: -11.5, fx: [reverb({ size: 0.9, damp: 0.7, mix: 0.35 })] }, ribombo(4, 750, { attack: 0.5, lp: 500 }))

// Wind: noise through a slowly moving band, gusts as slow tremolo; strong wind adds a whistle.
sfx("vento_fraco_loop", { dur: 16, loop: true, norm: -16 },
  noise({ color: "pink", dur: 16.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 700, q: 0.8 }, tremolo: { rate: 0.125, depth: 0.6 }, vol: 0.6 }),
  noise({ color: "pink", dur: 16.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 1500, q: 1.5 }, tremolo: { rate: 0.1875, depth: 0.8 }, vol: 0.25, pan: 0.4 }))
sfx("vento_forte_loop", { dur: 16, loop: true, norm: -9 },
  noise({ color: "pink", dur: 16.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 900, q: 0.7 }, tremolo: { rate: 0.1875, depth: 0.7 }, vol: 0.8 }),
  noise({ color: "brown", dur: 16.5, env: [0.4, 0, 1, 0.4], filter: { type: "lp", cutoff: 300 }, tremolo: { rate: 0.125, depth: 0.6 }, vol: 0.5 }),
  tone({ wave: "sine", freq: 820, dur: 16.5, env: [0.4, 0, 1, 0.4], vibrato: { rate: 0.25, depth: 2 }, tremolo: { rate: 0.1875, depth: 0.9 }, vol: 0.03, pan: -0.4 }),
  // leaves rattling in the gusts
  espalhar(160, 16, 760, (r) => noise({ dur: 0.01 + r() * 0.02, env: [0.003, 0.02, 0, 0.02], filter: { type: "hp", cutoff: 3500 + r() * 3000 }, vol: 0.05 + r() * 0.08, pan: r() * 1.6 - 0.8 })))

// Frogs after rain (#309): a night chorus while it rains and up to 2 h after. A few frogs, each croaking in its own
// slow rhythm with gaps, plus small peepers; loud enough to read as "after the rain", unlike the far canto_sapo.
const coaxo = (f, pan, seed) => [
  tone({ wave: "saw", freq: f, to: f * 0.92, dur: 0.14, env: [0.008, 0.04, 0.8, 0.04], tremolo: { rate: 32, depth: 0.95 }, filter: { type: "bp", cutoff: f * 5, q: 2.2 }, vol: 0.22, pan }),
  noise({ dur: 0.12, env: [0.008, 0.04, 0.6, 0.03], filter: { type: "bp", cutoff: f * 9, q: 3 }, tremolo: { rate: 32, depth: 0.9 }, vol: 0.05, pan, seed }),
]
const sapoRitmo = (f, pan, every, start, len, seed) => Array.from({ length: Math.floor((len - start) / every) }, (_, i) =>
  i % 5 === 4 ? [] : at(start + i * every + (i % 2) * 0.04, coaxo(f * (1 + ((i * 7) % 3) * 0.02), pan, seed + i)))
const pererequinha = (r, pan) => [0, 0.11].map((t) => at(t, tone({ wave: "sine", freq: 2600 + r() * 500, to: 3100 + r() * 400, dur: 0.05, env: [0.004, 0.02, 0.6, 0.02], vol: 0.06, pan })))
sfx("sapos_loop", { dur: 16, loop: true, norm: -14, fx: [reverb({ size: 0.7, damp: 0.6, mix: 0.3 })] },
  sapoRitmo(118, -0.5, 0.62, 0.1, 16, 900),
  sapoRitmo(142, 0.45, 0.83, 0.5, 16, 950),
  sapoRitmo(96, 0.1, 1.31, 1.2, 16, 990),
  espalhar(70, 16, 910, (r) => pererequinha(r, r() * 1.6 - 0.8)))

// A storm fells a big tree (#305): the trunk splits with a sharp crack and groans as it tips (about 1.2 s), then
// tronco_baque when it lands (played on the landing, so the two stay in step with the animation).
sfx("arvore_estala", { norm: -7, fx: [reverb({ size: 0.6, mix: 0.2 }), limiter({ ceiling: 0.9 })] },
  noise({ dur: 0.05, env: [0.0005, 0.04, 0, 0.03], filter: { type: "hp", cutoff: 900 }, vol: 0.9, seed: 960 }),
  espalhar(22, 0.35, 961, (r) => noise({ dur: 0.004 + r() * 0.01, env: [0.0005, 0.02, 0, 0.02], filter: { type: "bp", cutoff: 1200 + r() * 3000, q: 1.2 }, vol: 0.25 + r() * 0.45 })),
  at(0.02, baque(140, { body: 0.03, decay: 0.12, crack: 0.04, cutoff: 1500, vol: 0.7, seed: 962 })),
  at(0.18, rangido(78, 52, 1.0, { cutoff: 450, vol: 0.4 })),
  at(0.6, noise({ color: "pink", dur: 0.6, env: [0.15, 0.2, 0.7, 0.2], filter: { type: "bp", from: 1800, to: 4500, q: 0.6 }, vol: 0.4, seed: 963 })))
sfx("tronco_baque", { norm: -7, fx: [reverb({ size: 0.6, mix: 0.2 }), limiter({ ceiling: 0.9 })] },
  baque(55, { body: 0.12, decay: 0.4, slide: 0.22, crack: 0.09, cutoff: 550, color: "brown", noise: 1.5, vol: 1, seed: 970 }),
  at(0.06, baque(80, { body: 0.05, decay: 0.2, crack: 0.04, cutoff: 700, color: "brown", vol: 0.5, seed: 971 })),
  at(0.03, espalhar(10, 0.55, 972, (r) => noise({ dur: 0.01, env: [0.001, 0.03, 0, 0.02], filter: { type: "bp", cutoff: 2200 + r() * 2500, q: 1 }, vol: 0.1 + r() * 0.15 }))),
  at(0.05, noise({ color: "pink", dur: 0.5, env: [0.02, 0.25, 0.3, 0.25], filter: { type: "bp", from: 3500, to: 1500, q: 0.6 }, vol: 0.3, seed: 973 })))

// A step into a puddle (#309): a wetter, bigger splash than passo_agua, two sizes.
;[0, 1].forEach((i) => sfx("poca_pisar_" + (i + 1), { norm: -11 },
  noise({ color: "pink", dur: 0.1, env: [0.003, 0.1, 0.15, 0.08], filter: { type: "bp", from: 700 + i * 150, to: 3000, q: 0.7 }, vol: 0.6, seed: 980 + i }),
  at(0.02, bolha(320 + i * 60, { up: 1.9, vol: 0.45 })), at(0.06, bolha(540 + i * 80, { up: 1.6, vol: 0.3 })),
  at(0.09, espalhar(4, 0.12, 985 + i, (r) => bolha(900 + r() * 900, { up: 1.4, vol: 0.12 })))))
