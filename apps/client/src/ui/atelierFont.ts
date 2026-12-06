import type Phaser from 'phaser'

/** An atelier font (export `fontes/<id>.json`): glyph rects in the atlas, offsets from the baseline, art px. */
export interface AtelierFontData {
  font: string
  base: number
  lineHeight: number
  chars: Record<
    string,
    { x: number; y: number; w: number; h: number; xoffset: number; yoffset: number; xadvance: number }
  >
}

/**
 * Registers an atelier font as a Phaser bitmap font under the texture's key. Phaser's loader reads BMFont XML only;
 * atelier writes the text `.fnt` and this json, so the glyph table is built here as Phaser's XML parser would.
 */
export function registerAtelierFont(scene: Phaser.Scene, textureKey: string, infoKey: string): void {
  const info = scene.cache.json.get(infoKey) as AtelierFontData | undefined
  if (!info) throw new Error(`no font info "${infoKey}": run pnpm art:export`)
  const texture = scene.textures.get(textureKey)
  const source = texture.getSourceImage() as { width: number; height: number }
  const chars: Record<number, object> = {}
  for (const [letter, glyph] of Object.entries(info.chars)) {
    texture.add(letter, 0, glyph.x, glyph.y, glyph.w, glyph.h)
    chars[letter.codePointAt(0)!] = {
      x: glyph.x,
      y: glyph.y,
      width: glyph.w,
      height: glyph.h,
      centerX: Math.floor(glyph.w / 2),
      centerY: Math.floor(glyph.h / 2),
      xOffset: glyph.xoffset,
      // Atelier measures from the baseline; BMFont from the line's top.
      yOffset: info.base + glyph.yoffset,
      xAdvance: glyph.xadvance,
      data: {},
      kerning: {},
      u0: glyph.x / source.width,
      v0: 1 - glyph.y / source.height,
      u1: (glyph.x + glyph.w) / source.width,
      v1: 1 - (glyph.y + glyph.h) / source.height,
    }
  }
  const data = { font: info.font, size: info.lineHeight, lineHeight: info.lineHeight, chars }
  scene.cache.bitmapFont.add(textureKey, { data, texture: textureKey, frame: null })
}
