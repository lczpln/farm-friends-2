import { describe, expect, it } from 'vitest'
import { splitCharacterSheets, type AssetPack } from './characterPack'

describe('splitCharacterSheets', () => {
  const pack: AssetPack = {
    atelier: {
      files: [
        { type: 'atlas', key: 'pecas', textureURL: 'phaser/pecas.png', atlasURL: 'phaser/pecas.json' },
        { type: 'json', key: 'personagem_homem__camadas', url: 'personagens/homem/camadas.json' },
        {
          type: 'aseprite',
          key: 'personagem_homem__corpo',
          textureURL: 'personagens/homem/corpo.png',
          atlasURL: 'personagens/homem/corpo.json',
        },
      ],
    },
    meta: { generated: 'atelier' },
  }

  it('keeps every file but the character sheets in the pack', () => {
    const { pack: eager } = splitCharacterSheets(pack)
    expect(eager.atelier!.files!.map((file) => file.key)).toEqual(['pecas', 'personagem_homem__camadas'])
    expect(eager.meta).toEqual(pack.meta)
  })

  it('keeps the character sheets by key, to load the ones a look wears', () => {
    const { sheets } = splitCharacterSheets(pack)
    expect([...sheets.keys()]).toEqual(['personagem_homem__corpo'])
    expect(sheets.get('personagem_homem__corpo')?.textureURL).toBe('personagens/homem/corpo.png')
  })
})
