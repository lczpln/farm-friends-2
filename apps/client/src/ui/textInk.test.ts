import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type Phaser from 'phaser'
import { describe, expect, it } from 'vitest'
import type { AtelierFontData } from './atelierFont'
import { centreCapitalsOn } from './textInk'

const exportedFont = (font: string) =>
  JSON.parse(
    readFileSync(fileURLToPath(new URL(`../../public/assets/atelier/fontes/${font}.json`, import.meta.url)), 'utf8'),
  ) as AtelierFontData

/** The one line of `word` as Phaser lays it out from its origin, with its glyphs' rects. */
function lineOf(word: string, info: AtelierFontData): Phaser.GameObjects.BitmapText {
  let pen = 0
  const characters = [...word].map((letter) => {
    const glyph = info.chars[letter]!
    const box = { x: pen + glyph.xoffset, y: info.base + glyph.yoffset, w: glyph.w, h: glyph.h }
    pen += glyph.xadvance
    return box
  })
  const text = {
    x: 0,
    y: 0,
    originX: 0,
    originY: 0,
    width: pen,
    height: info.lineHeight,
    scene: { cache: { json: { get: () => info } } },
    getTextBounds: () => ({ characters }),
    setOrigin: (x: number, y: number) => Object.assign(text, { originX: x, originY: y }),
    setPosition: (x: number, y: number) => Object.assign(text, { x, y }),
    setY: (y: number) => Object.assign(text, { y }),
  }
  return text as unknown as Phaser.GameObjects.BitmapText
}

describe('centreCapitalsOn', () => {
  const MIDDLE = 40

  it.each(['SITIO', 'SÍTIO', 'ROÇA', 'MAÇÃ'])('stands the capitals of %s in the middle, accents or not', (word) => {
    const info = exportedFont('hud')
    const text = lineOf(word, info)
    centreCapitalsOn(text, 'info', 0, MIDDLE)
    const baseline = text.y - text.originY * text.height + info.base
    expect(baseline).toBe(MIDDLE + info.capHeight / 2)
  })
})

describe('the small fonts', () => {
  it.each(['nome', 'placa'])("hang the Q's tail under the line in %s: inside its 5 dots it read as an O", (font) => {
    const { chars } = exportedFont(font)
    const foot = (letter: string) => chars[letter]!.yoffset + chars[letter]!.h
    expect(foot('Q')).toBeGreaterThan(foot('O'))
  })
})
