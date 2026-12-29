import { expect, it, vi } from 'vitest'

const { Sprite } = vi.hoisted(() => ({
  Sprite: class {
    playing = true
    frame = 'pilha_vento-balao-de-enfeite 2'
    constructor(readonly name: string) {}
    setRenderNodeRole() {}
    stop() {
      this.playing = false
      return this
    }
    setFrame(frame: string) {
      this.frame = frame
      return this
    }
  },
}))
vi.mock('phaser', () => ({
  default: { GameObjects: { Sprite }, Renderer: { WebGL: { RenderNodes: { SubmitterQuad: class {} } } } },
}))

import { shelterFromWind } from './windBend'

it('stands a decoration still on its own picture inside a building, though the wind blows outside', () => {
  const balloon = new Sprite('balao-de-enfeite')
  shelterFromWind(balloon as never)
  expect(balloon).toMatchObject({ playing: false, frame: 'balao-de-enfeite' })
})
