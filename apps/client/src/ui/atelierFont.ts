import { ART_DENSITY } from '@ff2/shared'
import type Phaser from 'phaser'
import { BLOWN_FONT_SUFFIX, FONT_DRAWN_DENSITY } from '../constants/ui'

/** An atelier font (export `fontes/<id>.json`): glyph rects in the atlas, offsets from the baseline, art px. */
export interface AtelierFontData {
  font: string
  base: number
  capHeight: number
  lineHeight: number
  chars: Record<
    string,
    { x: number; y: number; w: number; h: number; xoffset: number; yoffset: number; xadvance: number }
  >
}

/** How many game art px one font pixel covers (1 once the fonts are drawn at the game's density). */
const FONT_BLOW = ART_DENSITY / FONT_DRAWN_DENSITY

/**
 * Registers an atelier font as a Phaser bitmap font under the texture's key. Phaser's loader reads BMFont XML only;
 * atelier writes the text `.fnt` and this json, so the glyph table is built here as Phaser's XML parser would.
 * A font drawn at a lower density than the game is blown up by whole pixels first, so text keeps its size.
 */
export function registerAtelierFont(scene: Phaser.Scene, textureKey: string, infoKey: string): void {
  const info = scene.cache.json.get(infoKey) as AtelierFontData | undefined
  if (!info) throw new Error(`no font info "${infoKey}": run pnpm art:export`)
  const atlasKey = FONT_BLOW === 1 ? textureKey : blowUpTexture(scene, textureKey, FONT_BLOW)
  const texture = scene.textures.get(atlasKey)
  const source = texture.getSourceImage() as { width: number; height: number }
  const chars: Record<number, object> = {}
  for (const [letter, glyph] of Object.entries(info.chars)) {
    const [x, y, w, h] = [glyph.x, glyph.y, glyph.w, glyph.h].map((v) => v * FONT_BLOW) as [
      number,
      number,
      number,
      number,
    ]
    texture.add(letter, 0, x, y, w, h)
    chars[letter.codePointAt(0)!] = {
      x,
      y,
      width: w,
      height: h,
      centerX: Math.floor(w / 2),
      centerY: Math.floor(h / 2),
      xOffset: glyph.xoffset * FONT_BLOW,
      // Atelier measures from the baseline; BMFont from the line's top.
      yOffset: (info.base + glyph.yoffset) * FONT_BLOW,
      xAdvance: glyph.xadvance * FONT_BLOW,
      data: {},
      kerning: {},
      u0: x / source.width,
      v0: 1 - y / source.height,
      u1: (x + w) / source.width,
      v1: 1 - (y + h) / source.height,
    }
  }
  const lineHeight = info.lineHeight * FONT_BLOW
  const data = { font: info.font, size: lineHeight, lineHeight, chars }
  scene.cache.bitmapFont.add(textureKey, { data, texture: atlasKey, frame: null })
}

/** Copies a loaded texture `factor` times larger, pixel by pixel (no smoothing), and returns the copy's key. */
function blowUpTexture(scene: Phaser.Scene, key: string, factor: number): string {
  const blownKey = `${key}${BLOWN_FONT_SUFFIX}`
  if (scene.textures.exists(blownKey)) scene.textures.remove(blownKey)
  const source = scene.textures.get(key).getSourceImage() as CanvasImageSource & { width: number; height: number }
  const canvas = scene.textures.createCanvas(blownKey, source.width * factor, source.height * factor)
  if (!canvas) throw new Error(`could not make the texture "${blownKey}"`)
  const context = canvas.getContext()
  context.imageSmoothingEnabled = false
  context.drawImage(source, 0, 0, source.width * factor, source.height * factor)
  canvas.refresh()
  return blownKey
}

/** Gives a text another font at that font's own size (Phaser would keep the old one's and scale the letters). */
export function changeFont(text: Phaser.GameObjects.BitmapText, key: string): Phaser.GameObjects.BitmapText {
  const { data } = text.scene.cache.bitmapFont.get(key) as { data: { size: number } }
  return text.setFont(key, data.size)
}

/** Where a registered font's baseline and cap height sit, in game art px from its text's top (to line up fonts). */
export function fontMetrics(scene: Phaser.Scene, infoKey: string): { base: number; capHeight: number } {
  const info = scene.cache.json.get(infoKey) as AtelierFontData | undefined
  if (!info) throw new Error(`no font info "${infoKey}": run pnpm art:export`)
  return { base: info.base * FONT_BLOW, capHeight: info.capHeight * FONT_BLOW }
}
