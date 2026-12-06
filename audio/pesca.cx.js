// Fishing minigame, Aim variant (game-design.md section 8): cast, wait, bite, fight, result.

const RIO = () => reverb({ size: 0.55, damp: 0.5, mix: 0.18 })
const respingo = (o = {}) => [
  noise({ color: "pink", dur: o.dur ?? 0.15, env: [0.002, 0.1, 0.2, o.tail ?? 0.15], filter: { type: "bp", from: o.from ?? 2500, to: o.to ?? 900, q: 0.7 }, vol: o.vol ?? 0.6, seed: o.seed }),
  espalhar(o.drops ?? 6, (o.dur ?? 0.15) + 0.2, (o.seed ?? 0) + 1, (r) => bolha(500 + r() * 900, { up: 1.6, vol: 0.12 + r() * 0.15, pan: r() * 0.6 - 0.3 })),
]

// Charging: a rising whistle of the rod bending; the client stops it on release (1.2 s = full power).
sfx("pesca_carregar", { norm: -14 },
  tone({ wave: "sine", freq: "C4", to: "C6", slide: 1.2, dur: 1.2, env: [0.05, 0.1, 0.8, 0.05], tremolo: { rate: 12, depth: 0.25 }, vol: 0.4 }),
  noise({ color: "pink", dur: 1.2, env: [0.2, 0.1, 0.6, 0.05], filter: { type: "bp", from: 600, to: 2400, q: 2 }, vol: 0.15 }))
sfx("pesca_lancar", { norm: -9, fx: [RIO()] },
  noise({ dur: 0.25, env: [0.04, 0.12, 0.3, 0.06], filter: { type: "bp", from: 800, to: 3500, q: 1.2 }, vol: 0.7, seed: 600 }),
  at(0.12, noise({ freq: 9000, dur: 0.5, env: [0.01, 0.2, 0.4, 0.15], filter: { type: "hp", from: 6000, to: 3000 }, vol: 0.15, seed: 601 })),
  at(0.12, tone({ wave: "triangle", freq: 1800, to: 900, slide: 0.5, dur: 0.5, env: [0.01, 0.2, 0.3, 0.1], vol: 0.05 })))
sfx("boia_cai", { norm: -9, fx: [RIO()] },
  bolha(240, { up: 2.6, slide: 0.06, dur: 0.06, vol: 0.9 }), at(0.01, respingo({ dur: 0.08, vol: 0.4, drops: 4, seed: 610 })))
sfx("boia_belisca", { norm: -15, fx: [RIO()] }, bolha(520, { up: 1.5, vol: 0.6 }), at(0.07, bolha(640, { up: 1.4, vol: 0.4 })))
// The bite: a clear "plunk" + a short bright call to act now (the "!").
sfx("pesca_fisgou", { norm: -5, fx: [RIO()] },
  bolha(180, { up: 3, slide: 0.05, dur: 0.05, vol: 1 }),
  at(0.03, [["E6", 0], ["B6", 0.07]].map(([n, t]) => at(t, sino(n, { ratio: 2, index: 1.5, decay: 0.2, vol: 0.5 })))),
  at(0.02, respingo({ dur: 0.1, vol: 0.4, drops: 5, seed: 620 })))
// Fight: the reel's ratchet (16 clicks per second); the client sets its rate from the catch bar.
sfx("carretilha_loop", { dur: 1, loop: true, norm: -14 },
  Array.from({ length: 16 }, (_, i) => at(i / 16, [
    noise({ dur: 0.004, env: [0.0005, 0.008, 0, 0.006], filter: { type: "bp", cutoff: 4200 + (i % 2) * 400, q: 3 }, vol: 0.6, seed: 630 + i }),
    tone({ wave: "triangle", freq: 1100, dur: 0.003, env: [0.0005, 0.01, 0, 0.005], vol: 0.12 }),
  ])))
// Line strains: a taut wire singing, wobbling; the client follows the drain with its volume.
sfx("linha_tensao_loop", { dur: 2, loop: true, norm: -15 },
  tone({ wave: "saw", freq: 620, dur: 2.4, env: [0.2, 0, 1, 0.2], vibrato: { rate: 9, depth: 0.35 }, filter: { type: "bp", cutoff: 1800, q: 4 }, vol: 0.35 }),
  tone({ wave: "sine", freq: 1240, dur: 2.4, env: [0.2, 0, 1, 0.2], tremolo: { rate: 3.5, depth: 0.5 }, vol: 0.12 }),
  noise({ color: "pink", dur: 2.4, env: [0.2, 0, 1, 0.2], filter: { type: "bp", cutoff: 3000, q: 3 }, vol: 0.06 }))
sfx("peixe_pula", { norm: -8, fx: [RIO()] }, respingo({ dur: 0.12, vol: 0.6, drops: 5, seed: 640 }), at(0.35, respingo({ dur: 0.22, from: 3000, to: 700, vol: 0.8, drops: 9, seed: 645 })),
  at(0.36, bolha(160, { up: 2.2, vol: 0.5 })))
// Escaped: the line snaps (a pinged wire) and a sad little fall.
sfx("peixe_escapou", { norm: -8, fx: [RIO()] },
  tone({ wave: "fm", freq: 1600, fm: { ratio: 1.5, index: 2.5, decay: 0.02 }, dur: 0.01, env: [0.0005, 0.25, 0, 0.15], vol: 0.4 }),
  noise({ dur: 0.03, env: [0.0005, 0.03, 0, 0.02], filter: { type: "hp", cutoff: 3000 }, vol: 0.5 }),
  at(0.25, ["G4", "F#4", "F4", "E4"].map((n, i) => at(i * 0.12, corda(n, 0.12, { bright: 0.35, damp: 0.6, ring: 0.6, vol: 0.45 })))))
sfx("pesca_pegou", { norm: -7, fx: [RIO()] },
  respingo({ dur: 0.1, vol: 0.4, drops: 4, seed: 650 }),
  at(0.12, [["C5", 0], ["E5", 0.08], ["G5", 0.16], ["C6", 0.26]].map(([n, t]) => at(t, [corda(n, 0.2, { bright: 0.7, damp: 0.38, ring: 1.2, vol: 0.5 }), corda(n, 0.2, { bright: 0.5, damp: 0.42, ring: 1, vol: 0.3, pan: 0.2 })]))),
  at(0.4, sino("G6", { decay: 0.5, vol: 0.25 })))
song("jingle_peixe_grande", { bpm: 140, loop: false, norm: -4, fx: [RIO(), limiter({ ceiling: 0.95 })] },
  track("viola", "C5 E5 G5 C6 . G5 C6 E6 - - - - - - - -"),
  track("violao", "C3+G3+C4+E4 . . . . . . . F3+A3+C4+F4 - - - C3+G3+C4+E4! - - -"),
  track("pifano", ". . . . . . . . G6 - - - - - - -", { vol: 0.8 }),
  track("zabumba", "X . . x . . x . X . . . X . . ."),
  track("triangulo", "x x X x x x X x X . . . . . . ."))
