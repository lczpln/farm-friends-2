// Dog, stealing, visits, animals. Animal voices are stylised (band-passed saws with a pitch contour), short and friendly.

const QUINTAL = () => reverb({ size: 0.45, damp: 0.5, mix: 0.15 })

// ---- dog -------------------------------------------------------------------------------
const latido = (f, o = {}) => [
  voz(f, f * 0.75, 0.09, { formant: o.formant ?? 1100, formant2: 2600, q: 1.4, env: [0.004, 0.06, 0.5, 0.05], vol: 0.8, breath: 0.4, seed: o.seed }),
  noise({ color: "pink", dur: 0.05, env: [0.002, 0.04, 0, 0.03], filter: { type: "bp", cutoff: 1500, q: 1 }, vol: 0.3, seed: o.seed }),
]
sfx("cachorro_late_1", { norm: -8, fx: [QUINTAL()] }, latido(340, { seed: 500 }), at(0.22, latido(320, { seed: 501 })))
sfx("cachorro_late_2", { norm: -8, fx: [QUINTAL()] }, latido(380, { seed: 502, formant: 1250 }), at(0.18, latido(360, { seed: 503 })), at(0.36, latido(350, { seed: 504 })))
sfx("cachorro_rosna", { norm: -11, fx: [QUINTAL()] },
  voz(95, 88, 1.0, { formant: 500, q: 2, env: [0.15, 0.2, 0.8, 0.2], vib: 21, depth: 0.8, vol: 0.8, breath: 0.6, seed: 505 }))
sfx("cachorro_feliz", { norm: -11, fx: [QUINTAL()] },
  voz(700, 1100, 0.12, { formant: 1600, env: [0.01, 0.05, 0.6, 0.04], vol: 0.6, seed: 506 }),
  at(0.18, voz(800, 1300, 0.1, { formant: 1700, env: [0.01, 0.05, 0.6, 0.04], vol: 0.6, seed: 507 })),
  at(0.36, noise({ color: "pink", dur: 0.25, env: [0.02, 0.1, 0.4, 0.1], filter: { type: "bp", cutoff: 900, q: 1.5 }, tremolo: { rate: 9, depth: 0.8 }, vol: 0.25 })))

// ---- stealing ----------------------------------------------------------------------------
// The ~3 s steal bar: a quiet tiptoe pizzicato in minor over a held tension. Loops while the bar fills.
sfx("roubo_loop", { dur: 1.6, loop: true, norm: -14 },
  ["A3", ".", "C4", ".", "B3", ".", "G#3", "."].map((n, i) => n === "." ? null : at(i * 0.2, corda(n, 0.1, { bright: 0.3, damp: 0.7, ring: 0.3, vol: 0.6 }))),
  tone({ wave: "triangle", freq: "E3", dur: 1.6, env: [0.2, 0, 1, 0.2], tremolo: { rate: 2.5, depth: 0.4 }, vol: 0.12 }))
sfx("roubo_ok", { norm: -10, fx: [QUINTAL()] },
  bolha(450, { up: 2, vol: 0.5 }), at(0.08, corda("E5", 0.08, { ring: 0.4, vol: 0.5 })), at(0.16, corda("A5", 0.1, { ring: 0.6, vol: 0.5 })))
// Caught red-handed: a short, clear (not scary) whistle + dropped items.
sfx("roubo_pego", { norm: -6, fx: [QUINTAL()] },
  tone({ wave: "sine", freq: 1900, to: 2400, slide: 0.1, dur: 0.18, env: [0.01, 0.05, 0.8, 0.04], vibrato: { rate: 28, depth: 0.5 }, vol: 0.5 }),
  at(0.22, tone({ wave: "sine", freq: 2400, to: 1600, slide: 0.2, dur: 0.25, env: [0.01, 0.05, 0.8, 0.08], vibrato: { rate: 28, depth: 0.5 }, vol: 0.5 })),
  at(0.5, espalhar(6, 0.35, 510, (r) => baque(180 + r() * 120, { body: 0.01, decay: 0.05, crack: 0.02, cutoff: 1500, vol: 0.3 + r() * 0.2 }))),
  at(0.55, ["E4", "D4", "C4", "B3"].map((n, i) => at(i * 0.09, corda(n, 0.1, { bright: 0.4, damp: 0.6, ring: 0.6, vol: 0.4 })))))
sfx("visita_chega", { norm: -10, fx: [QUINTAL()] }, toc(420, { vol: 1 }), at(0.16, toc(440, { vol: 0.9 })), at(0.4, sino("G6", { decay: 0.4, vol: 0.3 })), at(0.5, sino("C7", { decay: 0.6, vol: 0.3 })))
sfx("emote", { norm: -12 }, bolha(700, { up: 1.8, dur: 0.05, vol: 0.6 }), at(0.04, toc(1500, { vol: 0.4 })))
sfx("mutirao", { norm: -9, fx: [QUINTAL()] }, play("martelo_1"), at(0.15, play("martelo_2", { pitch: 2 })),
  at(0.35, [["C5", 0], ["E5", 0.08], ["G5", 0.16], ["C6", 0.24]].map(([n, t]) => at(t, corda(n, 0.15, { ring: 0.8, vol: 0.4 })))))

// ---- good luck powder (#359) ----------------------------------------------------------------
// Fairy dust thrown on a friend's plant (Lucas 2026-12-29: "varinha"): a quick celesta run up to a bright chord, then a
// light dust of glass falling off it. High, quick and many notes, where the wind chime is a few low slow bells.
{
  const AIR = () => [reverb({ size: 0.7, damp: 0.25, mix: 0.3 })]
  const RUN = ["G5", "B5", "D6", "E6", "G6", "B6", "D7", "E7", "G7"]
  const CHORD = ["G6", "B6", "D7", "G7"]
  const DUST = ["B8", "G8", "E8", "D8", "B7", "A7", "G7", "E7", "D7"]
  const celesta = (freq, vol, pan, ring) => [
    tone({ wave: "sine", freq, dur: 0.01, env: [0.001, ring, 0, ring * 0.6], vol, pan }),
    tone({ wave: "fm", freq, fm: { ratio: 4, index: 1.1, decay: 0.08 }, dur: 0.01, env: [0.001, ring * 0.4, 0, 0.1], vol: vol * 0.45, pan }),
  ]
  const glass = (freq, vol, pan, ring) => [
    tone({ wave: "sine", freq, dur: 0.004, env: [0.001, ring, 0, ring * 0.6], vol, pan }),
    tone({ wave: "fm", freq, fm: { ratio: 1.5, index: 0.9, decay: 0.05 }, dur: 0.004, env: [0.0005, ring * 0.35, 0, 0.05], vol: vol * 0.5, pan: -pan }),
  ]
  const r = rng(701)
  sfx("pozinho_sorte", { norm: -11, fx: AIR() },
    RUN.map((note, i) => at(i * 0.032, celesta(note, 0.2 + i * 0.02, i * 0.1 - 0.4, 0.22))),
    CHORD.map((note) => at(0.3, celesta(note, 0.24, 0, 0.6))),
    DUST.map((note, i) => at(0.4 + i * 0.065 + r() * 0.02, glass(note, 0.2 - i * 0.013, r() * 1.2 - 0.6, 0.22))))
  // The hand's soft swish, a sound of its own: it starts 170 ms before the powder leaves (client LUCK_THROW.swish).
  sfx("pozinho_vento", { norm: -14, fx: AIR() },
    noise({ color: "pink", dur: 0.13, env: [0.12, 0.02, 0.9, 0.12], filter: { type: "bp", from: 450, to: 2100, q: 0.9 }, vol: 0.6, pan: -0.2, seed: 710 }),
    at(0.1, noise({ color: "pink", dur: 0.05, env: [0.05, 0.05, 0.7, 0.2], filter: { type: "bp", from: 2100, to: 900, q: 0.8 }, vol: 0.42, pan: 0.2, seed: 711 })))
}

// ---- animals -------------------------------------------------------------------------------
sfx("galinha_1", { norm: -11, fx: [QUINTAL()] },
  [0, 0.12, 0.22].map((t, i) => at(t, voz(560 + i * 20, 520, 0.06, { formant: 1500, env: [0.005, 0.03, 0.6, 0.02], vol: 0.6, seed: 520 + i }))),
  at(0.38, voz(620, 900, 0.22, { formant: 1700, env: [0.01, 0.05, 0.7, 0.06], vib: 14, depth: 0.5, vol: 0.6, seed: 523 })))
sfx("galinha_2", { norm: -11, fx: [QUINTAL()] },
  [0, 0.1].map((t, i) => at(t, voz(600, 540, 0.05, { formant: 1500, env: [0.005, 0.03, 0.6, 0.02], vol: 0.6, seed: 525 + i }))))
sfx("pintinho", { norm: -14, fx: [QUINTAL()] }, [0, 0.14, 0.26].map((t, i) => at(t, piu(3100 + i * 150, 2500, 0.06, { vol: 0.5 }))))
sfx("galo", { norm: -7, fx: [reverb({ size: 0.7, damp: 0.5, mix: 0.25 })] },
  voz(500, 700, 0.12, { formant: 1300, env: [0.01, 0.05, 0.8, 0.03], vol: 0.6, seed: 530 }),
  at(0.15, voz(700, 760, 0.18, { formant: 1400, env: [0.01, 0.05, 0.8, 0.03], vol: 0.6, seed: 531 })),
  at(0.36, voz(820, 760, 0.55, { formant: 1500, env: [0.02, 0.1, 0.8, 0.08], vib: 7, depth: 0.25, vol: 0.65, seed: 532 })),
  at(0.95, voz(760, 420, 0.3, { formant: 1300, env: [0.01, 0.1, 0.7, 0.15], vol: 0.55, seed: 533 })))
sfx("vaca", { norm: -9, fx: [reverb({ size: 0.6, mix: 0.2 })] },
  voz(110, 135, 0.35, { formant: 480, formant2: 1100, env: [0.08, 0.1, 0.8, 0.1], vol: 0.8, breath: 0.25, seed: 540 }),
  at(0.4, voz(135, 95, 0.7, { formant: 650, formant2: 1300, env: [0.05, 0.2, 0.7, 0.3], vib: 4, depth: 0.2, vol: 0.8, breath: 0.25, seed: 541 })))
sfx("cabra", { norm: -10, fx: [QUINTAL()] }, voz(330, 300, 0.55, { formant: 1100, env: [0.02, 0.05, 0.8, 0.1], vib: 11, depth: 1.2, vol: 0.7, breath: 0.3, seed: 550 }))
sfx("ovelha", { norm: -10, fx: [QUINTAL()] }, voz(260, 240, 0.5, { formant: 800, formant2: 2000, env: [0.04, 0.05, 0.8, 0.12], vib: 8, depth: 0.7, vol: 0.7, breath: 0.25, seed: 560 }))
sfx("gato", { norm: -12, fx: [QUINTAL()] },
  voz(500, 760, 0.18, { formant: 1100, env: [0.03, 0.05, 0.8, 0.03], vol: 0.6, seed: 570 }),
  at(0.18, voz(760, 520, 0.3, { formant: 1500, env: [0.01, 0.1, 0.7, 0.12], vol: 0.6, seed: 571 })))
sfx("cavalo", { norm: -8, fx: [reverb({ size: 0.6, mix: 0.2 })] },
  voz(700, 1000, 0.15, { formant: 1600, env: [0.02, 0.05, 0.8, 0.02], vol: 0.6, seed: 580 }),
  at(0.15, voz(1000, 500, 0.7, { formant: 1400, env: [0.01, 0.1, 0.8, 0.15], vib: 13, depth: 1.5, vol: 0.6, seed: 581 })),
  at(0.95, noise({ color: "pink", dur: 0.3, env: [0.02, 0.1, 0.5, 0.15], filter: { type: "bp", cutoff: 700, q: 1 }, tremolo: { rate: 25, depth: 0.8 }, vol: 0.4 })))
// Bees: several detuned buzzing saws drifting.
sfx("abelhas_loop", { dur: 4, loop: true, norm: -16 },
  [0, 1, 2, 3].map((i) => tone({ wave: "saw", freq: 215 + i * 9, dur: 4.5, env: [0.3, 0, 1, 0.3], vibrato: { rate: 0.6 + i * 0.37, depth: 0.5 }, tremolo: { rate: 0.3 + i * 0.21, depth: 0.6 }, filter: { type: "bp", cutoff: 1300 + i * 200, q: 2 }, vol: 0.2, pan: i * 0.4 - 0.6 })))

// Patricia (#227) uses Tia's recorded vowels three semitones up. Two false starts, then "atchim!".
const patricia = (syllable, vol) => play("fala_tia_" + syllable, { pitch: 3, vol })
sfx("espirro", { norm: -11 },
  patricia(2, 0.45), at(0.177, patricia(2, 0.72)),
  at(0.265, noise({ color: "pink", dur: 0.13, env: [0.09, 0.03, 0.5, 0.025], filter: { type: "bp", from: 1150, to: 2700, q: 1 }, vol: 0.22, seed: 820 })),
  at(0.423, patricia(2, 1)),
  at(0.506, noise({ dur: 0.11, env: [0.002, 0.07, 0.32, 0.105], filter: { type: "bp", from: 5200, to: 1450, q: 1.1 }, vol: 0.42, seed: 821 })),
  at(0.565, patricia(4, 0.94)),
  at(0.64, voz(210, 148, 0.087, { formant: 410, env: [0.014, 0.05, 0.6, 0.075], vol: 0.28, seed: 822 })))
