import type Phaser from 'phaser'

/** A paper progress bar's look: an ink rim with cut corners, paper with a light top row, a sunk track and its fill. */
export interface PaperBarLook {
  width: number
  height: number
  /** Ink rim and paper margin around the track, each this thick. */
  rim: number
  paper: number
  colours: {
    ink: number
    paper: number
    paperLight: number
    track: number
    fill: number
    fillLight: number
    fillDark: number
  }
}

/**
 * Draws a paper bar centred on the graphics' origin, filled to `share` (0-1), with `rimColour` for the ink. Only the
 * part between `from` and `to` (px from the middle) is drawn, so a bar cut in halves meets without a seam.
 */
export function drawPaperBar(
  g: Phaser.GameObjects.Graphics,
  look: PaperBarLook,
  share: number,
  rimColour = look.colours.ink,
  from = -Infinity,
  to = Infinity,
): void {
  const { width, height, rim, paper, colours } = look
  const x0 = -width / 2
  const y0 = -height / 2
  const trackX = x0 + rim + paper
  const trackY = y0 + rim + paper
  const trackW = width - 2 * (rim + paper)
  const trackH = height - 2 * (rim + paper)
  const filled = Math.round(trackW * Math.min(1, Math.max(0, share)))
  const rect = (colour: number, a: number, top: number, b: number, h: number) => {
    const l = Math.max(a, from)
    const r = Math.min(b, to)
    if (r > l) g.fillStyle(colour).fillRect(l, top, r - l, h)
  }
  g.clear()
  rect(rimColour, x0 + rim, y0, x0 + width - rim, height)
  rect(rimColour, x0, y0 + rim, x0 + width, height - 2 * rim)
  rect(colours.paper, x0 + rim, y0 + rim, x0 + width - rim, height - 2 * rim)
  rect(colours.paperLight, x0 + rim, y0 + rim, x0 + width - rim, paper)
  rect(colours.track, trackX, trackY, trackX + trackW, trackH)
  if (filled > 0) {
    rect(colours.fill, trackX, trackY, trackX + filled, trackH)
    rect(colours.fillLight, trackX, trackY, trackX + filled, rim)
    rect(colours.fillDark, trackX, trackY + trackH - rim, trackX + filled, rim)
  }
}
