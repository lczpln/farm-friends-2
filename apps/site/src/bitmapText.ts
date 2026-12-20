/** Draws text with the game's atelier bitmap fonts, glyph by glyph, onto a canvas (one image px per canvas px). */
import { FONT, fontImage, fontInfo } from './constants'

interface Glyph {
  x: number
  y: number
  w: number
  h: number
  xoffset: number
  yoffset: number
  xadvance: number
}
interface FontInfo {
  base: number
  chars: Record<string, Glyph>
}
interface LoadedFont {
  info: FontInfo
  image: HTMLImageElement
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`could not load ${src}`))
    image.src = src
  })
}

const fonts = new Map<string, Promise<LoadedFont>>()
function loadFont(font: string): Promise<LoadedFont> {
  let loaded = fonts.get(font)
  if (!loaded) {
    loaded = Promise.all([
      fetch(fontInfo(font)).then((r) => r.json() as Promise<FontInfo>),
      loadImage(fontImage(font)),
    ]).then(([info, image]) => ({ info, image }))
    fonts.set(font, loaded)
  }
  return loaded
}

/** The glyph drawing rule of the font's json: pen on the baseline, each rect at pen + xoffset, base + yoffset. */
export async function drawText(
  font: keyof typeof FONT,
  text: string,
  scale = 1,
  padded = false,
): Promise<HTMLCanvasElement> {
  const { info, image } = await loadFont(FONT[font])
  const glyphs = [...text].flatMap((char) => {
    const glyph = info.chars[char] ?? info.chars['?'] ?? info.chars[' ']
    return glyph ? [glyph] : []
  })
  let pen = 0
  let top = Infinity
  let bottom = -Infinity
  let right = 0
  const pens = glyphs.map((glyph) => {
    const at = pen
    pen += glyph.xadvance
    top = Math.min(top, info.base + glyph.yoffset)
    bottom = Math.max(bottom, info.base + glyph.yoffset + glyph.h)
    right = Math.max(right, at + glyph.xoffset + glyph.w)
    return at
  })
  // The landing page keeps a pixel around the advances, including the HUD font’s negative bearings.
  const left = padded ? -1 : Math.min(0, ...glyphs.map((glyph, i) => (pens[i] ?? 0) + glyph.xoffset))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, padded ? pen + 2 : right - left)
  canvas.height = Math.max(1, bottom - top)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no 2d canvas')
  context.imageSmoothingEnabled = false
  glyphs.forEach((glyph, i) => {
    if (glyph.w > 0)
      context.drawImage(
        image,
        glyph.x,
        glyph.y,
        glyph.w,
        glyph.h,
        (pens[i] ?? 0) + glyph.xoffset - left,
        info.base + glyph.yoffset - top,
        glyph.w,
        glyph.h,
      )
  })
  canvas.style.width = `${canvas.width * scale}px`
  if (!padded) canvas.style.height = `${canvas.height * scale}px`
  canvas.setAttribute('aria-hidden', 'true')
  return canvas
}
