import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { BACKDROP_LIFE, ENTRY_DEPTH } from '../../constants/entry'
import { PIECES_FILE_PREFIX, liveSceneInfoKey, type LiveSceneInfo } from '../../constants/entryArt'
import { LOOP_SPEED_SPREAD, PIECE_LOOPS } from '../../constants/motion'
import { addAtlasLoop } from '../../world/atlasLoop'
import { loopSpreadAt } from '../../world/loopSpread'
import { flyDistantBirds, type SkyBand } from './DistantBirds'

const MS_PER_SECOND = 1000
const SKY_KIND = 'sky'
const PNG_SUFFIX = '.png'

type Placement = LiveSceneInfo['placements'][number]
type SpriteInfo = LiveSceneInfo['sprites'][number]
type Drawn =
  Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.TileSprite | Phaser.GameObjects.Container

/**
 * A screen scene drawn by the game from atelier's placements instead of its flat picture, so it lives: the sky band
 * drifts sideways (its clouds wrap, atelier sky puffs `wrap`), birds cross it far away (DistantBirds), and grass, bushes and trees play their wind sway
 * (PIECE_LOOPS). Everything is drawn in atelier's order (background layers, then each placement's shadow and sprite),
 * so it looks like the picture when still. Laid like addBackdrop: centred across, from the top.
 * Returns undefined when the scene's info is not loaded (the caller keeps the flat picture).
 */
export function addLiveBackdrop(scene: Phaser.Scene, sceneId: string): Phaser.GameObjects.Container | undefined {
  const info = scene.cache.json.get(liveSceneInfoKey(sceneId)) as LiveSceneInfo | undefined
  if (!info || !scene.textures.exists(PIECES_ATLAS_KEY)) return undefined
  const left = Math.round(scene.scale.width / 2) - Math.floor(info.art[0] / 2)
  const parts: Drawn[] = []
  let sky: Phaser.GameObjects.TileSprite | undefined
  let birds: Phaser.GameObjects.Container | undefined
  for (const layer of info.backgroundLayers) {
    const [x, y] = layer.at
    if (layer.kind === SKY_KIND) {
      sky = scene.add.tileSprite(x, y, layer.art[0], layer.art[1], layer.file).setOrigin(0, 0)
      birds = scene.add.container(0, 0)
      parts.push(sky, birds)
    } else parts.push(scene.add.image(x, y, layer.file).setOrigin(0, 0))
  }
  for (const placement of info.placements) {
    const sprite = info.sprites[placement.sprite]
    if (!sprite) continue
    if (sprite.shadow) parts.push(addFilePicture(scene, sprite, sprite.shadow, placement))
    parts.push(addPiece(scene, sprite, placement))
  }
  const container = scene.add.container(left, 0, parts).setDepth(ENTRY_DEPTH.backdrop)
  if (sky) driftSky(scene, sky)
  if (sky && birds) flyDistantBirds(scene, birds, skyBand(sky))
  return container
}

/** The sky band slides on, whole art px at a time, as long as the screen is up. */
function driftSky(scene: Phaser.Scene, sky: Phaser.GameObjects.TileSprite): void {
  const startedAt = scene.time.now
  const drift = () => {
    const px = Math.floor(((scene.time.now - startedAt) * BACKDROP_LIFE.skyDriftPxPerSecond) / MS_PER_SECOND)
    sky.tilePositionX = px % sky.width
  }
  scene.events.on(Phaser.Scenes.Events.UPDATE, drift)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, drift))
}

/** The sky layer's rectangle, in the backdrop's px. */
function skyBand(sky: Phaser.GameObjects.TileSprite): SkyBand {
  return { x: sky.x, y: sky.y, width: sky.width, height: sky.height }
}

/** The placement's piece: its wind sway when it has one, else its still picture. */
function addPiece(scene: Phaser.Scene, sprite: SpriteInfo, placement: Placement): Drawn {
  const loopKey = PIECE_LOOPS[loopName(placement)]
  const frames = loopKey ? addAtlasLoop(scene, PIECES_ATLAS_KEY, loopKey) : 0
  if (!loopKey || !frames) return addStill(scene, sprite, placement)
  const spread = loopSpreadAt(placement.x, placement.y)
  const swaying = scene.add.sprite(placement.x, placement.y, PIECES_ATLAS_KEY, `${loopKey} 0`).play({
    key: loopKey,
    startFrame: Math.floor(spread * frames),
    timeScale: 1 + (spread * 2 - 1) * LOOP_SPEED_SPREAD,
  })
  return flipAboutFoot(swaying, placement)
}

/**
 * A still piece: its atlas frame (`pecas/<frame>.png` in the info; the frame carries its pivot). A flipped piece is
 * its own picture in the export; the game mirrors the piece's atlas frame instead, or loads that picture.
 */
function addStill(scene: Phaser.Scene, sprite: SpriteInfo, placement: Placement): Drawn {
  const frame = sprite.file.startsWith(PIECES_FILE_PREFIX)
    ? sprite.file.slice(PIECES_FILE_PREFIX.length, -PNG_SUFFIX.length)
    : placement.flip && pieceFrame(scene, placement)
  if (!frame) return addFilePicture(scene, sprite, sprite.file, { ...placement, flip: undefined })
  return flipAboutFoot(scene.add.image(placement.x, placement.y, PIECES_ATLAS_KEY, frame), placement)
}

/**
 * A picture loaded under its own file name, standing on the sprite's pivot. Shadows always come this way: a screen
 * scene lays the export's own shadow picture (the soft `@sombra` ground), not the atlas's dark mask the farm tints.
 */
function addFilePicture(scene: Phaser.Scene, sprite: SpriteInfo, file: string, placement: Placement): Drawn {
  const [pivotX, pivotY] = sprite.pivot
  return scene.add.image(placement.x, placement.y, file).setOrigin(pivotX / sprite.art[0], pivotY / sprite.art[1])
}

/** Mirrors a flipped placement about its foot: the origin moves to the mirrored pivot. */
function flipAboutFoot<T extends Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>(
  drawn: T,
  placement: Placement,
): T {
  if (placement.flip !== 'x') return drawn
  drawn.setFlipX(true).setOrigin(1 - drawn.originX, drawn.originY)
  return drawn
}

/** The atlas frame of a placement's piece: `<piece>_<preset>`, or `<piece>` (a piece's default preset). */
function pieceFrame(scene: Phaser.Scene, placement: Placement): string | undefined {
  const atlas = scene.textures.get(PIECES_ATLAS_KEY)
  const preset = placement.variant && `${placement.piece}_${placement.variant.toLowerCase()}`
  if (preset && atlas.has(preset)) return preset
  return atlas.has(placement.piece) ? placement.piece : undefined
}

/** The PIECE_LOOPS name of a placement: grass tufts loop by preset (`tufo_m`), the rest by piece. */
function loopName(placement: Placement): string {
  return placement.variant ? `${placement.piece}_${placement.variant.toLowerCase()}` : placement.piece
}
