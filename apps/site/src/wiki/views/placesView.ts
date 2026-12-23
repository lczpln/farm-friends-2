/** "Trilha, Morro e rio": the places players share outside the village. */
import {
  FARM_POOL_CAP,
  FOREST_FULL_POOL,
  FOREST_RANKING,
  SUGGESTIONS_MAX,
  SUGGESTION_FRIENDS_BELOW,
  spotOf,
} from '@ff2/shared'
import { SECTION } from '../constants'
import { GUIDE_SECTION, PLACES } from '../guideTexts'
import { bullets, heading3, paper, wikiSection } from './section'

export function placesSection(): HTMLElement {
  const text = GUIDE_SECTION.lugares
  const { trail, hill, river } = PLACES
  return wikiSection(
    SECTION.places,
    text.title,
    text.icon,
    paper(
      heading3(PLACES.trailTitle, 'andar'),
      bullets([
        trail.where,
        trail.gates,
        trail.neighbours(SUGGESTIONS_MAX, SUGGESTION_FRIENDS_BELOW),
        trail.biomes,
        trail.home,
      ]),
      heading3(PLACES.hillTitle, 'semente-arvore'),
      bullets([
        hill.where,
        hill.rain,
        hill.plant,
        hill.farm(FARM_POOL_CAP),
        hill.full(FOREST_FULL_POOL),
        hill.sign(FOREST_RANKING.shownRows),
      ]),
      heading3(PLACES.riverTitle, 'desbloqueio-ponte'),
      bullets([river.open(spotOf('estrada').level), river.fish, river.show]),
    ),
  )
}
