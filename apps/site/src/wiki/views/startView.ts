/** "Como começar": the first day, the controls, daily routine and mobile notifications. */
import { HARVEST_ALERT, MAX_WAITING_CHORES, STARTING_REIS } from '@ff2/shared'
import { SEARCH_ATTR, SECTION } from '../constants'
import { el } from '../dom'
import { duration, listed, number, reis } from '../format'
import { GUIDE_SECTION, START } from '../guideTexts'
import { ANCHOR, itemId } from '../itemLinks'
import { DAY_HOURS, firstCrop, starterSeeds, type RoutineTime } from '../model/routine'
import { bullets, heading3, note, pair, paper, sectionLink, steps, table, wikiSection } from './section'

const ROUTINE = Object.keys(DAY_HOURS) as RoutineTime[]

export function startSection(): HTMLElement {
  const { title, icon } = GUIDE_SECTION.comeco
  const { day, meanwhile, controls, desktop, alerts } = START
  const { tap, paint, queue, queueOrder, ...looking } = controls
  const byTouch = [tap, paint, queue(number(MAX_WAITING_CHORES)), queueOrder, ...Object.values(looking)]
  const seeds = listed(starterSeeds().map((seed) => `${number(seed.qty)} sementes de ${seed.name.toLowerCase()}`))
  const routineText = (time: RoutineTime) =>
    time === 'morning'
      ? el(
          'span',
          {},
          START.routine.morning,
          sectionLink(itemId(ANCHOR.spout), START.routineSpout.label),
          START.routineSpout.after,
        )
      : START.routine[time]
  return wikiSection(
    SECTION.start,
    title,
    icon,
    paper(
      heading3(START.dayTitle, 'semente'),
      steps([
        day.plant(reis(STARTING_REIS), seeds),
        day.water,
        day.wait(firstCrop.name, duration(firstCrop.growMs)),
        day.harvest,
        day.sell,
        day.again,
      ]),
      heading3(START.meanwhileTitle, 'machado'),
      bullets(Object.values(meanwhile)),
    ),
    pair(
      paper(heading3(START.controlsTitle, 'mao-apontar'), bullets(byTouch, 'controles')),
      paper(heading3(START.desktopTitle, 'andar'), bullets(Object.values(desktop), 'controles teclado pc')),
    ),
    paper(
      heading3(START.routineTitle, 'relogio'),
      table(
        START.routineHead,
        ROUTINE.map((time) => [`${DAY_HOURS[time]}h`, routineText(time)]),
      ),
      note(START.routineNote),
      bullets([START.back]),
    ),
    paper(
      heading3(START.alertsTitle, 'sino', ANCHOR.notifications),
      el('p', { [SEARCH_ATTR.extra]: alerts.search }, alerts.enable),
      el('p', {}, alerts.whatLead),
      bullets(Object.values(alerts.what), alerts.search),
      note(
        alerts.harvestPace(
          duration(HARVEST_ALERT.afterLeavingMs),
          duration(HARVEST_ALERT.betweenMs),
          HARVEST_ALERT.unanswered,
        ),
      ),
    ),
  )
}
