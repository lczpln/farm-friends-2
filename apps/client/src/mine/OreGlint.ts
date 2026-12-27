import { MINE_ORE, type MineRock } from '@ff2/shared'
import type Phaser from 'phaser'
import { ORE_GLINT, ORE_GLINT_TINT } from '../constants/mine'

/** Draws the glint's star once as a texture, from its pixel rows. */
export function glintTexture(scene: Phaser.Scene, tint: number): string {
  const key = `${ORE_GLINT.key}-${tint.toString(16)}`
  if (scene.textures.exists(key)) return key
  const g = scene.make.graphics({}, false)
  ORE_GLINT.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '#') g.fillStyle(ORE_GLINT.core).fillRect(x, y, 1, 1)
      else if (row[x] === '+') g.fillStyle(tint).fillRect(x, y, 1, 1)
    }
  })
  g.generateTexture(key, ORE_GLINT.rows[0]!.length, ORE_GLINT.rows.length)
  g.destroy()
  return key
}

/**
 * A slow blink over an ore rock's vein, drawn over the light map so the ore is found in the dark (#181): the light map
 * multiplies every piece, nuggets included. None on plain stone.
 */
export class OreGlint {
  private readonly star: Phaser.GameObjects.Image
  private readonly blink: Phaser.Tweens.Tween

  /** A glint for a rock, or undefined for plain stone. */
  static over(scene: Phaser.Scene, rock: MineRock, image: Phaser.GameObjects.Image): OreGlint | undefined {
    return rock.ore === MINE_ORE.stone ? undefined : new OreGlint(scene, rock, image)
  }

  private constructor(scene: Phaser.Scene, rock: MineRock, image: Phaser.GameObjects.Image) {
    const tint = ORE_GLINT_TINT[rock.ore as Exclude<typeof rock.ore, 'stone'>]
    // Rocks blink apart and on different sides of their face (the rock's id picks both).
    const side = rock.id % 2 === 0 ? 1 : -1
    const centre = image.getCenter()
    const top = image.y - image.displayHeight * image.originY
    this.star = scene.add
      .image(
        Math.round(centre.x + side * image.displayWidth * ORE_GLINT.sideShare),
        Math.round(top + image.displayHeight * (1 - ORE_GLINT.heightShare)),
        glintTexture(scene, tint),
      )
      .setDepth(ORE_GLINT.depth)
      .setAlpha(0)
    this.blink = scene.tweens.add({
      targets: this.star,
      alpha: 1,
      duration: ORE_GLINT.blinkMs,
      yoyo: true,
      delay: (rock.id * 997) % ORE_GLINT.phaseMs,
      repeat: -1,
      repeatDelay: ORE_GLINT.restMs,
      ease: 'Sine.easeInOut',
    })
  }

  /** Shown while the rock stands for this player; gone with the gravel. */
  setVisible(visible: boolean): void {
    this.star.setVisible(visible)
  }

  destroy(): void {
    this.blink.stop()
    this.star.destroy()
  }
}
