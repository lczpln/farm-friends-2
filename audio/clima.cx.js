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
sfx("trovao_perto", { norm: -4, fx: [reverb({ size: 0.9, damp: 0.6, mix: 0.3 }), limiter({ ceiling: 0.95 })] },
  noise({ dur: 0.08, env: [0.001, 0.06, 0.2, 0.08], filter: { type: "hp", cutoff: 1200 }, vol: 0.8, seed: 740 }),
  at(0.03, ribombo(3.2, 741, { attack: 0.01, lp: 2500 })))
sfx("trovao_longe", { norm: -10, fx: [reverb({ size: 0.9, damp: 0.7, mix: 0.35 })] }, ribombo(4, 750, { attack: 0.5, lp: 500 }))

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
