import { collectCheese, pressMilk } from './press'
import { eatDish } from './meals'
import { bake, collectBatch, growOvenQueue } from './oven'
import { cook, growStoveQueue, takeFromStove } from './stove'
import { startNursery, collectSapling } from './nursery'

import { grindCorn, collectFlour } from './monjolo'
import { craftMachine, collectMachine } from './machines'
import { orderRepair, repairLevelOf, REPAIR_REFUSAL } from '../repairs/repairs'
import { canExtendBica } from '../layout/placement'
import { confirmBuild } from '../layout/construction'
import { settleEnergy } from '../energy/energy'
import { equipFishingGear } from '../fishing/gear'
import type { GardenStep } from '../farming/garden'
import { buyGardenStep } from '../farming/gardenGate'
import { buyFromCrate, settleSeedCrate } from '../farming/seedCrate'
import { collectShipping, markPayoutSeen, shipItem, unshipItem } from '../farming/shipping'
import { bicaMorning, type BicaRun } from '../farming/bica'
import { settleField } from '../farming/settleField'
import {
  harvestPlot,
  plantSeed,
  refillCan,
  tillPlot,
  waterPlot,
  applyTilesToGround,
  FARM_REFUSAL,
  type FarmContext,
  type FarmRefusal,
  type HarvestYield,
} from '../farming/plots'
import { tillArea, waterArea, type AreaCell } from '../farming/workArea'
import { openGift } from '../social/gifts'
import type { ReadMail } from '../mail/readMail'
import { bringMail } from '../mail/bringMail'
import { readLetter } from '../mail/letters'
import { claimOrder } from '../mail/parcels'
import { queueBrejoLetter } from '../mail/brejoLetter'
import { queueMineLetter } from '../mine/mineEntrance'
import { buyChestStep, storeInChest, storeMatchingInChest, takeOutOfChest } from '../inventory/chest'
import { feedAnimal, settleAnimals } from '../animals/animals'
import { milkAnimal } from '../barn/barn'
import { placeDecoration, storeDecoration } from '../layout/decoration'
import { layFence, storeFence } from '../layout/fenceRules'
import { movePiece } from '../layout/moveRules'
import { grindFeed, storeInSilo, takeEgg } from '../coop/coop'
import { buildNest, wetDawns } from '../decoration/nest'
import { castLine, reelIn, type CatchResult } from '../fishing/fishing'
import type { BuildWhat, CastLine, LevelProgress } from '../player/PlayerDoc'
import { totalXpToReach } from '../progress/level'
import { openJar, seePlayer, touchPlayer } from '../progress/rested'
import { settleStorms, stormsPassed } from '../wilds/storm'
import { growWilds } from '../wilds/wildGrowth'
import { cutWild, type CutResult } from '../wilds/wilds'
import { plantTree } from '../wilds/treePlanting'
import { advanceTour, skipTour } from '../tour/firstDayTour'
import { blessPlot, readLuckNote } from '../social/luck'
import { readTheftNote, robMilk, robNest, robPlot, type StolenUnit } from '../social/theft'
import { settleBuilds } from '../builds/builds'
import { FARM_COMMAND, type FarmCommand } from './farmCommand'

/** What running a command did, for the caller's sound and motion. The doc itself is the state. */
export interface CommandOutcome {
  bica?: BicaRun
  readMail?: ReadMail
  refusal: FarmRefusal | null
  harvest?: HarvestYield
  /** Réis the shipping box paid while settling. */
  paid?: number
  /** Letters Danilo's round put in the mailbox while settling (#289). */
  letters?: number
  /** The line just cast (its bite, as the server rolled it). */
  cast?: CastLine
  /** What reeling in caught, or how the fish got away. */
  catch?: CatchResult
  /** What a blow on a wild piece did (felled, drops, XP). */
  cut?: CutResult
  /** The fence step the garden grew by (#139). */
  gardenStep?: GardenStep
  /** The doc key of the tree seed just planted (#150). */
  planted?: number
  /** The builds that finished on the tick (#242): the farm's celebration plays for each. */
  built?: BuildWhat[]
  /** The doc keys of wild things that grew by themselves on the tick (#147), or that a storm dropped (#305). */
  grown?: number[]
  /** The map trees a storm blew down on the tick (#305). */
  fell?: number[]
  /** The placed id of the nest an ovenbird built on the gate at dawn, on the tick. */
  nest?: number
  /** What a friend took from the plot (#191). */
  stolen?: StolenUnit
  /** The plots a till or water with an area worked (#401), centre first. */
  worked?: AreaCell[]
  /** Farm XP the command gave, whatever the work (#404: one Nível fed by all of it); absent when none. */
  xpGain?: XpGain
}

export interface XpGain {
  xp: number
  levelsGained: number
  /** The Nível after it. */
  level: number
}

const ALLOWED: CommandOutcome = { refusal: null }

/**
 * Runs one command on a farm (validate -> decide -> apply, all synchronous). The same call is the client's
 * prediction and the server's truth; given the same doc, ground, time and dice it changes them the same way.
 */
export function runFarmCommand(ctx: FarmContext, command: FarmCommand): CommandOutcome {
  const before = { ...ctx.doc.progress }
  const result = runRules(ctx, command)
  if (result.refusal !== null) return result
  advanceTour(ctx, command)
  const xpGain = gainBetween(before, ctx.doc.progress)
  return xpGain ? { ...result, xpGain } : result
}

/** The farm XP between two moments of a doc's progress, or null when none was gained. */
export function gainBetween(before: LevelProgress, after: LevelProgress): XpGain | null {
  const xp = totalXpToReach(after.level) + after.xp - (totalXpToReach(before.level) + before.xp)
  if (xp <= 0) return null
  return { xp, levelsGained: after.level - before.level, level: after.level }
}

function runRules(ctx: FarmContext, command: FarmCommand): CommandOutcome {
  const { energy } = ctx.doc
  const type = command.type
  if (command.type === FARM_COMMAND.deitar || command.type === FARM_COMMAND.acordar) {
    const lieDown = type === FARM_COMMAND.deitar
    if (lieDown === !!energy.sleep) return outcome(FARM_REFUSAL.locked)
    settleEnergy(energy, ctx.now)
    energy.sleep = lieDown ? { bedTier: 0, since: ctx.now } : null
    // The hours in bed fill the porch jar like the hours away, the game open or not (Lucas 2026-12-25).
    if (lieDown) touchPlayer(ctx.doc.progress, ctx.now)
    else seePlayer(ctx.doc.progress, ctx.now)
    return ALLOWED
  }
  // Background settlements and dismissing a notice are independent of the farmer's actions.
  if (
    energy.sleep &&
    ![
      FARM_COMMAND.tick,
      FARM_COMMAND.robbed,
      FARM_COMMAND.blessed,
      FARM_COMMAND.announcePayout,
      FARM_COMMAND.readNote,
      FARM_COMMAND.readThefts,
      FARM_COMMAND.openJar,
    ].some((t) => t === type)
  )
    return outcome(FARM_REFUSAL.locked)
  switch (command.type) {
    case FARM_COMMAND.till:
      if (command.rainAt !== undefined) ctx = { ...ctx, rainAt: command.rainAt }
      if (command.area) return areaOutcome(tillArea(ctx, command.u, command.v, command.area))
      return outcome(tillPlot(ctx, command.u, command.v))
    case FARM_COMMAND.plant:
      return outcome(plantSeed(ctx, command.u, command.v, command.seedId))
    case FARM_COMMAND.water:
      if (command.area) return areaOutcome(waterArea(ctx, command.u, command.v, command.area))
      return outcome(waterPlot(ctx, command.u, command.v))
    case FARM_COMMAND.harvest: {
      const result = harvestPlot(ctx, command.u, command.v)
      return typeof result === 'string' ? outcome(result) : { refusal: null, harvest: result }
    }
    case FARM_COMMAND.refill:
      refillCan(ctx.doc)
      return ALLOWED
    case FARM_COMMAND.ship:
      return outcome(shipItem(ctx.doc, command.itemId, command.qty, command.quality, ctx.now))
    case FARM_COMMAND.unship:
      return outcome(unshipItem(ctx.doc, command.itemId, command.qty, command.quality, ctx.now))
    case FARM_COMMAND.buySeed:
      return outcome(buyFromCrate(ctx.doc, command.seedId, command.qty, ctx.now, ctx.random ?? Math.random))
    case FARM_COMMAND.equipFishingGear: {
      const refusal = equipFishingGear(ctx.doc, command.itemId, ctx.now)
      if (!refusal) return ALLOWED
      if (refusal === 'level') return outcome(FARM_REFUSAL.locked)
      if (refusal === 'casting') return outcome(FARM_REFUSAL.tooSoon)
      return outcome(refusal === 'full' ? FARM_REFUSAL.bagFull : FARM_REFUSAL.notEnoughItems)
    }
    case FARM_COMMAND.cast: {
      const result = castLine(ctx, command.rain === true)
      return typeof result === 'string' ? outcome(result) : { refusal: null, cast: result }
    }
    case FARM_COMMAND.reel: {
      const result = reelIn(ctx, command)
      return typeof result === 'string' ? outcome(result) : { refusal: null, catch: result }
    }
    case FARM_COMMAND.cut: {
      const result = cutWild(ctx, command.pieceId, command.fells)
      return typeof result === 'string' ? outcome(result) : { refusal: null, cut: result }
    }
    case FARM_COMMAND.plantTree: {
      const result = plantTree(ctx, command.u, command.v, command.sapling)
      return typeof result === 'string' ? outcome(result) : { refusal: null, planted: result }
    }
    case FARM_COMMAND.growGarden: {
      const result = buyGardenStep(ctx, command.garden, command.plots)
      return typeof result === 'string' ? outcome(result) : { refusal: null, gardenStep: result }
    }
    case FARM_COMMAND.announcePayout:
      if (ctx.doc.shipping.lastPayout) ctx.doc.shipping.lastPayout.paidInPerson = true
      return ALLOWED
    case FARM_COMMAND.readNote:
      markPayoutSeen(ctx.doc)
      return ALLOWED
    case FARM_COMMAND.readThefts:
      readTheftNote(ctx.doc)
      readLuckNote(ctx.doc)
      return ALLOWED
    case FARM_COMMAND.readBuild:
      if (ctx.doc.buildDeliveries?.[0]?.startedAt === command.startedAt) ctx.doc.buildDeliveries.shift()
      return ALLOWED
    case FARM_COMMAND.openJar:
      openJar(ctx.doc.progress)
      return ALLOWED
    case FARM_COMMAND.skipTour:
      skipTour(ctx.doc)
      return ALLOWED
    case FARM_COMMAND.robbed: {
      const result =
        command.animal !== undefined
          ? robMilk(ctx, command.animal, command.thief, command.away, command.sky)
          : command.hen === undefined
            ? robPlot(ctx, command.u, command.v, command.thief, command.away, command.sky)
            : robNest(ctx, command.hen, command.thief, command.away, command.sky)
      return typeof result === 'string' ? { refusal: result } : { refusal: null, stolen: result }
    }
    case FARM_COMMAND.blessed:
      return outcome(blessPlot(ctx, command.u, command.v, command.friend, command.away, command.sky))
    case FARM_COMMAND.alimentar:
      return outcome(feedAnimal(ctx.doc, command.target))
    case FARM_COMMAND.prensar:
      return outcome(pressMilk(ctx.doc, command.press, command.milk, command.tier, ctx.now))
    case FARM_COMMAND.pegarQueijo:
      return outcome(collectCheese(ctx.doc, command.press, ctx.now))
    case FARM_COMMAND.moer: {
      const mill = ctx.doc.layout.placed.find(
        (p) => p.id === command.placed && p.map === ctx.doc.location.mapId && p.frame === 'moedor',
      )
      return outcome(
        !mill ? FARM_REFUSAL.notMovable : mill.grind ? FARM_REFUSAL.machineBusy : grindFeed(ctx.doc, command.item),
      )
    }
    case FARM_COMMAND.pegarOvo:
      return outcome(takeEgg(ctx.doc, command.hen))
    case FARM_COMMAND.guardarNoSilo:
      return outcome(storeInSilo(ctx.doc, command.portions))
    case FARM_COMMAND.ordenhar:
      return outcome(milkAnimal(ctx.doc, command.animal))
    case FARM_COMMAND.claimOrder:
    case FARM_COMMAND.openGift: {
      const mail =
        command.type === FARM_COMMAND.openGift
          ? openGift(ctx.doc, command.id, ctx.now)
          : claimOrder(ctx.doc, command.id, ctx.now, command.itemId)
      if (mail === null) return ALLOWED
      return typeof mail === 'string' ? outcome(mail) : { refusal: null, readMail: mail }
    }
    case FARM_COMMAND.readLetter: {
      const letter = ctx.doc.mailbox.find((entry) => entry.id === command.id)
      if (!letter || !readLetter(ctx.doc, command.id, ctx.now)) return outcome(FARM_REFUSAL.noLetter)
      if (letter.attachments) return ALLOWED
      return { refusal: null, readMail: { ...letter, readAt: ctx.now } }
    }
    case FARM_COMMAND.guardarNoBau:
      return outcome(storeInChest(ctx.doc, command.index, command.qty))
    case FARM_COMMAND.pegarDoBau:
      return outcome(takeOutOfChest(ctx.doc, command.index, command.qty))
    case FARM_COMMAND.guardarIguais:
      return outcome(storeMatchingInChest(ctx.doc))
    case FARM_COMMAND.aumentarBau:
      return outcome(buyChestStep(ctx.doc))
    case FARM_COMMAND.comerFornada:
      return outcome(eatDish(ctx.doc, command.product, command.quality, ctx.now))
    case FARM_COMMAND.assar:
      return outcome(bake(ctx.doc, command.product, ctx.now))
    case FARM_COMMAND.retirarFornada:
      return outcome(collectBatch(ctx.doc, ctx.now, command.startedAt))
    case FARM_COMMAND.cozinhar:
      return outcome(cook(ctx.doc, command.product, ctx.now))
    case FARM_COMMAND.tirarDoFogao:
      return outcome(takeFromStove(ctx.doc, ctx.now, command.startedAt))
    case FARM_COMMAND.aumentarFilaDoForno:
      return outcome(growOvenQueue(ctx.doc))
    case FARM_COMMAND.aumentarFilaDoFogao:
      return outcome(growStoveQueue(ctx.doc))
    case FARM_COMMAND.fazerMuda:
      return outcome(startNursery(ctx, command.fruit, command.quality))
    case FARM_COMMAND.pegarMuda:
      return outcome(collectSapling(ctx, command.sapling))
    case FARM_COMMAND.nameDog:
      if (!repairLevelOf(ctx.doc, 'casinha')) return outcome(FARM_REFUSAL.locked)
      ctx.doc.dogName = command.name
      return outcome(null)
    case FARM_COMMAND.moerMilho:
      return outcome(grindCorn(ctx.doc, command.quality, ctx.now))
    case FARM_COMMAND.pegarFuba:
      return outcome(collectFlour(ctx.doc, ctx.now))
    case FARM_COMMAND.construirMaquina:
      return outcome(craftMachine(ctx.doc, command.machine, ctx.now))
    case FARM_COMMAND.pegarMaquina:
      return outcome(collectMachine(ctx.doc, ctx.now))
    case FARM_COMMAND.bica: {
      const { doc, wilds } = ctx
      const { garden, level } = command
      if (!wilds?.map || level !== repairLevelOf(doc, 'bica', garden) + 1) return outcome(FARM_REFUSAL.locked)
      const refusal = orderRepair(
        doc,
        'bica',
        ctx.now,
        true,
        (n) => canExtendBica({ ...ctx, wilds }, n, garden),
        garden,
      )
      if (!refusal) return outcome(null)
      if (refusal === REPAIR_REFUSAL.busy) return outcome(FARM_REFUSAL.workBusy)
      if (refusal === REPAIR_REFUSAL.blocked) return outcome(FARM_REFUSAL.spotTaken)
      if (refusal === REPAIR_REFUSAL.coins) return outcome(FARM_REFUSAL.notEnoughMoney)
      if (refusal === REPAIR_REFUSAL.wood || refusal === REPAIR_REFUSAL.stone)
        return outcome(FARM_REFUSAL.notEnoughItems)
      return outcome(FARM_REFUSAL.locked)
    }
    case FARM_COMMAND.construir:
      return outcome(confirmBuild(ctx, command.what, command.position))
    case FARM_COMMAND.colocar:
      return outcome(placeDecoration(ctx, command.decoration, command.position))
    case FARM_COMMAND.guardar:
      return outcome(storeDecoration(ctx, command.placed))
    case FARM_COMMAND.cercar:
      return outcome(layFence(ctx, command.item, command.runs))
    case FARM_COMMAND.guardarCerca:
      return outcome(storeFence(ctx, command.runs))
    case FARM_COMMAND.mover:
      return outcome(movePiece(ctx, command.piece, command.position))
    case FARM_COMMAND.tick: {
      const storms = command.soil ? stormsPassed(ctx, command.soil) : []
      const dawns = wetDawns(ctx, command.soil)
      const bica = settleField(ctx, ctx.now, command.soil)
      if (command.soil || bica) applyTilesToGround(ctx.ground, ctx.doc, ctx.now)
      const storm = settleStorms(ctx, storms, command.farmers ?? [])
      settleAnimals(ctx.doc, ctx.now)
      const finished = settleBuilds(ctx.doc, ctx.now)
      // If the channel was first repaired after 05:00, do not backdate it to that morning.
      for (const { what } of finished)
        if (typeof what !== 'string' && what.repair === 'bica') {
          const target = what.garden === 'second' ? ctx.doc.layout.secondGarden : ctx.doc
          if (target) target.bicaWateredAt = bicaMorning(ctx.now)
        }
      const built = finished.map((build) => build.what)
      const paid = command.holdShipping ? 0 : collectShipping(ctx.doc, ctx.now)
      queueMineLetter(ctx.doc, ctx.now)
      const letters = bringMail(ctx.doc, finished, ctx.now, command.holdLetters)
      queueBrejoLetter(ctx.doc, ctx.now)
      settleSeedCrate(ctx.doc, ctx.now, ctx.random ?? Math.random)
      const grown = [...storm.grown, ...growWilds(ctx, command.farmers ?? [])]
      const nest = buildNest(ctx, dawns)
      const { fell } = storm
      return {
        refusal: null,
        ...(bica && { bica }),
        ...(paid > 0 && { paid }),
        ...(grown.length > 0 && { grown }),
        ...(fell.length > 0 && { fell }),
        ...(letters > 0 && { letters }),
        ...(built.length > 0 && { built }),
        ...(nest !== undefined && { nest }),
      }
    }
  }
}

function areaOutcome(result: AreaCell[] | FarmRefusal): CommandOutcome {
  return typeof result === 'string' ? { refusal: result } : { refusal: null, worked: result }
}

function outcome(refusal: FarmRefusal | null): CommandOutcome {
  return refusal ? { refusal } : ALLOWED
}
