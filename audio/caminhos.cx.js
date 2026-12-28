// Three places, each with a tune shared between daylight and nightfall.
// Voice the nylon strings in a narrow range so that a new chord seldom moves every finger.
{
  // Bass, alternating bass, then four strings from low to high.
  const shapes = {
    C:  "C3 G2 G3 C4 E4 G4",
    C9: "C3 G2 G3 C4 D4 E4",
    D:  "D3 A2 A3 D4 F#4 A4",
    D7: "D3 A2 A3 C4 D4 F#4",
    D9: "D3 A2 A3 D4 E4 F#4",
    Em: "E2 B2 G3 B3 E4 G4",
    Em7:"E2 B2 G3 B3 D4 E4",
    G:  "G2 D3 G3 B3 D4 G4",
    G6: "G2 D3 G3 B3 D4 E4",
    GB: "B2 D3 G3 B3 D4 G4",
    Am: "A2 E3 A3 C4 E4 A4",
    Am7:"A2 E3 A3 C4 E4 G4",
    A:  "A2 E3 A3 C#4 E4 A4",
    A7: "A2 E3 G3 A3 C#4 E4",
    Bm: "B2 F#3 F#3 B3 D4 F#4",
  }
  const line = (name, bars, vol, pan = 0, gate = 0.92) => track(name, bars.join(" | "), { vol, pan, gate })
  const silent = (bars, steps) => Array(bars).fill(Array(steps).fill(".").join(" "))
  const play = (form, patterns) => form.map((key, i) => {
    const strings = shapes[key].split(" ")
    return patterns[i % patterns.length].replace(/[0-5]/g, n => strings[n])
  })
  const room = (size, mix) => [filter({ type: "lp", cutoff: 4050, q: 0.62 }), reverb({ size, damp: 0.58, mix }), limiter({ ceiling: 0.74 })]

  // Plump, muted bass that leaves the attacks to the strings and percussion.
  inst("rabecao", (f, d) => [
    tone({ wave: "triangle", freq: f, dur: d, env: [0.009, 0.2, 0.48, 0.09], vol: 0.37 }),
    tone({ wave: "sine", freq: f * 2, dur: d, env: [0.007, 0.13, 0.1, 0.06], vol: 0.14 }),
    corda(f, d, { bright: 0.2, damp: 0.78, ring: 0.65, vol: 0.11 }),
  ])

  // Vila do Sino, "Na porta da venda". A bell's two-note answer crosses the market.
  // A light xote. The cavaco takes the tune halfway through to rest the accordion.
  {
    const A = ["G", "GB", "Am7", "D7", "G6", "Em7", "Am7", "D7"]
    const B = ["C", "Bm", "Am7", "G", "Em", "A7", "Am7", "D7"]
    const form = [...A, ...A, ...B, ...A]
    const rest = silent(8, 8)
    const call = [
      ". D4 G4 - B4 A4 G4 -", "B4 - . A4 G4 D4 - .",
      "E4 G4 A4 - . C5 B4 A4", "F#4 - - . . D4 E4 F#4",
      "G4 B4 - D5 - B4 A4 G4", "E4 - G4 - - . . B3",
      "C4 E4 A4 - G4 E4 - C4", "D4 - - . . . . .",
    ]
    const reply = [
      "E5 - D5 C5 . G4 A4 G4", "F#4 D4 - F#4 B4 - A4 -",
      "G4 E4 - C4 E4 G4 A4 -", "B4 - . D5 - B4 G4 -",
      "G4 B4 E5 - D5 B4 G4 -", "A4 - C#5 E5 - C#5 A4 -",
      "C5 B4 A4 G4 E4 - . A4", "F#4 - D4 - . . . .",
    ]
    const bells = [...silent(3, 8), ". . . . D5 - A4 -", ...silent(3, 8), ". . . . D5 - G4 -"]
    song("vila_dia", { bpm: 108, steps: 2, swing: 0.09, vol: 1.13, fx: room(0.45, 0.16) },
      line("sanfona", [...call, ...rest, ...reply, ...rest.slice(0, 4), ...call.slice(4)], 1.1, -0.09, 0.85),
      line("cavaco", [...rest, ...call, ...rest, ...call.slice(0, 4), ...rest.slice(4)], 0.79, 0.14),
      line("pifano", [...rest, ...call, ...rest, ...call.slice(0, 4), ...rest.slice(4)], 0.44, 0.06),
      line("caixinha", [...bells, ...rest, ...bells, ...bells], 0.42, 0.21),
      line("violao", play(form, [". 2+3+4 . 3+5 . . 2+4 .", ". . 3+5 . . 2+4 . 3"]), 0.245, -0.28),
      line("rabecao", play(form, ["0 - - 1 . 0 1 -", "0 - . 1 - . 0 -"]), 0.62),
      line("zabumba", ["X . . x . . x .", "X . . . x . . x"], 0.29),
      line("ganza", ["x . X x . x X .", "x x X . x . X x"], 0.57, 0.25),
      line("triangulo", [". . x . . . X .", ". . x . . . . ."], 0.43, -0.24))
  }

  // Vila do Sino, "Janela acesa". The market call, now in three, rings out in the empty square.
  {
    const A = ["G6", "GB", "Am7", "D7", "G", "Em7", "C9", "D7"]
    const B = ["Em", "Bm", "C", "G", "Am", "Em", "A7", "D7"]
    const form = [...A, ...B, ...A, ...B]
    const rest = silent(8, 6)
    const lanterns = [
      ". D4 G4 - B4 -", "A4 G4 - D4 - .", "E4 - A4 - C5 -", "B4 A4 F#4 - - .",
      ". . G4 B4 D5 -", "B4 - G4 - E4 -", "D4 E4 - G4 - .", "F#4 - - . . .",
    ]
    const windows = [
      "B4 - - G4 E4 -", "D4 - F#4 - B3 -", "C4 - E4 G4 - B4", "G4 - - . . .",
      "E4 - C5 - B4 A4", "G4 - B4 E4 - .", "C#4 - E4 - A4 -", "F#4 - - D4 - .",
    ]
    const answer = [ ...silent(3, 6), ". . . . D5 A4", ...silent(3, 6), ". . . D5 - G4" ]
    song("vila_noite", { bpm: 74, steps: 2, vol: 1.46, fx: room(0.72, 0.27) },
      line("caixinha", [...lanterns, ...answer, ...answer, ...windows], 0.64, 0.16),
      line("sanfona", [...rest, ...windows, ...lanterns, ...rest], 0.62, -0.12),
      line("violao", play(form, ["2 - 3 5 4 -", "2 - 3+4 - . 3", "2 3 4 - 5 -", "2 - 3+4 - . ."]), 0.32, -0.21),
      line("pad", play(form, ["3+4 - - - - -", "2+4 - - - - -"]), 0.88, 0.18),
      line("rabecao", play(form, ["0 - - - . .", "0 - - - 1 -"]), 0.45))
  }

  // Morro de Todos, "Depois da curva". Compound lilt in D Mixolydian.
  // A rising fourth and two steps back, with the viola answering across the valley.
  {
    const A = ["D9", "C", "G", "D", "Bm", "C9", "G6", "D"]
    const B = ["Em7", "G", "D", "Bm", "Em7", "C", "G", "A"]
    const form = [...A, ...B, ...A, ...A]
    const rest = silent(8, 6)
    const ridge = [
      "A4 - D5 - C5 B4", "G4 - - . E4 G4", "B4 - A4 G4 - B4", "A4 - - . . .",
      "F#4 A4 B4 - D5 -", "E5 - D5 C5 - G4", "A4 G4 E4 G4 - E4", "D4 - - - . .",
    ]
    const river = [
      "B4 - G4 E4 - G4", "D5 - - B4 - A4", "F#4 - E4 D4 - F#4", "B4 - - . . .",
      "G4 A4 B4 E5 - D5", "C5 - - . E5 D5", "B4 - D5 - B4 G4", "A4 - - - . .",
    ]
    const echo = [
      ". . . . . .", ". . . E4 G4 -", ". . . . . .", ". D4 F#4 A4 - .",
      ". . . . . .", ". . . . E4 -", ". . . . . .", ". . A3 D4 - .",
    ]
    song("morro_dia", { bpm: 78, steps: 2, vol: 1.17, fx: room(0.7, 0.24) },
      line("pifano", [...ridge, ...rest, ...echo, ...ridge], 0.71, -0.08),
      line("viola", [...echo, ...river, ...ridge, ...echo], 0.61, 0.19),
      line("violao", play(form, ["2 3 4 5 - 3", "2 - 4 3+5 - .", "2 4 3 5 - 4", "2 - 3 4 - ."]), 0.3, -0.24),
      line("pad", play(form, ["2+4 - - - - -", "3+4 - - - - -"]), 0.69, 0.12),
      line("rabecao", play(form, ["0 - - 1 - .", "0 - - - . ."]), 0.53),
      line("ganza", ["X . x x . x", "x . x X . ."], 0.68, 0.27),
      line("zabumba", ["x . . . . .", "x . . x . ."], 0.27))
  }

  // Morro de Todos, "Lume no capim". The same uphill interval in E Dorian,
  // isolated harmonics and a space for the real night ambience between calls.
  {
    const A = ["Em7", "A", "G6", "Bm", "Em", "A7", "G", "D9"]
    const B = ["G", "D9", "A", "Em7", "Bm", "A", "G6", "D"]
    const form = [...A, ...B, ...A]
    const rest = silent(8, 6)
    const lights = [
      "B4 - E5 - D5 -", "C#5 - - . . A4", "B4 - - G4 - E4", "F#4 - - . . .",
      ". G4 B4 - E5 -", "C#5 - - . A4 -", "G4 - B4 - A4 G4", "F#4 - - . . .",
    ]
    const slope = [
      ". D4 G4 - - A4", "F#4 - E4 - - .", "A4 - C#5 - B4 A4", "G4 - - . . .",
      ". F#4 B4 - D5 -", "C#5 - - A4 - .", "B4 - A4 G4 - E4", "D4 - - . . .",
    ]
    const wisps = [...silent(3, 6), ". . F#5 - D5 -", ...silent(3, 6), ". . A4 D5 - ."]
    song("morro_noite", { bpm: 59, steps: 2, vol: 1.17, fx: room(0.87, 0.32) },
      line("caixinha", [...lights, ...wisps, ...wisps], 0.63, 0.25),
      line("pifano", [...rest, ...slope, ...lights], 0.58, -0.17, 0.85),
      line("pad", play(form, ["2+3+4 - - - - -", "2+4+5 - - - - -"]), 1.08, 0.05),
      line("violao", play(form, ["2 - . 4 3 -", ". 3 4 5 - .", "2 - 3 . 4 -", "2 - 4 - . ."]), 0.27, -0.18),
      line("rabecao", play(form, ["0 - - - - .", "0 - - . . ."]), 0.51))
  }

  // A thumb-picked melody. Round fundamental under a very short string transient,
  // with an octave that fades while the note rings.
  inst("polegar", (f, d, acc) => [
    corda(f, d + 0.22, { bright: 0.33, damp: 0.72, ring: 1.5, vol: 0.12 }),
    tone({ wave: "sine", freq: f, dur: d + 0.1, env: [0.007, 0.42, 0.32, 0.24], vol: acc ? 0.39 : 0.32 }),
    tone({ wave: "sine", freq: f * 2.002, dur: d, env: [0.005, 0.19, 0.1, 0.15], vol: 0.09 }),
  ])

  // Trilha, "Passo de estrada". Two short steps, then a long one. The pair of
  // strings takes a detour to B minor, then the percussion drops out for a rest.
  {
    const A = ["D", "A7", "Bm", "G6", "D9", "Em7", "A7", "D"]
    const B = ["Bm", "G", "D", "A", "G6", "Em7", "G", "A7"]
    const form = [...A, ...B, ...A, ...A]
    const rest = silent(8, 8)
    const steps = [
      "D4 F#4 A4 - . F#4 E4 D4", "C#4 E4 - A4 - G4 E4 -",
      "D4 F#4 B4 - . A4 F#4 -", "E4 - D4 B3 - . D4 E4",
      "F#4 A4 D5 - C#5 B4 A4 -", "G4 E4 - F#4 G4 - B4 -",
      "A4 - G4 E4 C#4 E4 - .", "D4 - - . . . . .",
    ]
    const detour = [
      "F#4 B4 D5 - F#5 - D5 B4", "A4 G4 - B4 - D5 B4 G4",
      "F#4 A4 D5 - . E5 D5 -", "C#5 - - A4 - . E4 F#4",
      "G4 B4 D5 - . B4 A4 G4", "E4 G4 B4 - . G4 F#4 E4",
      "D4 - G4 B4 - A4 G4 D4", "E4 - - C#4 - . . .",
    ]
    const turns = [
      ". . . . . . . .", ". . . . E4 G4 A4 -",
      ". . . . . . . .", ". . . . D4 G4 B4 -",
      ". . . . . . . .", ". . . . . . . .",
      ". . . . . . . .", ". . F#4 A4 D5 - A4 -",
    ]
    const beat = Array(4).fill(["x . . x . . x .", "x . . . x . . ."]).flat()
    song("trilha_dia", { bpm: 98, steps: 2, swing: 0.16, vol: 1.03, fx: room(0.48, 0.18) },
      line("polegar", [...steps, ...rest, ...turns, ...steps], 0.85, -0.12),
      line("viola", [...turns, ...detour, ...steps, ...turns], 0.62, 0.16),
      line("sanfona", [...rest, ...detour, ...rest, ...rest], 0.46, 0.04),
      line("violao", play(form, ["2 . 3+4 - . 5 4 -", "2 3 4 - . 3+5 . 3", "2 . 4 3 - 5 4 .", "2 - 3+4 . 5 - . ."]), 0.32, -0.28),
      line("rabecao", play(form, ["0 - . . 1 - . .", "0 - . 1 - . 0 -"]), 0.59),
      line("zabumba", [...beat, ...beat, ...rest, ...beat], 0.31),
      line("ganza", ["X x . x x . X .", "x . X x x . X x"], 0.74, 0.27),
      line("bloco", [". . x . . . x .", ". . x . . . . ."], 0.22, -0.19))
  }

  // Trilha, "Só mais um passo". Listen for the opening three notes in the
  // relative minor, and the two strings trading places for the final verse.
  {
    const A = ["Bm", "G6", "D9", "A", "Bm", "Em7", "G", "A7"]
    const B = ["D", "G", "D9", "A7", "Em7", "Bm", "G6", "A"]
    const form = [...A, ...B, ...A]
    const rest = silent(8, 8)
    const footprints = [
      "B3 D4 F#4 - - . D4 -", "B3 D4 E4 - - . G4 -",
      "F#4 - . A4 - F#4 E4 D4", "C#4 - - . . . . .",
      "D4 F#4 B4 - - A4 F#4 -", "E4 G4 B4 - - D5 B4 -",
      "A4 - G4 - D4 - E4 -", "C#4 - - . E4 - . .",
    ]
    const clearing = [
      "D4 F#4 A4 - - . D5 -", "B4 - - A4 G4 - D4 -",
      "E4 F#4 A4 - . F#4 E4 D4", "E4 - - . . . . .",
      ". E4 G4 B4 - . G4 -", "F#4 - D4 - - . B3 -",
      "D4 E4 G4 - . B4 A4 G4", "E4 - - C#4 - . . .",
    ]
    const glints = [...silent(3, 8), ". . . . E5 - C#5 -", ...silent(3, 8), ". . . . . . A4 -"]
    song("trilha_noite", { bpm: 72, steps: 2, swing: 0.07, vol: 1.21, fx: room(0.69, 0.26) },
      line("polegar", [...footprints, ...clearing, ...rest], 0.79, 0.11),
      line("viola", [...rest, ...rest, ...footprints], 0.52, -0.14),
      line("caixinha", [...glints, ...rest, ...glints], 0.43, 0.19),
      line("pad", play(form, ["2+4 - - - 3+4 - - -", "2+3 - - - - - - -"]), 0.92, 0.21),
      line("violao", play(form, ["2 - 3 . 5 - 4 .", "2 - 3 4 . 5 - .", "2 - . 3 4 - . 3", "2 - 4 - . . . ."]), 0.3, -0.21),
      line("rabecao", play(form, ["0 - - . 1 - . .", "0 - - - - . . ."]), 0.51))
  }
}
