// Each shore has its own melodic call that changes hands and metre at dusk.
// Birds, frogs and splashes belong to the scene, never to the loop.
{
  const line = (name, bars, vol, pan = 0, gate = 0.9) => track(name, bars.join(" | "), { vol, pan, gate })
  const air = (size, mix) => [
    filter({ type: "lp", cutoff: 3900, q: 0.62 }),
    reverb({ size, damp: 0.65, mix }),
    limiter({ ceiling: 0.72 }),
  ]
  const rest = steps => Array(8).fill(Array(steps).fill(".").join(" "))
  // Thumb and alternate bass, then four strings from low to high.
  const shapes = {
    F6:  "F2 C3 A3 C4 D4 F4",
    FA:  "A2 C3 A3 C4 F4 A4",
    C:   "C3 G2 G3 C4 E4 G4",
    C7:  "C3 G2 Bb3 C4 E4 G4",
    C9:  "C3 G2 G3 C4 D4 E4",
    Bb:  "Bb2 F2 F3 Bb3 D4 F4",
    Bb6: "Bb2 F2 G3 Bb3 D4 F4",
    Gm7: "G2 D3 F3 Bb3 D4 G4",
    Dm7: "D3 A2 A3 C4 D4 F4",
    A7:  "A2 E3 G3 A3 C#4 E4",
    Am7: "A2 E3 G3 C4 E4 A4",
    Am9: "A2 E3 A3 B3 C4 E4",
    D:   "D3 A2 A3 D4 F#4 A4",
    D7:  "D3 A2 A3 C4 D4 F#4",
    Em7: "E2 B2 G3 B3 D4 E4",
    G6:  "G2 D3 G3 B3 D4 E4",
    GB:  "B2 D3 G3 B3 D4 G4",
  }
  const pick = (form, patterns) => form.map((key, i) => {
    const strings = shapes[key].split(" ")
    return patterns[i % patterns.length].replace(/[0-5]/g, n => strings[n])
  })

  // Rio da Estrada, "Linha solta". An offbeat cast. The flute listens to
  // the viola for a verse, then they meet by the bank.
  {
    const A = ["F6", "Am7", "Bb", "FA", "Gm7", "Dm7", "Bb6", "C7"]
    const B = ["Dm7", "Am7", "Bb6", "F6", "Gm7", "FA", "Gm7", "C7"]
    const form = [...A, ...A, ...B, ...A]
    const still = rest(8)
    const cast = [
      ". A4 C5 - G4 A4 - F4", "E4 - . C4 E4 G4 - .",
      ". F4 Bb4 - D5 C5 Bb4 -", "A4 - - . . G4 A4 C5",
      "Bb4 - D5 - C5 A4 G4 -", ". A4 F4 - . D4 - .",
      "F4 G4 - D4 - . Bb3 D4", "E4 - - . . . . .",
    ]
    const eddy = [
      "A4 - . F4 D4 - A3 C4", "E4 - G4 A4 - . C5 -",
      "D5 C5 Bb4 - G4 - . D4", "F4 - A4 - - . . C4",
      "D4 - G4 Bb4 . A4 G4 -", "F4 - . C5 A4 - G4 F4",
      "D4 F4 - A4 G4 - F4 D4", "E4 - - G4 - . . .",
    ]
    const glint = [
      ". . . . . . . .", ". . . . . . C5 E5",
      "D5 - . . . . . .", ". . . F4 - . . .",
      ". . . . . . . .", ". . . . A4 - C5 -",
      "Bb4 - . . . . . .", ". . . . G4 E4 D4 C4",
    ]
    const pulse = Array(4).fill(["x . . . . x . .", "x . . x . . . ."]).flat()
    song("rio_dia", { bpm: 92, steps: 2, swing: 0.1, vol: 1.21, fx: air(0.54, 0.2) },
      line("viola", [...cast, ...glint, ...still, ...cast.slice(0,4), ...glint.slice(4)], 0.58, 0.14),
      line("pifano", [...still, ...cast, ...still, ...still.slice(0,4), ...cast.slice(4)], 0.67, -0.12, 0.86),
      line("polegar", [...glint, ...still, ...eddy, ...still], 0.73, 0.04),
      line("violao", pick(form, ["2 . 3+4 - . 5 3 -", "2 . . 3 4 - 5 .", "2 . 3 5 - . 4 -", "2 . . 3+4 . 2 . ."]), 0.31, -0.29),
      line("rabecao", pick(form, ["0 - - . 1 - . .", "0 - . 1 - . 0 -", "0 - - - 1 - . .", "0 - . . 1 - . ."]), 0.55),
      line("zabumba", [...pulse, ...pulse, ...still, ...pulse], 0.25),
      line("ganza", ["x . x X . x . x", "x . X . x . x ."], 0.58, 0.23))
  }

  // Rio da Estrada, "Luar na linha". The cast in three beats from the
  // opposite bank, in D minor. Harmonics light up the silences.
  {
    const A = ["Dm7", "FA", "Bb6", "Am7", "Gm7", "Dm7", "Bb", "A7"]
    const B = ["F6", "C", "Gm7", "Dm7", "Bb", "FA", "Gm7", "A7"]
    const form = [...A, ...B, ...A]
    const still = rest(6)
    const moon = [
      ". A4 C5 - G4 A4", "F4 - - . . .",
      "D4 F4 - Bb4 - A4", "E4 - G4 - . .",
      ". D4 G4 - A4 Bb4", "A4 - F4 - D4 -",
      "Bb3 D4 F4 - . D4", "C#4 - - . . .",
    ]
    const drifting = [
      "C4 - F4 A4 - C5", "G4 - - . E4 -",
      "F4 - D4 - G4 A4", "F4 - . . . .",
      "Bb4 A4 - F4 D4 -", "C4 - F4 - A4 -",
      "G4 - . Bb4 - D5", "C#5 - A4 - . .",
    ]
    const stars = [still[0], ". . . A4 - C5", "D5 - . . . .", still[0],
      still[0], still[0], ". . . Bb4 - .", ". . . E4 - A4"]
    song("rio_noite", { bpm: 58, steps: 2, vol: 1.24, fx: air(0.82, 0.32) },
      line("polegar", [...moon, ...still, ...still], 0.79, -0.08),
      line("pifano", [...still, ...drifting, ...still], 0.61, 0.1),
      line("viola", [...still, ...still, ...moon], 0.5, -0.09),
      line("caixinha", [...stars, ...still, ...stars], 0.45, 0.24),
      line("violao", pick(form, ["2 - 3 5 4 -", "2 - . 3 4 .", "2 - 3 4 - 3", "2 - . 3+4 - ."]), 0.32, -0.23),
      line("pad", pick(form, ["2+4 - - - - -", "3+4 - - - - -"]), 0.95, 0.17),
      line("rabecao", pick(form, ["0 - - - . .", "0 - - . 1 -"]), 0.52))
  }

  // Brejo do Sapo, "Pulo de folha". A pair of short notes springs up
  // a fifth. The answering flute leaves space at the end of each hop.
  {
    const A = ["Am7", "D", "Am7", "G6", "C9", "GB", "Am9", "D7"]
    const B = ["C9", "Em7", "D", "Am7", "C9", "G6", "D7", "Em7"]
    const form = [...A, ...B, ...A, ...B]
    const still = rest(6)
    const hop = [
      "A3 B3 E4 - . C4", "D4 F#4 - E4 D4 -",
      "C4 E4 A4 - . G4", "E4 - D4 - . .",
      ". E4 G4 C5 - B4", "G4 - D4 - . B3",
      "C4 B3 E4 - A4 -", "F#4 - . D4 - .",
    ]
    const reeds = [
      "G4 - E4 G4 - C5", "B4 - - . E4 G4",
      "A4 - F#4 E4 D4 -", ". C4 E4 - . .",
      "G4 A4 D5 - . C5", "B4 - A4 G4 - D4",
      "F#4 A4 - C5 A4 -", "G4 - E4 - . .",
    ]
    const reply = [still[0], ". . . . A4 F#4", "E4 - . . . .", ". . . G4 B4 -",
      still[0], ". . . D4 G4 B4", still[0], ". . A4 - F#4 ."]
    const reedsLow = reeds.map(bar => bar.replace(/[45]/g, octave => octave - 1))
    song("brejo_dia", { bpm: 82, steps: 2, swing: 0.05, vol: 1.06, fx: air(0.6, 0.22) },
      line("polegar", [...hop, ...still, ...reply, ...reedsLow], 0.76, -0.12, 0.73),
      line("pifano", [...reply, ...reeds, ...hop, ...still], 0.6, 0.08, 0.84),
      line("cavaco", [...still, ...still, ...hop, ...reeds], 0.61, 0.17),
      line("violao", pick(form, ["2 . 4 3 - 5", ". 3 4 . 2+4 .", "2 3 4 - . 3", "2 - . 3+4 . ."]), 0.34, -0.24),
      line("rabecao", pick(form, ["0 - . 1 . .", "0 - - . 1 .", "0 - . 1 - .", "0 - . . 1 -"]), 0.54),
      line("zabumba", ["x . . x . .", "x . . . . ."], 0.22),
      line("bloco", [". . . . x .", ". x . . . .", ". . . . . .", ". . . . x x"], 0.18, 0.25),
      line("ganza", ["x . x X . x", "x . x . x ."], 0.49, 0.2))
  }

  // Brejo do Sapo, "Vagalume na taboa". The daytime leap in half light,
  // a sustained reply from the reeds and wide gaps for the real frogs.
  {
    const A = ["Am9", "Em7", "C9", "D", "Am7", "G6", "D7", "Em7"]
    const B = ["C9", "G6", "Em7", "D", "Am9", "C9", "GB", "Em7"]
    const form = [...A, ...B, ...A]
    const still = rest(8)
    const gleam = [
      ". A4 B4 E5 - - . .", "D5 - . . B4 - . .",
      ". G4 C5 - E5 - D5 C5", "A4 - - . . . . .",
      "E4 - . G4 A4 - . C5", "B4 - D5 - - . . .",
      "A4 - . F#4 - D4 E4 F#4", "G4 - E4 - . . . .",
    ]
    const mist = [
      "E4 - - . G4 E4 D4 -", ". B3 D4 - E4 - . .",
      "G4 - - B4 A4 G4 - .", "F#4 - E4 D4 - . . .",
      ". A3 B3 E4 - . C4 -", "D4 - E4 G4 - - . .",
      "B4 A4 G4 - . D4 - B3", "E4 - - . . . . .",
    ]
    const replies = [still[0], ". . . . . E4 G4 -", still[0], ". . . D4 - F#4 A4 -",
      still[0], ". . . . . G4 E4 -", still[0], ". . . . . B3 E4 -"]
    const sparks = [still[0], still[0], still[0], ". . . . A4 - D5 -",
      still[0], still[0], still[0], ". . . . B4 - G4 -"]
    song("brejo_noite", { bpm: 68, steps: 2, vol: 1.20, fx: air(0.91, 0.35) },
      line("caixinha", [...gleam, ...sparks, ...sparks], 0.56, 0.19),
      line("pifano", [...still, ...mist, ...replies], 0.56, -0.13, 0.89),
      line("polegar", [...replies, ...still, ...gleam], 0.65, 0.04),
      line("pad", pick(form, ["2+4 - - - - - - -", "3+4 - - - - - - -"]), 1.02, 0.12),
      line("violao", pick(form, ["2 - . 3 5 - 4 .", "2 . 3 - . 4 . .", "2 - . 4 3 - 5 -", "2 - . 4 - 3 . ."]), 0.28, -0.28),
      line("rabecao", pick(form, ["0 - - - . . . .", "0 - - . . 1 - ."]), 0.53))
  }
}
