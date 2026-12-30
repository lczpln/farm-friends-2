/** "Trilha, Morro e rio": the places players share outside the village. */
import { FARM_POOL_CAP, FOREST_FULL_POOL, FOREST_RANKING, REPUTATION_POINTS, STALL, spotOf } from '@ff2/shared'
import { SECTION } from '../constants'
import { FRIENDS, GUIDE_SECTION, PLACES } from '../guideTexts'
import { ANCHOR, itemId } from '../itemLinks'
import { bullets, heading3, paper, seeAlso, wikiSection } from './section'

export function placesSection(): HTMLElement {
  const text = GUIDE_SECTION.lugares
  const { trail, stall, hill, river } = PLACES
  const points = REPUTATION_POINTS
  return wikiSection(
    SECTION.places,
    text.title,
    text.icon,
    paper(
      heading3(PLACES.trailTitle, 'andar'),
      bullets([trail.where, trail.gates, trail.neighbours, trail.biomes, trail.home]),
      heading3(PLACES.stallTitle, 'barraquinha', ANCHOR.stall),
      bullets([
        stall.where,
        stall.sell(STALL.slots),
        stall.price(STALL.priceBand.min, STALL.priceBand.max),
        stall.away,
        stall.collect,
        stall.back,
        stall.buy(STALL.perBuyerDay, STALL.perBuyerStallDay),
      ]),
      heading3(PLACES.hillTitle, 'bioma-mata', ANCHOR.hill),
      bullets([
        hill.where,
        hill.rain,
        hill.plant,
        hill.farm(FARM_POOL_CAP),
        hill.full(FOREST_FULL_POOL),
        hill.sign(FOREST_RANKING.shownRows),
        seeAlso(
          hill.reputation(-points.forestFelled, -points.forestStumpPulled, points.forestPlanted),
          itemId(ANCHOR.reputation),
          FRIENDS.reputationTitle,
        ),
      ]),
      heading3(PLACES.riverTitle, 'desbloqueio-ponte'),
      bullets([river.open(spotOf('estrada').level), river.fish, river.show]),
    ),
  )
}
