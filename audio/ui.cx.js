// UI and feedback: wood for taps, paper for panels, small bells for money and rewards.

const ROOM = () => reverb({ size: 0.3, damp: 0.5, mix: 0.12 })

// Ana greets a cousin with a quick rising chirp. Her speech reuses Tia's syllables at +3 semitones.
sfx("ui_ana", { norm: -12 }, bolha(990, { up: 1.5, slide: 0.04, dur: 0.055, vol: 0.5 }))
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

// Character screen: clothes or a colour changed = a muffled wooden tap, low and round, about 8 dB under the cloth
// swish it replaced (Lucas 2026-12-24: that one was loud and tiring when tapped many times in a row);
// the dice = a small wooden die tumbling on paper, its knocks closing up and fading.
sfx("ui_tecido", { norm: -19.5 },
  tone({ wave: "sine", freq: 660, to: 550, slide: 0.05, dur: 0.01, env: [0.002, 0.05, 0, 0.03] }),
  noise({ color: "pink", dur: 0.008, env: [0.001, 0.015, 0, 0.01], filter: { type: "bp", cutoff: 1500, q: 1 }, vol: 0.18, seed: 3 }))
sfx("ui_dado", { norm: -12, fx: [ROOM()] },
  [[0, 1500, 0.9], [0.09, 1250, 0.75], [0.16, 1420, 0.6], [0.21, 1300, 0.45], [0.245, 1380, 0.3], [0.27, 1330, 0.2]]
    .map(([t, f, v]) => at(t, toc(f, { vol: v }))),
  papel(1800, 2600, 0.25, 43))

// The biome draw at farm creation (#710): one soft knock per biome that goes by, lower and quieter than a tap. The
// client lowers it a little at each step, so the last ones feel heavier.
sfx("ui_sorteio", { norm: -16 }, toc(760, { seed: 710 }))

// The quill writing the farm's name on the deed (#710): one dry scratch per letter, up strokes lighter than down ones.
const risco = (from, to, dur, seed) => noise({ color: "pink", dur, env: [0.012, dur * 0.45, 0.35, 0.03], filter: { type: "bp", from, to, q: 1.4 }, seed })
sfx("pena_risca_1", { norm: -20 }, risco(2600, 3900, 0.07, 71))
sfx("pena_risca_2", { norm: -20 }, risco(3700, 2500, 0.09, 72))
sfx("pena_risca_3", { norm: -21 }, risco(2900, 3400, 0.055, 73))

// The hand stamp slams on the deed's wax (#710): the table's low thump, the wooden handle's knock, the slap on the paper
// and, as the stamp comes off, the soft tack of the wax letting go.
sfx("lacre_carimba", { norm: -7 },
  baque(92, { drop: 0.5, slide: 0.07, body: 0.06, decay: 0.16, crack: 0.025, cutoff: 1500, noise: 0.9, seed: 81 }),
  toc(310, { vol: 0.5, seed: 82 }),
  papel(900, 2600, 0.06, 83),
  at(0.24, noise({ color: "pink", dur: 0.05, env: [0.01, 0.03, 0.2, 0.03], filter: { type: "bp", from: 700, to: 1900, q: 3 }, vol: 0.16, seed: 84 })))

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
// XP lands in the Nível medal: a tiny rising sparkle, softer than a coin (it comes after every harvest).
sfx("xp_ganho", { norm: -15, fx: [ROOM()] },
  sino("E7", { ratio: 4, index: 1, decay: 0.08, vol: 0.5 }), at(0.045, sino("B7", { ratio: 4, index: 1, decay: 0.2, vol: 0.4 })))
// The loading hen reaches the end of her straw: a content little "có-có" and a soft bell (the map is ready).
sfx("carregado", { norm: -14, fx: [ROOM()] },
  [0, 0.09].map((t, i) => at(t, voz(600 - i * 30, 560 - i * 30, 0.045, { formant: 1500, env: [0.005, 0.025, 0.6, 0.02], vol: 0.6, seed: 61 + i }))),
  at(0.2, sino("G6", { ratio: 3.5, index: 1.2, decay: 0.35, vol: 0.35 })))
// The Bolsa: a tool or seed out into the hand = a leather/cloth rustle rising, then a light metal clink; back in =
// the rustle falling and the flap's soft pat (both ~150 ms).
const couro = (from, to, dur, seed) => noise({ color: "brown", dur, env: [0.012, dur * 0.6, 0.35, 0.04], filter: { type: "bp", from, to, q: 1.1 }, seed })
sfx("tirar_bolsa", { norm: -12, fx: [ROOM()] },
  couro(450, 1300, 0.1, 71), noise({ color: "pink", dur: 0.08, env: [0.01, 0.05, 0.2, 0.03], filter: { type: "bp", from: 2000, to: 3400, q: 1 }, vol: 0.25, seed: 72 }),
  at(0.09, tone({ wave: "fm", freq: 2350, fm: { ratio: 2.76, index: 1.6, decay: 0.02 }, dur: 0.006, env: [0.0005, 0.07, 0, 0.05], vol: 0.1 })))
sfx("guardar_bolsa", { norm: -12, fx: [ROOM()] },
  couro(1200, 420, 0.11, 73),
  at(0.1, baque(170, { body: 0.012, decay: 0.05, crack: 0.012, cutoff: 900, color: "brown", noise: 0.8, vol: 0.6, seed: 74 })))
sfx("inventario_cheio", { norm: -11 }, toc(500), at(0.08, toc(500)), at(0.16, toc(400)))
// Low energy: a slow tired sigh down, soft.
sfx("energia_baixa", { norm: -11, fx: [reverb({ size: 0.4, mix: 0.2 })] },
  tone({ wave: "triangle", freq: "E5", to: "A4", slide: 0.4, dur: 0.4, env: [0.02, 0.2, 0.5, 0.2], vibrato: { rate: 6, depth: 0.15 } }),
  at(0.18, tone({ wave: "sine", freq: "C5", to: "F4", slide: 0.4, dur: 0.35, env: [0.02, 0.2, 0.4, 0.2], vol: 0.6 })))

// Letter in the mailbox: the metal flap + paper.
sfx("carta", { norm: -11, fx: [ROOM()] },
  tone({ wave: "fm", freq: 640, fm: { ratio: 1.7, index: 3, decay: 0.05 }, dur: 0.02, env: [0.001, 0.12, 0, 0.1], vol: 0.5 }),
  at(0.12, papel(2000, 3500, 0.1, 21)), at(0.25, sino("G6", { decay: 0.3, vol: 0.3 })), at(0.34, sino("D7", { decay: 0.4, vol: 0.3 })))

// The seed's facts in a shop sheet: a strip of the paper tears from right to left, 0.55 s, in step with the picture:
// a jerk at 0 ms, another at 120 ms, then the long pull from 260 to 480 ms, settled by 550. It opens many times: soft and dry.
/** Paper fibres giving way: many tiny snaps scattered over `dur`, their colour going `from` to `to`, `level` shaping them. */
const fibras = (n, dur, from, to, seed, level) => {
  const r = rng(seed)
  return Array.from({ length: n }, (_, i) => {
    const p = (i + r()) / n
    return at(p * dur, noise({ color: "pink", dur: 0.002, env: [0.0005, 0.004 + r() * 0.007, 0, 0.004],
      filter: { type: "bp", cutoff: (from + (to - from) * p) * (0.75 + r() * 0.5), q: 1.4 }, vol: (0.35 + r() * 0.65) * level(p), seed: seed * 100 + i }))
  })
}
const puxao = (dur, from, seed, vol) => [
  noise({ color: "pink", dur: dur * 0.45, env: [0.001, dur * 0.5, 0.15, dur * 0.3], filter: { type: "bp", from, to: from * 1.25, q: 0.8 }, vol: vol * 0.55, seed }),
  fibras(Math.round(dur * 190), dur, from * 1.1, from * 1.5, seed + 1, (p) => vol * (1.5 - p)),
]
const RASGOS = [{ id: 1, grave: 1500, seed: 301 }, { id: 2, grave: 1350, seed: 331 }, { id: 3, grave: 1680, seed: 361 }]
for (const { id, grave, seed } of RASGOS)
  sfx(`papel_rasga_${id}`, { norm: -15, fx: [drive({ amount: 6 }), filter({ type: "lp", cutoff: 6500 })] },
    puxao(0.07, grave, seed, 0.75),
    at(0.12, puxao(0.095, grave * 1.08, seed + 5, 0.85)),
    at(0.26,
      noise({ color: "pink", dur: 0.19, env: [0.012, 0.08, 0.75, 0.035], filter: { type: "bp", from: grave, to: grave * 1.8, q: 0.8 }, vol: 0.5, seed: seed + 10 }),
      fibras(44, 0.22, grave * 1.1, grave * 2, seed + 11, (p) => 0.7 + 0.4 * p)),
    // The freed strip flutters: three light flaps, each fainter.
    [0.485, 0.507, 0.527].map((t, i) => at(t, noise({ color: "pink", dur: 0.003, env: [0.002, 0.01, 0, 0.006], filter: { type: "bp", cutoff: grave * 0.8, q: 0.9 }, vol: 0.4 - i * 0.11, seed: seed + 20 + i }))))
// The strip unrolls back: a soft brush of paper, then it lies flat with a light pat at 230 ms.
sfx("papel_volta", { norm: -19 },
  noise({ color: "pink", dur: 0.17, env: [0.05, 0.08, 0.6, 0.05], filter: { type: "bp", from: 2300, to: 1200, q: 0.8 }, vol: 0.8, seed: 391 }),
  at(0.23, noise({ color: "pink", dur: 0.014, env: [0.002, 0.02, 0, 0.01], filter: { type: "lp", cutoff: 1100 }, vol: 0.4, seed: 392 }),
    tone({ wave: "sine", freq: 210, to: 150, slide: 0.02, dur: 0.014, env: [0.002, 0.018, 0, 0.008], vol: 0.13 })))
sfx("pagina_caderno", { norm: -11, fx: [reverb({ size: 0.5, mix: 0.22 })] },
  papel(1500, 3800, 0.22, 31), at(0.15, papel(3800, 2200, 0.12, 32)),
  at(0.2, [["C6", 0], ["E6", 0.08], ["G6", 0.16], ["C7", 0.26]].map(([n, t]) => at(t, sino(n, { ratio: 4, index: 1, decay: 0.5, vol: 0.22 })))))

// Dialogue voices: an invented language (Lucas, 2026-12-06), built from Lucas's own voice, as voiced-gibberish
// games do. audio/voz/lucas2.wav holds "mmm aaa eee iii ooo uuu la na ba" (f0 about 90 Hz). Each syllable is a slice
// of one of them (consonant syllables keep their onset), repitched to the NPC's voice; slices overlap (legato).
// The client plays a random syllable (fala_<npc>_1..9) every 2-3 letters, shifts each WORD's pitch a little
// (declining over the line, rising on "?"), and leaves a short gap between words (see demo-falas.cx.js).
const VOZ = "voz/lucas2.wav", VOZ_ROOT = 90
// [start, length] of each recorded sound; onset: true keeps the consonant at the start of the slice.
const GRAVADAS = [
  { id: "ma", m: [0.97, 0.4], v: [1.93, 0.3] }, { id: "a", v: [1.93, 0.3] }, { id: "e", v: [2.98, 0.34] },
  { id: "i", v: [4.14, 0.32] }, { id: "o", v: [5.54, 0.3] }, { id: "u", v: [6.64, 0.26] },
  { id: "la", v: [7.81, 0.5], onset: true }, { id: "na", v: [8.79, 0.6], onset: true }, { id: "ba", v: [10.5, 0.4], onset: true },
]
const LIMPA = { type: "hp", cutoff: 55, q: 0.7 }    // the phone's rumble
const silaba = (g, o, k) => {
  const fatia = (start, dur, env, vol = 1) => sample(VOZ, { root: VOZ_ROOT, freq: o.f, start, dur, env, filter: LIMPA, vol })
  const env = [0.015, 0.02, 0.9, 0.045]
  if (g.onset) return fatia(g.v[0], o.dur + 0.04, [0.006, 0.02, 0.9, 0.045])
  const off = (k * 0.041) % Math.max(0.01, g.v[1] - o.dur)
  if (g.m) return [fatia(g.m[0] + ((k * 0.07) % (g.m[1] - 0.06)), 0.045, [0.01, 0.01, 0.9, 0.025], 0.9), at(0.035, fatia(g.v[0] + off, o.dur, env))]
  return fatia(g.v[0] + off, o.dur, env)
}
const VOZES = {
  tio: { f: 80, dur: 0.085 },         // Tio Cedinho: lower, unhurried
  tia: { f: 128, dur: 0.07 },         // Tia Lurdinha: higher, quick
  ferreiro: { f: 67, dur: 0.085 },    // blacksmith: deepest
  feirante: { f: 112, dur: 0.065 },   // fair vendor: fast
}
for (const [npc, o] of Object.entries(VOZES))
  GRAVADAS.forEach((g, i) => sfx(`fala_${npc}_${i + 1}`, { norm: -13 }, silaba(g, o, i + npc.length)))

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

// The drawn biome lands (#710): "tcha-ram" on the viola, a short brush of the high strings and then the whole chord let
// ring over the violão's low strings, with one touch of triangle. G major, the entry theme's key, as it sounds over it.
// Not a song: a strum needs its strings a few ms apart.
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12)
const dupla = (midi, dur, o) => [
  corda(hz(midi), dur, { bright: o.bright, damp: 0.42, ring: o.ring, release: o.release, vol: 0.32 * o.vol, pan: -0.1 }),
  corda(hz(midi) * 1.004, dur, { bright: o.bright - 0.1, damp: 0.46, ring: o.ring, release: o.release, vol: 0.22 * o.vol, pan: 0.15 }),
]
const rasgueado = (midis, gap, make) => midis.map((midi, i) => at(i * gap, make(midi)))
sfx("jingle_sitio", { vol: 1.5, fx: [reverb({ size: 0.45, mix: 0.16 }), limiter({ ceiling: 0.6 })] },
  rasgueado([74, 71, 67], 0.012, (m) => dupla(m, 0.05, { bright: 0.5, ring: 0.6, release: 0.05, vol: 0.7 })),
  at(0.13,
    rasgueado([43, 50, 55], 0.017, (m) => corda(hz(m), 0.75, { bright: 0.42, damp: 0.6, ring: 2.6, release: 0.4, vol: 0.5 })),
    at(0.05, rasgueado([59, 62, 67, 71], 0.017, (m) => dupla(m, 0.7, { bright: 0.58, ring: 2.6, release: 0.4, vol: 1.1 }))),
    at(0.12, tone({ wave: "fm", freq: 2650, fm: { ratio: 1.41, index: 1.2, decay: 0.05 }, dur: 0.03, env: [0.0005, 0.4, 0, 0.3], vol: 0.05 }))))

// The last knock of the hammer and a rising chime for a finished building or machine (#240).
sfx("obra_pronta", { norm: -10 },
  play("martelo_1"),
  at(0.14, sino("G5", { index: 1.1, decay: 0.2, vol: 0.26 })),
  at(0.26, sino("C6", { index: 1.3, decay: 0.45, release: 0.42, vol: 0.31 })))

// The unlock seal lands on paper with one light chime.
sfx("selo", { norm: -12 },
  papel(1150, 3550, 0.075, 2794), at(0.05, toc(530, { vol: 0.55, seed: 2795 })),
  at(0.085, sino(1320, { index: 0.7, dur: 0.065, decay: 0.16, release: 0.19, vol: 0.32 })))
