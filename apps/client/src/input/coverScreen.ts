import type Phaser from 'phaser'

type Cover = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Depth

/** Phaser's own list of what takes input in a scene. */
interface InputList {
  _list: Phaser.GameObjects.GameObject[]
}

const depthOf = (object: Phaser.GameObjects.GameObject): number => {
  let top: Phaser.GameObjects.GameObject = object
  while (top.parentContainer) top = top.parentContainer
  return (top as Cover).depth
}

/**
 * While something covers the whole screen, a finger is only looked for on it and on what is above it. Phaser asks every
 * object of the scene at each move, and a piece under the finger answers by its pixels: the browser may have to unpack
 * the whole atlas again for that, which stopped a drag for a fifth of a second on a slow phone. Returns what uncovers it.
 */
export function coverScreen(scene: Phaser.Scene, cover: Cover): () => void {
  const input = scene.input as Phaser.Input.InputPlugin & InputList
  const original = input.hitTestPointer
  const covered: typeof original = (pointer) => {
    const all = input._list
    input._list = all.filter((object) => depthOf(object) >= cover.depth)
    try {
      return original.call(input, pointer)
    } finally {
      input._list = all
    }
  }
  input.hitTestPointer = covered
  return () => {
    // A scene that shut down meanwhile has put its own back already.
    if (input.hitTestPointer === covered) input.hitTestPointer = original
  }
}
