import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { drawingFrame, GATE_LOOKS } from './gateDecorations'

const atlas = join(dirname(fileURLToPath(import.meta.url)), '../../public/assets/atelier/phaser/pecas.json')
const { frames } = JSON.parse(readFileSync(atlas, 'utf8')) as { frames: Record<string, unknown> }

it('has every drawing the gate decorations play', () => {
  const played = Object.entries(GATE_LOOKS).flatMap(([id, { day, night = [] }]) =>
    [...day, ...night].map(({ drawing }) => drawingFrame(id, drawing)),
  )
  expect(played.filter((frame) => !(frame in frames))).toEqual([])
})
