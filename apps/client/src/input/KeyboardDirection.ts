import type Phaser from 'phaser'
import type { Vec2 } from '@ff2/shared'
import { MOVE_KEYS } from '../constants/input'

type KeyList = Phaser.Input.Keyboard.Key[]

/** Reads WASD / arrow keys as a screen direction (-1..1 on each axis), without allocating. */
export class KeyboardDirection {
  private readonly up: KeyList
  private readonly down: KeyList
  private readonly left: KeyList
  private readonly right: KeyList

  constructor(keyboard: Phaser.Input.Keyboard.KeyboardPlugin) {
    const keys = (names: readonly string[]): KeyList => names.map((name) => keyboard.addKey(name))
    this.up = keys(MOVE_KEYS.up)
    this.down = keys(MOVE_KEYS.down)
    this.left = keys(MOVE_KEYS.left)
    this.right = keys(MOVE_KEYS.right)
  }

  read(out: Vec2): Vec2 {
    out.x = Number(anyDown(this.right)) - Number(anyDown(this.left))
    out.y = Number(anyDown(this.down)) - Number(anyDown(this.up))
    return out
  }
}

function anyDown(keys: KeyList): boolean {
  for (const key of keys) if (key.isDown) return true
  return false
}
