// Background music: own melodies with Brazilian country colours (viola caipira, sanfona, pífano, zabumba,
// triângulo). Everything loops; each piece is light enough to play for a long time.

// ---- helpers ---------------------------------------------------------------------------
const notas = (c, o) => chord(c, o).split("+")
const raiz = (c, o) => notas(c, o)[0]
const quinta = (c, o) => notas(c, o)[2]
const J = (bars) => bars.join(" | ")
/** 8th-note bar (8 tokens) -> 16th steps (16 tokens). */
const e16 = (s) => s.split(/\s+/).filter(Boolean).map((t) => (t === "|" ? "|" : t === "." ? ". ." : t === "-" ? "- -" : t + " -")).join(" ")
/** Repeat a one-bar pattern under every chord, built by f(chord). */
const porAcorde = (prog, f) => J(prog.map(f))
/** Arpeggio (ponteio) over a chord in 8ths: root, 5th, octave, 3rd... */
const ponteio = (c, o) => { const [r, t, f] = notas(c, o); const up = (n) => n.replace(/\d$/, (d) => String(+d + 1)); return [r, f, up(r), t, f, up(r), t, f].join(" ") }
const MUSIC_FX = (mix = 0.2) => [reverb({ size: 0.55, damp: 0.5, mix }), limiter({ ceiling: 0.89 })]

// ---- tema: title / loading. G major, unhurried ------------------------------------------
{
  const prog = ["G", "Em", "C", "D", "G", "Em", "C", "D"]
  const mel = ["D5 - G5 - B5 - A5 G5", "B4 - - - E5 - G5 -", "E5 - D5 C5 B4 - C5 -", "D5 - - - A4 - - .",
    "D5 - G5 - B5 - D6 -", "C6 B5 - G5 E5 - - -", "E5 - G5 - F#5 - A5 -", "G5 - - - - - - ."]
  const rest = Array(8).fill(". . . . . . . .")
  song("tema", { bpm: 84, steps: 2, vol: 0.8, fx: MUSIC_FX(0.25) },
    track("viola", J([...prog, ...prog].map((c) => ponteio(c, 3)))),
    track("pifano", J([...rest, ...mel])),
    track("baixo", J([...prog, ...prog].map((c) => `${raiz(c, 2)} - - - ${quinta(c, 2)} - - -`))),
    track("pad", J([...prog, ...prog].map((c) => chord(c, 3) + " - - - - - - -"))))
}

// ---- fazenda_dia: own farm by day. A calm toada in D ------------------------------------
{
  const A = ["D", "G", "D", "A", "D", "G", "A", "D"], B = ["Bm", "G", "D", "A", "Bm", "G", "Em", "D"]
  const melA = ["F#5 - E5 D5 E5 - F#5 A5", "B5 - A5 G5 F#5 - E5 -", "F#5 - A5 F#5 E5 D5 E5 -", "E5 - C#5 - A4 - - .",
    "F#5 - E5 D5 E5 - F#5 A5", "B5 - D6 B5 A5 - G5 -", "F#5 - E5 - C#5 - E5 -", "D5 - - - - - . ."]
  const melB = ["D5 - F#5 - B5 - A5 -", "G5 - F#5 - E5 - D5 -", "F#5 - A5 - D6 - C#6 B5", "A5 - - - E5 - - .",
    "D5 - F#5 - B5 - C#6 -", "D6 - B5 - G5 - B5 -", "A5 - G5 - F#5 - E5 -", "D5 - - - - - - ."]
  const intro = ["D", "D"], rest8 = Array(8).fill(". . . . . . . ."), rest2 = rest8.slice(0, 2)
  const form = [...intro, ...A, ...A, ...B, ...A]
  song("fazenda_dia", { bpm: 96, steps: 2, swing: 0.1, vol: 0.8, fx: MUSIC_FX() },
    track("viola", J([...rest2, ...melA, ...rest8, ...melB, ...melA])),
    track("pifano", J([...rest2, ...rest8, ...melA, ...melB.map((b) => b), ...rest8]), { vol: 0.85 }),
    track("violao", porAcorde(form, (c) => `. . ${chord(c, 3)} . ${chord(c, 3)} . ${chord(c, 3)} .`), { vol: 0.7 }),
    track("baixo", porAcorde(form, (c) => `${raiz(c, 2)} - - - ${quinta(c, 2)} - - -`)),
    track("ganza", "x x X x x x X x", { vol: 0.8 }),
    track("zabumba", "X . . x . . . . X . . x . . . .", { vol: 0.6 }))
}

// ---- fazenda_noite: the farm at night. A minor, a music box over a soft guitar ----------
{
  const prog = ["Am", "F", "C", "G", "Am", "F", "E", "Am"]
  const mel = ["E5 - - - A5 - - -", "C6 - - - A5 - - -", "G5 - - - E5 - - -", "D5 - - - - - - -",
    "E5 - - - A5 - B5 -", "C6 - - - D6 - C6 -", "B5 - - - G#5 - - -", "A5 - - - - - - -"]
  const mel2 = mel.map((b, i) => (i % 2 ? b : ". . . . " + b.split(" ").slice(0, 4).join(" ")))
  song("fazenda_noite", { bpm: 66, steps: 2, vol: 1.4, fx: [reverb({ size: 0.8, damp: 0.55, mix: 0.32 }), limiter({ ceiling: 0.89 })] },
    track("caixinha", J([...mel, ...mel2])),
    track("violao", J([...prog, ...prog].map((c) => ponteio(c, 3))), { vol: 0.55 }),
    track("pad", J([...prog, ...prog].map((c) => chord(c, 3) + " - - - - - - -")), { vol: 0.8 }))
}

// ---- pesca: at the river with Seu Zeca. E major, flowing cavaquinho ---------------------
{
  const prog = ["E", "A", "E", "B", "E", "A", "B", "E"]
  const mel = ["G#5 - B5 - E6 - B5 -", "C#6 - B5 A5 - - E5 -", "G#5 - F#5 E5 F#5 - G#5 -", "F#5 - - - D#5 - - .",
    "G#5 - B5 - E6 - F#6 -", "E6 - C#6 - A5 - C#6 -", "B5 - A5 - F#5 - D#5 -", "E5 - - - - - - ."]
  const rest = Array(8).fill(". . . . . . . .")
  song("pesca", { bpm: 88, steps: 2, vol: 0.8, fx: MUSIC_FX(0.24) },
    track("pifano", J([...mel, ...rest])),
    track("viola", J([...rest, ...prog.map((c) => ponteio(c, 4))]), { vol: 0.8 }),
    track("cavaco", porAcorde([...prog, ...prog], (c) => `${chord(c, 4)} . ${chord(c, 4)} ${chord(c, 4)} . ${chord(c, 4)} ${chord(c, 4)} .`), { vol: 0.6 }),
    track("baixo", porAcorde([...prog, ...prog], (c) => `${raiz(c, 2)} - - - ${quinta(c, 2)} - - -`)),
    track("ganza", ". x . x . x . x", { vol: 0.6 }))
}

// ---- chuva: rainy days, under the rain ambience. D minor, soft --------------------------
{
  const prog = ["Dm", "Bb", "F", "C", "Dm", "Gm", "A", "Dm"]
  const mel = ["A4 - D5 - F5 - E5 D5", "D5 - - - F5 - - -", "C5 - A4 - C5 - F5 -", "E5 - - - - - . .",
    "A5 - G5 F5 E5 - D5 -", "D5 - A#4 - D5 - G5 -", "E5 - C#5 - E5 - A4 -", "D5 - - - - - - ."]
  const rest = Array(8).fill(". . . . . . . .")
  song("chuva", { bpm: 72, steps: 2, vol: 1.05, fx: [reverb({ size: 0.75, damp: 0.6, mix: 0.3 }), limiter({ ceiling: 0.89 })] },
    track("violao", J([...prog, ...prog].map((c) => ponteio(c, 3))), { vol: 0.75 }),
    track("pifano", J([...rest, ...mel]), { vol: 0.75 }),
    track("pad", J([...prog, ...prog].map((c) => chord(c, 3) + " - - - - - - -")), { vol: 0.9 }),
    track("baixo", J([...prog, ...prog].map((c) => `${raiz(c, 2)} - - - - - - -`)), { vol: 0.7 }))
}

// ---- vila: village, shop and fair. A baião in F with sanfona ------------------------------
{
  const A = ["F", "F", "C7", "C7", "Bb", "F", "C7", "F"], B = ["Dm", "Bb", "F", "C7", "Dm", "Bb", "C7", "F"]
  const melA = ["C5 F5 - A5 G5 F5 D#5 F5", "C5 - . C5 D5 D#5 F5 -", "G5 E5 - C5 D5 E5 G5 -", "A#5 - A5 G5 E5 - C5 -",
    "D5 F5 - A#5 A5 G5 F5 D5", "C5 - A4 C5 F5 - A5 -", "G5 - E5 - C5 - A#4 -", "A4 - F4 - . . . ."]
  const melB = ["A5 - . A5 G5 F5 E5 F5", "D5 - . D5 F5 - A#5 -", "A5 - . A5 C6 - A5 F5", "G5 - - - . . . .",
    "F5 - E5 F5 A5 - D6 -", "C6 - A#5 A5 G5 - F5 -", "E5 - G5 - A#5 - G5 E5", "F5 - - - . . . ."]
  const form = [...A, ...A, ...B, ...A]
  const restA = Array(8).fill(". . . . . . . .")
  song("vila", { bpm: 112, vol: 0.7, fx: MUSIC_FX(0.18) },
    track("sanfona", J([...melA, ...melA, ...melB, ...melA].map(e16))),
    track("viola", J([...restA, ...melA, ...restA, ...restA].map(e16)), { vol: 0.6, transpose: -12 }),
    track("cavaco", porAcorde(form, (c) => `. . ${chord(c, 4)} . . . ${chord(c, 4)} . . . ${chord(c, 4)} . . . ${chord(c, 4)} .`), { vol: 0.55 }),
    track("baixo", porAcorde(form, (c) => `${raiz(c, 2)} - - ${raiz(c, 2)} - - ${quinta(c, 2)} - ${raiz(c, 2)} - - ${raiz(c, 2)} - - ${quinta(c, 2)} -`), { vol: 0.7 }),
    track("zabumba", "X . . x . . X . X . . x . . X .", { vol: 0.55 }),
    track("bacalhau", ". . . . x . . . . . . . x . x ."),
    track("triangulo", "x x X x x x X x x x X x x x X x"))
}

// ---- festa_colheita: the Festa da Colheita. A joyful forró/quadrilha in C ----------------
{
  const A = ["C", "C", "G7", "G7", "G7", "G7", "C", "C"], B = ["F", "F", "C", "C", "G7", "G7", "C", "C"]
  const melA = ["E5 - G5 - C6 - B5 C6", "G5 - E5 - C5 - E5 G5", "F5 - D5 - B4 - D5 F5", "A5 - G5 - F5 - D5 -",
    "F5 - G5 - A5 - B5 -", "D6 - C6 - B5 - A5 -", "G5 - E5 - C5 - D5 E5", "C5 - - - . . . ."]
  const melB = ["A5 - A5 - G5 F5 A5 -", "C6 - A5 - F5 - A5 -", "G5 - G5 - F5 E5 G5 -", "C6 - G5 - E5 - G5 -",
    "F5 - F5 - E5 D5 F5 -", "B5 - G5 - D5 - F5 -", "E5 - G5 - C6 - B5 -", "C6 - - - . . . ."]
  const form = [...A, ...A, ...B, ...A]
  const rest = Array(8).fill(". . . . . . . .")
  song("festa_colheita", { bpm: 128, vol: 0.68, fx: MUSIC_FX(0.2) },
    track("sanfona", J([...melA, ...melA, ...melB, ...melA].map(e16))),
    track("viola", J([...rest, ...melA, ...melB, ...rest].map(e16)), { vol: 0.55 }),
    track("pifano", J([...rest, ...rest, ...rest, ...melA].map(e16)), { vol: 0.5, transpose: 12 }),
    track("violao", porAcorde(form, (c) => `. . ${chord(c, 3)} . . . ${chord(c, 3)} . . . ${chord(c, 3)} . . . ${chord(c, 3)} .`), { vol: 0.6 }),
    track("baixo", porAcorde(form, (c) => `${raiz(c, 2)} - - . ${quinta(c, 2)} - - . ${raiz(c, 2)} - - . ${quinta(c, 2)} - - .`), { vol: 0.7 }),
    track("zabumba", "X . . x . . X . X . . x . . X .", { vol: 0.55 }),
    track("bacalhau", ". . . . x . . . . . . . x . . ."),
    track("triangulo", "x x X x x x X x x x X x x x X x"))
}

// ---- day/night turns ---------------------------------------------------------------------
song("jingle_amanhecer", { bpm: 96, steps: 2, loop: false, vol: 0.8, fx: MUSIC_FX(0.28) },
  track("pifano", "D5 G5 B5 - D6 - - - - - - -"),
  track("viola", "G3 D4 G4 B4 D5 G5 - - - - - -"),
  track("pad", "G3+B3+D4 - - - - - - - - - - -"))
song("jingle_anoitecer", { bpm: 72, steps: 2, loop: false, vol: 0.8, fx: [reverb({ size: 0.8, mix: 0.32 }), limiter({ ceiling: 0.89 })] },
  track("caixinha", "E6 C6 A5 - E5 - - - - - - -"),
  track("violao", "A2+E3+A3+C4 - - - F2+C3+F3+A3 - - - A2+E3+A3+C4 - - -"),
  track("pad", "A3+C4+E4 - - - F3+A3+C4 - - - A3+C4+E4 - - -"))
