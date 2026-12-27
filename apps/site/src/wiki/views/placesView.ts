/** "Trilha, Morro e rio": the places players share outside the village. */
import { FARM_POOL_CAP, FOREST_FULL_POOL, FOREST_RANKING, REPUTATION_POINTS, STALL, spotOf } from '@ff2/shared'
import { SECTION } from '../constants'
import { GUIDE_SECTION, PLACES } from '../guideTexts'
import { bullets, heading3, paper, wikiSection } from './section'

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
      heading3(PLACES.stallTitle, 'barraquinha'),
      bullets([
        stall.where,
        stall.sell(STALL.slots),
        stall.price(STALL.priceBand.min, STALL.priceBand.max),
        stall.away,
        stall.collect,
        stall.back,
        stall.buy(STALL.perBuyerDay, STALL.perBuyerStallDay),
      ]),
      heading3(PLACES.hillTitle, 'bioma-mata'),
      bullets([
        hill.where,
        hill.rain,
        hill.plant,
        hill.farm(FARM_POOL_CAP),
        hill.full(FOREST_FULL_POOL),
        hill.sign(FOREST_RANKING.shownRows),
        hill.reputation(-points.forestFelled, -points.forestStumpPulled, points.forestPlanted),
      ]),
      heading3(PLACES.riverTitle, 'desbloqueio-ponte'),
      bullets([river.open(spotOf('estrada').level), river.fish, river.show]),
    ),
  )
}
