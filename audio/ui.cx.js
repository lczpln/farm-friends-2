// UI and feedback: wood for taps, paper for panels, small bells for money and rewards.

const ROOM = () => reverb({ size: 0.3, damp: 0.5, mix: 0.12 })

sfx("ui_toque", { norm: -12 }, toc(1100))
sfx("ui_bolha", { norm: -12, fx: [ROOM()] },
  bolha(520, { up: 1.6, slide: 0.05, dur: 0.05, vol: 0.5 }),
  at(0.035, toc(1250, { vol: 0.6 })))
sfx("ui_confirmar", { norm: -12, fx: [ROOM()] }, toc(880), at(0.07, toc(1320)))
sfx("ui_voltar", { norm: -12, fx: [ROOM()] }, toc(1320), at(0.07, toc(880)))
sfx("ui_aba", { norm: -12 }, toc(980, { vol: 0.8 }))

// Paper: a quick swish of filtered noise (open rises, close falls).
const papel = (from, to, dur, seed) => noise({ color: "pink", dur, env: [0.01, dur * 0.6, 0.3, 0.05], filter: { type: "bp", from, to, q: 0.9 }, seed })
sfx("ui_abrir", { norm: -12 }, papel(1200, 4200, 0.14, 3), at(0.1, papel(3000, 2000, 0.05, 4)), at(0.12, toc(1400, { vol: 0.4 })))
sfx("ui_fechar", { norm: -12 }, papel(4000, 1300, 0.12, 5), at(0.1, toc(900, { vol: 0.5 })))

// Denied: two low wooden knocks, a little dull, falling.
sfx("ui_negado", { norm: -12 }, toc(420, { vol: 1 }), at(0.09, toc(330, { vol: 0.9 })),
  tone({ wave: "triangle", freq: 220, to: 180, dur: 0.12, env: [0.003, 0.08, 0.3, 0.06], vol: 0.25 }))

sfx("notificacao", { norm: -11, fx: [reverb({ size: 0.4, mix: 0.2 })] },
  sino("E6", { decay: 0.35, vol: 0.6 }), at(0.11, sino("B6", { decay: 0.5, vol: 0.5 })))

// Money: one coin; a sale is a cascade of coins; a purchase is coins going out (down).
sfx("moeda", { norm: -11, fx: [ROOM()] },
  sino("B6", { ratio: 2.76, index: 1.8, decay: 0.12, vol: 0.6 }),
  at(0.05, sino("E7", { ratio: 2.76, index: 1.4, decay: 0.3, vol: 0.5 })))
sfx("venda", { norm: -9, fx: [ROOM()] },
  espalhar(7, 0.32, 11, (r, i) => sino(["B6", "D7", "E7", "G7"][i % 4], { ratio: 2.76, index: 1.6, decay: 0.12 + r() * 0.1, vol: 0.35 + r() * 0.2, pan: r() * 0.6 - 0.3 })),
  at(0.36, sino("B7", { ratio: 2.76, index: 1.2, decay: 0.45, vol: 0.45 })))
sfx("compra", { norm: -11, fx: [ROOM()] },
  sino("E7", { ratio: 2.76, decay: 0.1, vol: 0.5 }), at(0.07, sino("B6", { ratio: 2.76, decay: 0.12, vol: 0.45 })),
  at(0.12, toc(700, { vol: 0.6 })))

sfx("item_pegar", { norm: -11, fx: [ROOM()] },
  bolha(600, { up: 2, slide: 0.06, dur: 0.06, vol: 0.55 }), at(0.05, sino("A6", { decay: 0.18, vol: 0.35 })))
sfx("inventario_cheio", { norm: -11 }, toc(500), at(0.08, toc(500)), at(0.16, toc(400)))
// Low energy: a slow tired sigh down, soft.
sfx("energia_baixa", { norm: -11, fx: [reverb({ size: 0.4, mix: 0.2 })] },
  tone({ wave: "triangle", freq: "E5", to: "A4", slide: 0.4, dur: 0.4, env: [0.02, 0.2, 0.5, 0.2], vibrato: { rate: 6, depth: 0.15 } }),
  at(0.18, tone({ wave: "sine", freq: "C5", to: "F4", slide: 0.4, dur: 0.35, env: [0.02, 0.2, 0.4, 0.2], vol: 0.6 })))

// Letter in the mailbox: the metal flap + paper.
sfx("carta", { norm: -11, fx: [ROOM()] },
  tone({ wave: "fm", freq: 640, fm: { ratio: 1.7, index: 3, decay: 0.05 }, dur: 0.02, env: [0.001, 0.12, 0, 0.1], vol: 0.5 }),
  at(0.12, papel(2000, 3500, 0.1, 21)), at(0.25, sino("G6", { decay: 0.3, vol: 0.3 })), at(0.34, sino("D7", { decay: 0.4, vol: 0.3 })))
sfx("pagina_caderno", { norm: -11, fx: [reverb({ size: 0.5, mix: 0.22 })] },
  papel(1500, 3800, 0.22, 31), at(0.15, papel(3800, 2200, 0.12, 32)),
  at(0.2, [["C6", 0], ["E6", 0.08], ["G6", 0.16], ["C7", 0.26]].map(([n, t]) => at(t, sino(n, { ratio: 4, index: 1, decay: 0.5, vol: 0.22 })))))

// Dialogue blips: one wooden/plucked voice per NPC, at their pitch. Play every 2-3 letters with a small random pitch.
const fala = (name, freq, timbre) => sfx(name, { norm: -14 }, timbre(freq))
fala("fala_tio", 196, (f) => [corda(f, 0.05, { bright: 0.4, damp: 0.6, ring: 0.15, vol: 0.9 }), toc(f * 2, { vol: 0.3 })])    // Tio Cedinho: low, warm
fala("fala_tia", 440, (f) => [corda(f, 0.04, { bright: 0.6, damp: 0.5, ring: 0.12, vol: 0.8 }), toc(f * 1.5, { vol: 0.3 })]) // Tia Lurdinha: brighter
fala("fala_mane", 247, (f) => toc(f * 1.6, { vol: 1 }))                                                                       // Mané: woody knock
fala("fala_zeca", 165, (f) => [bolha(f * 1.5, { up: 1.4, vol: 0.5 }), toc(f * 2.2, { vol: 0.4 })])                           // Seu Zeca: watery, grumpy-low
fala("fala_ferreiro", 147, (f) => [toc(f * 2, { vol: 0.6 }), tone({ wave: "fm", freq: f * 4, fm: { ratio: 1.4, index: 1.5, decay: 0.03 }, dur: 0.01, env: [0.0005, 0.05, 0, 0.04], vol: 0.2 })])
fala("fala_feirante", 349, (f) => [corda(f, 0.04, { bright: 0.8, damp: 0.35, ring: 0.1, vol: 0.8 })])

// ---- jingles (short songs) --------------------------------------------------------------

song("jingle_nivel", { bpm: 132, loop: false, vol: 0.75, fx: [reverb({ size: 0.45, mix: 0.18 }), limiter({ ceiling: 0.9 })] },
  track("viola", "G4 B4 D5 G5 . D5 G5 - B5 - - - - - - -"),
  track("violao", "G3+D4+G4 . . . . . . . G3+B3+D4+G4! - - - - - - -"),
  track("pifano", ". . . . . . . . D6 - - - - - - -", { vol: 0.8 }),
  track("triangulo", ". . . . . . . . X . . . . . . ."))
song("jingle_missao", { bpm: 120, loop: false, vol: 0.75, fx: [reverb({ size: 0.45, mix: 0.18 }), limiter({ ceiling: 0.9 })] },
  track("viola", "C5 E5 G5 . E5 . C6 - - - - -"),
  track("baixo", "C3 . . . G2 . C3 - - - - -"),
  track("zabumba", "X . . . x . X . . . . ."))
song("jingle_conserto", { bpm: 120, loop: false, vol: 0.75, fx: [reverb({ size: 0.5, mix: 0.2 }), limiter({ ceiling: 0.9 })] },
  track("bloco", "x . x . X . . . . . . ."),
  track("viola", ". . . . F4 A4 C5 F5 - - - -"),
  track("violao", ". . . . . . . . F3+C4+F4+A4 - - -"))
song("jingle_capitulo", { bpm: 84, loop: false, vol: 0.75, fx: [reverb({ size: 0.7, mix: 0.3 }), limiter({ ceiling: 0.9 })] },
  track("pifano", "A4 - C5 - E5 - - - D5 - C5 - D5 - - - E5 - - - - - - -"),
  track("violao", "A2+E3+A3+C4 - - - - - - - F2+C3+F3+A3 - - - - - - - E2+B2+E3+G#3 - - - - - - -"),
  track("pad", "A3+C4+E4 - - - - - - - F3+A3+C4 - - - - - - - E3+G#3+B3 - - - - - - -"))
