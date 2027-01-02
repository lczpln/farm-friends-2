import { isBridgeOpen } from '@ff2/shared'
import { FarmClearing } from '../FarmClearing'
import type { WildStagesView } from '../FarmWilds'
import type { FarmMap } from './FarmMap'
import type { FarmSections } from './FarmSections'
import { repairsOf } from './farmView'

/** The farm's trees, rocks and weeds, cleared as he is told, and the ground that everything on the farm blocks. */
export function makeClearing(scene: FarmMap, farm: FarmSections): FarmClearing {
  const { session, map, pieceImages, shadows, player, effects, audio, feel, toast } = scene
  const { interactions, occlusion } = scene
  return new FarmClearing({
    fence: () => [...farm.gardens.footprints(), ...farm.editing.fence.footprints()],
    secondLevel: () => farm.gardens.secondBicaLevel,
    bridgeOpen: () => isBridgeOpen(repairsOf(scene).levels),
    bicaLevel: () => repairsOf(scene).levels.bica ?? 0,
    scene,
    session,
    map,
    pieceImages,
    shadows,
    player,
    effects,
    audio,
    feedback: feel.feedback,
    toast,
    roomView: session.canWork ? undefined : (scene.room?.state as WildStagesView | undefined),
    deeds: scene.remote.deeds,
    shakeLeavesLoose: (tree, look) => scene.ambient.shakeLoose(tree, look),
    falling: (tree) => occlusion.falling(tree),
    toScreen: (world) => feel.space.toScreen(world),
    placed: (pieceId, foot) => interactions.moveFoot(pieceId, foot),
    added: (piece, image) => interactions.addPiece(piece, image),
    redrawn: (image) => occlusion.redrawn(image),
    removed: (pieceId, image) => {
      interactions.removePiece(pieceId)
      occlusion.remove(image)
    },
    refused: (refusal) => farm.hand.workFlow.refused(refusal),
  })
}
