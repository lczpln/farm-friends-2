/** "Roubo": taking from a friend's farm, the day's limits, getting things back and the guard dog. */
import { HOUR_MS } from '@ff2/shared'
import { SECTION } from '../constants'
import { duration, number, percent, reis } from '../format'
import { FRIENDS, START } from '../guideTexts'
import { ANCHOR, itemId } from '../itemLinks'
import { theftFacts } from '../model/theft'
import { SECTION_TEXT, THEFT_GUIDE } from '../texts'
import { bullets, heading3, paper, seeAlso, wikiSection } from './section'

export function theftSection(): HTMLElement {
  const { doghouse, ...facts } = theftFacts
  const { how, limits, recover, dog, search } = THEFT_GUIDE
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
          seeAlso(how.reputation, itemId(ANCHOR.reputation), FRIENDS.reputationTitle),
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
          seeAlso(limits.harvestAlert, itemId(ANCHOR.notifications), START.alertsTitle),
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
          seeAlso(dog.bark, itemId(ANCHOR.notifications), START.alertsTitle),
          dog.only,
        ],
        search.dog,
      ),
    ),
  )
}
