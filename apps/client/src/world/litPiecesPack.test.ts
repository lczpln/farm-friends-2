import { describe, expect, it } from 'vitest'
import type { AssetPack } from '../entities/characterPack'
import { useLitPieces } from './litPiecesPack'

describe('useLitPieces', () => {
  const painted = { type: 'atlas', key: 'pecas', textureURL: 'phaser/pecas.png', atlasURL: 'phaser/pecas.json' }
  const lit = {
    type: 'atlas',
    key: 'pecas_luz',
    textureURL: 'phaser/pecas_cor.png',
    normalMap: 'phaser/pecas_n.png',
    atlasURL: 'phaser/pecas.json',
  }

  it('loads the lit atlas under the pieces key and leaves the painted one out', () => {
    const pack: AssetPack = { atelier: { files: [painted, lit] }, meta: { generated: 'atelier' } }
    const out = useLitPieces(pack)
    expect(out.atelier!.files).toEqual([{ ...lit, key: 'pecas' }])
    expect(out.meta).toEqual(pack.meta)
  })

  it('keeps the painted atlas when the export has no lit one', () => {
    const pack: AssetPack = { atelier: { files: [painted] } }
    expect(useLitPieces(pack)).toBe(pack)
  })
})
