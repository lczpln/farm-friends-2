import type Phaser from 'phaser'

/**
 * The game's art for its few HTML parts (a page can only be shown by the browser, not by Phaser): copies of loaded
 * textures, drawn pixel by pixel. CSS sizes them in art px (`--art`, the CSS px of one art px).
 */

const ART_UNIT = 'var(--art)'

/** An atelier letter's outline stands this far out of its own width. */
const OUTLINE = 1

/** Where the picture's pixels sit in its texture. */
interface Cut {
  source: CanvasImageSource
  x: number
  y: number
  width: number
  height: number
}

function cutOf(scene: Phaser.Scene, key: string, frame?: string | number): Cut {
  const { source, cutX, cutY, cutWidth, cutHeight } = scene.textures.getFrame(key, frame)
  return { source: source.image as CanvasImageSource, x: cutX, y: cutY, width: cutWidth, height: cutHeight }
}

function blankCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.style.width = `calc(${width} * ${ART_UNIT})`
  canvas.style.height = `calc(${height} * ${ART_UNIT})`
  canvas.setAttribute('aria-hidden', 'true')
  return [canvas, canvas.getContext('2d')!]
}

/** One picture or one frame of a sheet (an icon). */
export function pictureCanvas(scene: Phaser.Scene, key: string, frame?: string | number): HTMLCanvasElement {
  const cut = cutOf(scene, key, frame)
  const [canvas, context] = blankCanvas(cut.width, cut.height)
  context.drawImage(cut.source, cut.x, cut.y, cut.width, cut.height, 0, 0, cut.width, cut.height)
  return canvas
}

/** A glyph as registerAtelierFont stores it (Phaser's typings leave the advance out). */
type Glyph = Phaser.Types.GameObjects.BitmapText.BitmapFontCharacterData & { xAdvance: number }

/** One line in an atelier font (its texture key). The words are for the eye only: give the element a label. */
export function textCanvas(scene: Phaser.Scene, fontKey: string, text: string): HTMLCanvasElement {
  const { data, texture } = scene.cache.bitmapFont.get(fontKey) as {
    data: Phaser.Types.GameObjects.BitmapText.BitmapFontData
    texture: string
  }
  // The whole atlas: the texture's own first frame is a letter.
  const atlas = scene.textures.get(texture).getSourceImage() as CanvasImageSource
  const glyphs = [...text].map((letter) => {
    const glyph = data.chars[letter.codePointAt(0)!] as Glyph | undefined
    if (!glyph) throw new Error(`no "${letter}" in the font "${fontKey}"`)
    return glyph
  })
  const width = glyphs.reduce((sum, glyph) => sum + glyph.xAdvance, 0)
  const [canvas, context] = blankCanvas(width + 2 * OUTLINE, data.lineHeight)
  let pen = OUTLINE
  for (const { x, y, width: w, height: h, xOffset, yOffset, xAdvance } of glyphs) {
    if (w > 0 && h > 0) context.drawImage(atlas, x, y, w, h, pen + xOffset, yOffset, w, h)
    pen += xAdvance
  }
  return canvas
}

/** How a framed picture is cut to fill any size: corners and edges `corner` thick, the inside repeating every `tile`. */
export interface TiledCut {
  corner: number
  tile: { width: number; height: number }
}

/** A framed picture (the wood frames) at any size: nothing is stretched, so its planks keep their grain. */
export function tiledCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  { corner, tile }: TiledCut,
): HTMLCanvasElement {
  const cut = cutOf(scene, key)
  const [canvas, context] = blankCanvas(width, height)
  const across = spans(width, cut.width, corner, tile.width)
  const down = spans(height, cut.height, corner, tile.height)
  for (const y of down)
    for (const x of across)
      context.drawImage(cut.source, cut.x + x.from, cut.y + y.from, x.size, y.size, x.at, y.at, x.size, y.size)
  return canvas
}

/** The pieces that fill `length`: the first corner, the inside repeating every `tile`, the last corner. */
export function spans(
  length: number,
  picture: number,
  corner: number,
  tile: number,
): { at: number; from: number; size: number }[] {
  const pieces = [{ at: 0, from: 0, size: corner }]
  const end = length - corner
  for (let at = corner; at < end; at += tile) pieces.push({ at, from: corner, size: Math.min(tile, end - at) })
  pieces.push({ at: end, from: picture - corner, size: corner })
  return pieces
}
