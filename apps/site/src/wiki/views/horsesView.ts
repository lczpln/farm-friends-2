/** "Cavalos": what Guilherme sells, how one rides, and the whistle that brings the horse. */
import { HORSE_GOES_HOME_DAYS, HORSES, HORSE_WHISTLE } from '@ff2/shared'
import { SECTION } from '../constants'
import { multiplier, reis } from '../format'
import { villageFacts } from '../model/village'
import { HORSES_GUIDE, SECTION_TEXT } from '../texts'
import { named } from './materials'
import { bullets, heading3, note, paper, table, wikiSection } from './section'

function horseTable(): HTMLElement {
  const rows = HORSES.map((horse) => [
    named(horse.icon, horse.name, horse.id),
    horse.kind,
    String(horse.nivel),
    reis(horse.reis),
    multiplier(horse.speed),
  ])
  return table(HORSES_GUIDE.head, rows, {
    stack: true,
    about: HORSES.map((horse) => horse.id),
    rowSearch: HORSES_GUIDE.search,
  })
}

export function horsesSection(): HTMLElement {
  const text = SECTION_TEXT.cavalos
  const { ride, whistle } = HORSES_GUIDE
  return wikiSection(
    SECTION.horses,
    text.title,
    text.icon,
    paper(
      note(text.intro),
      horseTable(),
      bullets([HORSES_GUIDE.speed, HORSES_GUIDE.once, HORSES_GUIDE.oneOut], HORSES_GUIDE.search),
    ),
    paper(
      heading3(HORSES_GUIDE.rideTitle, 'sela'),
      bullets(
        [
          ride.mount,
          ride.work,
          ride.doors,
          ride.waits,
          ride.goesHome(HORSE_GOES_HOME_DAYS),
          ride.call(villageFacts.openHour, villageFacts.closeHour),
        ],
        HORSES_GUIDE.search,
      ),
      heading3(HORSES_GUIDE.whistleTitle, HORSE_WHISTLE.itemId, HORSE_WHISTLE.itemId),
      bullets(
        [whistle.buy(HORSE_WHISTLE.nivel, reis(HORSE_WHISTLE.reis)), whistle.use, whistle.where, whistle.keep],
        HORSES_GUIDE.whistleSearch,
      ),
    ),
  )
}
