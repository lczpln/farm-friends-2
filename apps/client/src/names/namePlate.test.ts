import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { NAME_TAG } from '../constants/nameTags'
import { namePlateSize } from './namePlate'

const fontChars = (font: string): Record<string, { xadvance: number }> =>
  JSON.parse(readFileSync(new URL(`../../public/assets/atelier/fontes/${font}.json`, import.meta.url), 'utf8')).chars

describe('namePlateSize', () => {
  it('grows for accents over the capitals and tails under the line', () => {
    expect(namePlateSize('Joana', 40)).toEqual({ width: 40 + NAME_TAG.padX * 2, height: NAME_TAG.height, above: 0 })
    expect(namePlateSize('Vó Lúcia', 40).height).toBe(NAME_TAG.height + NAME_TAG.accentRoom)
    expect(namePlateSize('Conça', 40)).toMatchObject({ height: NAME_TAG.height + NAME_TAG.tailRoom, above: 0 })
  })
})

it('writes every name in both faces of the chip with the same width, digits included', () => {
  const cream = fontChars('placa')
  const dark = fontChars('nome')
  for (const char of "ABCDEFGHIJKLMNOPQRSTUVWXYZÁÀÂÃÉÊÍÓÔÕÚÜÇ0123456789'- ")
    expect([char, cream[char]?.xadvance]).toEqual([char, dark[char]!.xadvance])
})
