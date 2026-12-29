import { readFileSync } from 'node:fs'
import {
  CHARACTER_BODIES,
  CHARACTER_TONES,
  STARTER_WEAR,
  VILLAGE_NPCS,
  variantOf,
  type CharacterLook,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { layerKeys, layersInfoKey, type CharacterLayersInfo } from './characterLook'
import { splitCharacterSheets, type AssetPack } from './characterPack'

describe('splitCharacterSheets', () => {
  it('gives every colour and skin of a painted sheet its own key and palette, from the same two files', () => {
    const urls = { textureURL: 'personagens/mulher/camisa.webp', atlasURL: 'personagens/mulher/camisa.json' }
    const painted = { character: 'mulher', item: 'camisa', skins: [null, 'morena'], variants: [null, 'azul', 'verde'] }
    const { sheets, pack } = splitCharacterSheets({
      atelier: { files: [{ key: 'personagem_mulher__camisa', type: 'aseprite', ...urls, painted }] },
    })
    expect(Object.fromEntries(sheets)).toEqual({
      personagem_mulher__camisa: { ...urls, palette: 0 },
      personagem_mulher__camisa_azul: { ...urls, palette: 1 },
      personagem_mulher__camisa_verde: { ...urls, palette: 2 },
      personagem_mulher_morena__camisa: { ...urls, palette: 3 },
      personagem_mulher_morena__camisa_azul: { ...urls, palette: 4 },
      personagem_mulher_morena__camisa_verde: { ...urls, palette: 5 },
    })
    expect(pack.atelier?.files).toEqual([])
  })

  it('pulls character aseprite sheets out of the pack and keeps everything else', () => {
    const input: AssetPack = {
      atelier: {
        files: [
          { type: 'atlas', key: 'pecas', textureURL: 'phaser/pecas.png', atlasURL: 'phaser/pecas.json' },
          { type: 'image', key: 'tiles_chao', url: 'tiles/chao.png' },
          { type: 'json', key: 'personagem_homem__camadas', url: 'personagens/homem/camadas.json' },
          {
            type: 'aseprite',
            key: 'personagem_homem__corpo',
            textureURL: 'personagens/homem/corpo.png',
            atlasURL: 'personagens/homem/corpo.json',
          },
          {
            type: 'aseprite',
            key: 'personagem_homem__botas',
            textureURL: 'personagens/homem/botas.png',
            atlasURL: 'personagens/homem/botas.json',
          },
          {
            type: 'aseprite',
            key: 'efeito_gota',
            textureURL: 'efeitos/gota.png',
            atlasURL: 'efeitos/gota.json',
          },
        ],
      },
      meta: { generated: 'atelier' },
    }

    const { pack, sheets } = splitCharacterSheets(input)

    expect([...sheets.keys()]).toEqual(['personagem_homem__corpo', 'personagem_homem__botas'])
    expect(sheets.get('personagem_homem__corpo')).toEqual({
      textureURL: 'personagens/homem/corpo.png',
      atlasURL: 'personagens/homem/corpo.json',
    })
    expect(pack.atelier?.files?.map((f) => f.key)).toEqual([
      'pecas',
      'tiles_chao',
      'personagem_homem__camadas',
      'efeito_gota',
    ])
    expect(pack.meta).toEqual({ generated: 'atelier' })
  })
})

describe('the exported pack', () => {
  const root = new URL('../../public/assets/atelier/', import.meta.url)
  const source = JSON.parse(readFileSync(new URL('phaser/pack.json', root), 'utf8')) as AssetPack
  const { pack, sheets } = splitCharacterSheets(source)
  const files = Object.values(pack).flatMap((section) => section.files ?? [])
  const expectSheetsOf = (look: CharacterLook): void => {
    const url = files.find((file) => file.key === layersInfoKey(look))?.url
    if (!url) throw new Error('Missing wardrobe: ' + layersInfoKey(look))
    const info = JSON.parse(readFileSync(new URL(url, root), 'utf8')) as CharacterLayersInfo
    for (const key of layerKeys(look, info)) expect(sheets.has(key), key).toBe(true)
  }

  it('has every starter option in every skin tone', () => {
    for (const body of CHARACTER_BODIES) {
      const wearing = STARTER_WEAR.flatMap((slot) =>
        slot.itemsByBody[body].flatMap((item) =>
          slot.colours.map((colour) => ({ item, variant: variantOf(item, colour) })),
        ),
      )
      for (const tone of [undefined, ...CHARACTER_TONES]) expectSheetsOf({ body, tone, wearing })
    }
  })

  it.each(Object.values(VILLAGE_NPCS))('has all that $name wears', ({ look }) => expectSheetsOf(look))
})
