import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { BACKDROP_LIFE, BACKDROP_SIDES, ENTRY_DEPTH } from '../../constants/entry'
import { PIECES_FILE_PREFIX, liveSceneInfoKey, type LiveSceneInfo } from '../../constants/entryArt'
import { PIECE_LOOPS } from '../../constants/motion'
import { addAtlasLoop } from '../../world/atlasLoop'
import { windOver } from '../../world/SceneWind'
import { bendInWind } from '../../world/windBend'
import { flyDistantBirds, type SkyBand } from './DistantBirds'

const MS_PER_SECOND = 1000
const SKY_KIND = 'sky'
const PNG_SUFFIX = '.png'

type Placement = LiveSceneInfo['placements'][number]
type SpriteInfo = LiveSceneInfo['sprites'][number]
type Piece = Phaser.GameObjects.Image | Phaser.GameObjects.Sprite
type Drawn = Piece | Phaser.GameObjects.TileSprite | Phaser.GameObjects.Container | Phaser.GameObjects.Rectangle

/** A live backdrop on screen: every part sits at its screen px (the container stays at the origin). */
export interface LiveBackdrop {
  container: Phaser.GameObjects.Container
  /** The placed pieces (trees, bushes, the house...), at their foot: the air's life and the lights read them. */
  pieces: Piece[]
  /** The picture's rectangle on screen, and where its sky band ends (the ground starts below it). */
  bounds: { x: number; y: number; width: number; height: number }
  skyBottom: number
}

/** A point of the scene's own px moved onto the screen. */
interface Offset {
  x: number
  y: number
}

/**
 * A screen scene drawn by the game from atelier's placements instead of its flat picture, so it lives: the sky band
 * drifts sideways (its clouds wrap, atelier sky puffs `wrap`), birds cross it far away (DistantBirds), and grass, bushes
 * and trees sway in calm air (PIECE_LOOPS, WIND_BENDS). Everything is drawn in atelier's order (background layers, then
 * each placement's shadow and sprite), so it looks like the picture when still. Laid like addBackdrop: centred across,
 * from `top` (0: the screen's top); a wider screen gets the sky and ground on both sides too (BACKDROP_SIDES).
 * Returns undefined when the scene's info is not loaded (the caller keeps the flat picture).
 */
export function addLiveBackdrop(scene: Phaser.Scene, sceneId: string, top = 0): LiveBackdrop | undefined {
  const info = liveSceneInfo(scene, sceneId)
  if (!info || !scene.textures.exists(PIECES_ATLAS_KEY)) return undefined
  const at: Offset = { x: Math.round(scene.scale.width / 2) - Math.floor(info.art[0] / 2), y: top }
  const sides = Math.max(0, Math.ceil((scene.scale.width / info.art[0] - 1) / 2))
  const parts: Drawn[] = []
  const pieces: Piece[] = []
  let sky: Phaser.GameObjects.TileSprite | undefined
  let birds: Phaser.GameObjects.Container | undefined
  for (const layer of info.backgroundLayers) {
    const x = layer.at[0] + at.x
    const y = layer.at[1] + at.y
    if (layer.kind === SKY_KIND) {
      sky = scene.add
        .tileSprite(x - sides * layer.art[0], y, (2 * sides + 1) * layer.art[0], layer.art[1], layer.file)
        .setOrigin(0, 0)
      birds = scene.add.container(0, 0)
      if (y > 0) parts.push(skyAbove(scene, layer.file, y))
      parts.push(sky, birds)
      continue
    }
    for (let side = -sides; side <= sides; side++) {
      const ground = scene.add.image(x + side * layer.art[0], y, layer.file).setOrigin(0, 0)
      parts.push(ground.setFlipX(isMirrored(side)))
    }
  }
  for (const item of [...info.placements, ...sidePlacements(info, sides, scene.scale.width)].sort(
    (a, b) => a.y - b.y,
  )) {
    const sprite = info.sprites[item.sprite]
    if (!sprite) continue
    const placement = { ...item, x: item.x + at.x, y: item.y + at.y }
    if (sprite.shadow) parts.push(addFilePicture(scene, sprite, sprite.shadow, placement))
    const piece = addPiece(scene, sprite, placement)
    // The piece's name, whatever frame a swaying one shows (pieceNameOf reads it).
    piece.setName(loopName(placement))
    parts.push(piece)
    pieces.push(piece)
  }
  const container = scene.add.container(0, 0, parts).setDepth(ENTRY_DEPTH.backdrop)
  blowSoftly(scene)
  if (sky) driftSky(scene, sky)
  if (sky && birds) flyDistantBirds(scene, birds, skyBand(sky))
  const bounds = { x: at.x, y: at.y, width: info.art[0], height: info.art[1] }
  return { container, pieces, bounds, skyBottom: sky ? sky.y + sky.height : at.y }
}

/** Every other copy of the picture to the side is mirrored, so its ground meets the one beside it. */
const isMirrored = (side: number): boolean => side % 2 !== 0

/** The wild pieces of the copies to each side of the picture (BACKDROP_SIDES), in the picture's own px. */
function sidePlacements(info: LiveSceneInfo, sides: number, screenWidth: number): Placement[] {
  const width = info.art[0]
  const outside = Math.floor((screenWidth - width) / 2)
  const wild = info.placements.filter((item) => BACKDROP_SIDES.pieces.test(item.piece))
  const found: Placement[] = []
  const { clearOfEdge } = BACKDROP_SIDES
  for (let side = -sides; side <= sides; side++) {
    if (side === 0) continue
    for (const item of wild) {
      const x = side * width + (isMirrored(side) ? width - item.x : item.x)
      const beyond = x < 0 ? -x : x - width
      if (beyond > clearOfEdge && beyond < outside - clearOfEdge) found.push({ ...item, x })
    }
  }
  return found
}

/** A live backdrop's info (atelier's placements), if it is loaded: its size is known before anything is drawn. */
export function liveSceneInfo(scene: Phaser.Scene, sceneId: string): LiveSceneInfo | undefined {
  return scene.cache.json.get(liveSceneInfoKey(sceneId)) as LiveSceneInfo | undefined
}

/**
 * A tall screen keeps the ground at its bottom (Lucas 2026-12-10, critic: the speech box never sits on black), so the
 * sky goes on above the picture in its top row's colour.
 */
function skyAbove(scene: Phaser.Scene, file: string, skyTop: number): Phaser.GameObjects.Rectangle {
  const colour = scene.textures.getPixel(0, 0, file)?.color ?? 0
  return scene.add.rectangle(0, 0, scene.scale.width, skyTop, colour).setOrigin(0, 0)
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

/** These screens have no weather: calm air, as the drawn sways are played. */
function blowSoftly(scene: Phaser.Scene): void {
  const wind = windOver(scene)
  const blow = (_time: number, deltaMs: number) => wind.blow(deltaMs, 0, wind.swaySpeed)
  scene.events.on(Phaser.Scenes.Events.UPDATE, blow)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, blow))
}

/** The sky layer's rectangle, in the backdrop's px. */
function skyBand(sky: Phaser.GameObjects.TileSprite): SkyBand {
  return { x: sky.x, y: sky.y, width: sky.width, height: sky.height }
}

/** The placement's piece: its wind sway when it has one, else its still picture. */
function addPiece(scene: Phaser.Scene, sprite: SpriteInfo, placement: Placement): Piece {
  const loopKey = PIECE_LOOPS[loopName(placement)]
  if (!loopKey || !addAtlasLoop(scene, PIECES_ATLAS_KEY, loopKey)) {
    const still = addStill(scene, sprite, placement)
    bendInWind(still)
    return still
  }
  const swaying = scene.add.sprite(placement.x, placement.y, PIECES_ATLAS_KEY, `${loopKey} 0`)
  windOver(scene).sway(swaying, loopKey)
  return flipAboutFoot(swaying, placement)
}

/**
 * A still piece: its atlas frame (`pecas/<frame>.png` in the info; the frame carries its pivot). A flipped piece is
 * its own picture in the export; the game mirrors the piece's atlas frame instead, or loads that picture.
 */
function addStill(scene: Phaser.Scene, sprite: SpriteInfo, placement: Placement): Piece {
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
function addFilePicture(scene: Phaser.Scene, sprite: SpriteInfo, file: string, placement: Placement): Piece {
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
