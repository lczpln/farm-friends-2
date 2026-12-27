/** "Roubo": taking from a friend's farm, the day's limits, getting things back and the guard dog. */
import { HARVEST_ALERT, HOUR_MS } from '@ff2/shared'
import { SECTION } from '../constants'
import { duration, number, percent, reis } from '../format'
import { theftFacts } from '../model/theft'
import { SECTION_TEXT, THEFT_GUIDE } from '../texts'
import { bullets, heading3, paper, wikiSection } from './section'

export function theftSection(): HTMLElement {
  const { doghouse, ...facts } = theftFacts
  const { how, limits, recover, dog, alert, search } = THEFT_GUIDE
  return wikiSection(
    SECTION.theft,
    SECTION_TEXT.roubo.title,
    SECTION_TEXT.roubo.icon,
    paper(
      heading3(how.title, 'mao-pegar'),
      bullets(
        [
          how.level(facts.minLevel),
          how.targets,
          how.take(facts.takeSeconds),
          how.stop,
          how.queue,
          how.loot,
          how.pending,
        ],
        search.all,
      ),
      heading3(limits.title, 'cadeado'),
      bullets(
        [
          limits.thief(facts.perThiefDay, facts.perThiefFarmDay),
          limits.farm(percent(facts.victimShare), facts.startPlots, facts.startLimit),
          limits.reset,
          limits.disc,
        ],
        search.limits,
      ),
    ),
    paper(
      heading3(recover.title, 'bolsa'),
      bullets(
        [recover.chase, recover.interrupt, recover.last, recover.bagFull, recover.caught, recover.note],
        search.recover,
      ),
      heading3(dog.title, 'cachorro-latido'),
      bullets(
        [
          dog.repair(doghouse.nivel, reis(doghouse.reis), number(doghouse.wood), duration(doghouse.hours * HOUR_MS)),
          dog.name(facts.dogNameLetters),
          dog.pet,
          dog.bark,
          dog.only,
        ],
        search.dog,
      ),
      heading3(alert.title, 'cesta'),
      bullets(
        [
          alert.ready,
          alert.pace(
            duration(HARVEST_ALERT.afterLeavingMs),
            duration(HARVEST_ALERT.betweenMs),
            HARVEST_ALERT.unanswered,
          ),
        ],
        search.alert,
      ),
    ),
  )
}
