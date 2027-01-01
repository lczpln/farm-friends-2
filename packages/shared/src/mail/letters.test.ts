import { describe, expect, it } from 'vitest'
import { startBuild } from '../builds/builds'
import { BUILD_ID } from '../constants/builds'
import { awardXp } from '../progress/awardXp'
import { levelSpan } from '../progress/level'
import { REPAIRS_SOON } from '../constants/repairs'
import { UNLOCK_LETTERS } from './unlockLetters'
import { defaultStarterLook } from '../account'
import { runFarmCommand } from '../commands/runFarmCommand'
import { FARM_COMMAND, parsePlayerCommand } from '../commands/farmCommand'
import { FARM_REFUSAL } from '../farming/plots'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { brazilDay } from '../time/brazilTime'
import { createPlayerDoc } from '../player/createPlayerDoc'
import type { PlayerDoc } from '../player/PlayerDoc'
import {
  areLettersDue,
  deliverLetters,
  hasUnreadLetters,
  lettersNewestFirst,
  queueLetter,
  readLetter,
  UNLOCK,
  unreadLetters,
  hasUnreadMineLetter,
} from './letters'

/** 2026-12-06 22:00 in Brasília. */
const EVENING = Date.UTC(2026, 11, 7, 1)
const HOUR = 3_600_000
const DAY = 24 * HOUR
/** 01:00 in Brasília, after the next midnight. */
const AFTER_MIDNIGHT = EVENING + 3 * HOUR

const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))

/** The rules' view of a farm: its doc on a small plain ground. */
function farm(d: PlayerDoc, now: number) {
  return { doc: d, now, ground: new Ground(tileset, 4, 4) }
}

function doc() {
  return createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('homem'),
    farm: { name: 'S', biome: 'rio', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 0, y: 0 },
    now: EVENING,
  })
}

describe('the midnight round', () => {
  it('delivers Patricia’s offer once after the first coop finishes, even during an offline night', () => {
    const d = doc()
    expect(startBuild(d, BUILD_ID.coop4, null, EVENING - 12 * HOUR)).toBeNull()
    const ready = d.builds[0]!.readyAt
    runFarmCommand(farm(d, ready - 1), { type: FARM_COMMAND.tick })
    expect(d.pendingLetters).toEqual([])
    runFarmCommand(farm(d, AFTER_MIDNIGHT), { type: FARM_COMMAND.tick, holdLetters: true })
    expect(d.coop.size).toBe(4)
    expect(d.pendingLetters).toEqual([{ from: 'patricia', unlock: 'galinhas', queuedAt: ready }])
    runFarmCommand(farm(d, AFTER_MIDNIGHT), { type: FARM_COMMAND.tick })
    expect(d.mailbox).toEqual([expect.objectContaining({ from: 'patricia', unlocks: ['galinhas'] })])
    expect(startBuild(d, BUILD_ID.coop8, null, AFTER_MIDNIGHT)).toBeNull()
    runFarmCommand(farm(d, AFTER_MIDNIGHT + DAY), { type: FARM_COMMAND.tick })
    expect(d.coop.size).toBe(8)
    expect(d.mailbox).toHaveLength(1)
    expect(d.pendingLetters).toEqual([])
  })

  it('brings Ana’s hint of the Brejo at the first midnight after the bridge is mended, only once', () => {
    const d = doc()
    expect(startBuild(d, { repair: 'ponte', level: 1 }, null, EVENING - 12 * HOUR)).toBeNull()
    const { readyAt } = d.builds[0]!
    runFarmCommand(farm(d, readyAt - 1), { type: FARM_COMMAND.tick })
    expect(d.pendingLetters).toEqual([])
    runFarmCommand(farm(d, readyAt), { type: FARM_COMMAND.tick })
    expect(d.pendingLetters).toEqual([{ from: 'ana', unlock: 'brejo', queuedAt: readyAt }])
    expect(d.mailbox).toEqual([])
    const midnight = (brazilDay(readyAt) + 1) * DAY + 3 * HOUR
    runFarmCommand(farm(d, midnight), { type: FARM_COMMAND.tick })
    expect(d.mailbox).toEqual([expect.objectContaining({ from: 'ana', unlocks: ['brejo'] })])
    readLetter(d, d.mailbox[0]!.id, midnight)
    runFarmCommand(farm(d, midnight + 2 * DAY), { type: FARM_COMMAND.tick })
    expect([...d.mailbox, ...d.pendingLetters]).toEqual([])
  })

  it('tells of the Brejo too when the bridge was mended before Ana had this to tell', () => {
    const d = doc()
    d.repairs.ponte = 1
    runFarmCommand(farm(d, EVENING), { type: FARM_COMMAND.tick })
    expect(d.mailbox).toEqual([])
    runFarmCommand(farm(d, AFTER_MIDNIGHT), { type: FARM_COMMAND.tick })
    expect(d.mailbox).toEqual([expect.objectContaining({ from: 'ana', unlocks: ['brejo'] })])
  })

  it('puts two unlocks from the same NPC on one letter', () => {
    const d = doc()
    queueLetter(d, 'cedinho', UNLOCK.galinheiro, EVENING)
    queueLetter(d, 'cedinho', UNLOCK.silo, EVENING + HOUR)
    const letters = deliverLetters(d, AFTER_MIDNIGHT)
    expect(letters).toHaveLength(1)
    expect(d.mailbox).toEqual([
      expect.objectContaining({ from: 'cedinho', unlocks: ['galinheiro', 'silo'], readAt: null }),
    ])
    expect(d.pendingLetters).toEqual([])
  })

  it('writes one letter per NPC', () => {
    const d = doc()
    queueLetter(d, 'cedinho', UNLOCK.ponte, EVENING)
    queueLetter(d, 'cida', UNLOCK.bancada, EVENING)
    queueLetter(d, 'cedinho', UNLOCK.estufa, EVENING)
    expect(deliverLetters(d, AFTER_MIDNIGHT).map((letter) => [letter.from, letter.unlocks])).toEqual([
      ['cedinho', ['ponte', 'estufa']],
      ['cida', ['bancada']],
    ])
  })

  it('waits for the next midnight: nothing queued today goes yet', () => {
    const d = doc()
    queueLetter(d, 'cedinho', UNLOCK.ponte, EVENING)
    expect(areLettersDue(d, EVENING + HOUR)).toBe(false)
    expect(deliverLetters(d, EVENING + HOUR)).toEqual([])
    expect(areLettersDue(d, AFTER_MIDNIGHT)).toBe(true)
  })

  it('never queues the same unlock twice', () => {
    const d = doc()
    queueLetter(d, 'cedinho', UNLOCK.ponte, EVENING)
    queueLetter(d, 'cedinho', UNLOCK.ponte, EVENING + HOUR)
    expect(d.pendingLetters).toHaveLength(1)
  })

  it('delivers while the player is away: the tick that settles the farm days later brings them', () => {
    const d = doc()
    queueLetter(d, 'cida', UNLOCK.bancada, EVENING)
    const outcome = runFarmCommand(farm(d, EVENING + 3 * DAY), { type: FARM_COMMAND.tick })
    expect(outcome.letters).toBe(1)
    expect(hasUnreadLetters(d)).toBe(true)
  })

  it('keeps the letters in Danilo\u2019s bag while he walks to the mailbox', () => {
    const d = doc()
    queueLetter(d, 'cida', UNLOCK.bancada, EVENING)
    runFarmCommand(farm(d, AFTER_MIDNIGHT), { type: FARM_COMMAND.tick, holdLetters: true })
    expect(d.mailbox).toEqual([])
    runFarmCommand(farm(d, AFTER_MIDNIGHT), { type: FARM_COMMAND.tick })
    expect(d.mailbox).toHaveLength(1)
  })
})

describe('reading', () => {
  it('sets readAt once and refuses a letter the mailbox does not keep', () => {
    const d = doc()
    queueLetter(d, 'cedinho', UNLOCK.mina, EVENING)
    const [letter] = deliverLetters(d, AFTER_MIDNIGHT)
    const read = runFarmCommand(farm(d, AFTER_MIDNIGHT + HOUR), { type: FARM_COMMAND.readLetter, id: letter!.id })
    expect(read.refusal).toBeNull()
    expect(read.readMail).toEqual({ ...letter, readAt: AFTER_MIDNIGHT + HOUR })
    expect(d.mailbox).toEqual([])
    readLetter(d, letter!.id, AFTER_MIDNIGHT + 2 * HOUR)
    expect(letter!.readAt).toBe(AFTER_MIDNIGHT + HOUR)
    expect(unreadLetters(d)).toEqual([])
    const missing = runFarmCommand(farm(d, AFTER_MIDNIGHT), { type: FARM_COMMAND.readLetter, id: 'nada' })
    expect(missing.refusal).toBe(FARM_REFUSAL.noLetter)
  })

  it('keeps all 25 letters, newest first in the list', () => {
    const d = doc()
    for (let night = 0; night < 25; night++) {
      queueLetter(d, 'cedinho', night % 2 ? UNLOCK.ponte : UNLOCK.bancada, EVENING + night * DAY)
      deliverLetters(d, AFTER_MIDNIGHT + night * DAY)
    }
    expect(d.mailbox).toHaveLength(25)
    const list = lettersNewestFirst(d)
    expect(list[0]!.receivedAt).toBe(AFTER_MIDNIGHT + 24 * DAY)
    expect(list.at(-1)!.receivedAt).toBe(AFTER_MIDNIGHT)
  })

  it('never drops an unread letter that opens the mine, and removes it once read (#184)', () => {
    const d = doc()
    queueLetter(d, 'cida', UNLOCK.mina, EVENING)
    const [mine] = deliverLetters(d, AFTER_MIDNIGHT)
    for (let night = 1; night <= 24; night++) {
      queueLetter(d, 'cedinho', night % 2 ? UNLOCK.ponte : UNLOCK.bancada, EVENING + night * DAY)
      deliverLetters(d, AFTER_MIDNIGHT + night * DAY)
    }
    expect(d.mailbox).toHaveLength(25)
    expect(d.mailbox[0]!.id).toBe(mine!.id)
    expect(hasUnreadMineLetter(d)).toBe(true)
    readLetter(d, mine!.id, AFTER_MIDNIGHT + 30 * DAY)
    queueLetter(d, 'cedinho', UNLOCK.estufa, AFTER_MIDNIGHT + 30 * DAY)
    deliverLetters(d, AFTER_MIDNIGHT + 31 * DAY)
    expect(d.mailbox.some((letter) => letter.id === mine!.id)).toBe(false)
    expect(d.mineOpenedAt).toBe(AFTER_MIDNIGHT + 30 * DAY)
  })

  it('opens the mine on the first read of the letter that carries it; a second read changes nothing (#184)', () => {
    const d = doc()
    queueLetter(d, 'cida', UNLOCK.bancada, EVENING)
    const [other] = deliverLetters(d, AFTER_MIDNIGHT)
    readLetter(d, other!.id, AFTER_MIDNIGHT + HOUR)
    expect(d.mineOpenedAt).toBeNull()
    queueLetter(d, 'cida', UNLOCK.mina, AFTER_MIDNIGHT + HOUR)
    const [mine] = deliverLetters(d, AFTER_MIDNIGHT + DAY)
    expect(hasUnreadMineLetter(d)).toBe(true)
    runFarmCommand(farm(d, AFTER_MIDNIGHT + DAY + HOUR), { type: FARM_COMMAND.readLetter, id: mine!.id })
    expect(d.mineOpenedAt).toBe(AFTER_MIDNIGHT + DAY + HOUR)
    expect(hasUnreadMineLetter(d)).toBe(false)
    readLetter(d, mine!.id, AFTER_MIDNIGHT + 2 * DAY)
    expect(d.mineOpenedAt).toBe(AFTER_MIDNIGHT + DAY + HOUR)
  })

  it('reads a readLetter message only with an id', () => {
    expect(parsePlayerCommand({ type: 'readLetter', id: 'x' })).toEqual({ type: 'readLetter', id: 'x' })
    expect(parsePlayerCommand({ type: 'readLetter' })).toBeNull()
  })
})

describe('village unlocks (#290)', () => {
  it('writes only at a crossing, never retroactively or again after delivery', () => {
    const d = doc()
    d.progress.level = 21
    awardXp(d, levelSpan(21), EVENING)
    expect(d.pendingLetters).toEqual([
      { from: 'cida', unlock: 'picareta-2', queuedAt: EVENING },
      { from: 'cida', unlock: 'receita-moedor', queuedAt: EVENING },
      { from: 'cedinho', unlock: 'galinheiro', queuedAt: EVENING },
      { from: 'cedinho', unlock: 'bancada', queuedAt: EVENING },
    ])
    expect(deliverLetters(d, AFTER_MIDNIGHT)).toMatchObject([
      { from: 'cida', unlocks: ['picareta-2', 'receita-moedor'] },
      { from: 'cedinho', unlocks: ['galinheiro', 'bancada'] },
    ])
    awardXp(d, levelSpan(22), AFTER_MIDNIGHT)
    expect(d.pendingLetters).toEqual([])
  })

  it.each([
    [26, { cedinho: ['galinheiro-8', 'silo'], cida: ['receita-maioneseira'] }],
    [30, { cedinho: ['celeiro'], cida: ['receita-prensa'], patricia: ['vacas'] }],
    [31, { cedinho: ['galinheiro-12'] }],
    [34, { cedinho: ['celeiro-8', 'estufa-5'], patricia: ['cabras'] }],
  ] as const)('delivers one letter per sender on crossing level %i', (level, expected) => {
    const d = doc()
    d.progress.level = level - 1
    awardXp(d, levelSpan(level - 1), EVENING)
    expect(deliverLetters(d, EVENING)).toEqual([])
    const sent = deliverLetters(d, AFTER_MIDNIGHT)
    expect(sent).toHaveLength(Object.keys(expected).length)
    expect(Object.fromEntries(sent.map(({ from, unlocks }) => [from, unlocks]))).toEqual(expected)
    expect(deliverLetters(d, AFTER_MIDNIGHT + DAY)).toEqual([])
  })

  it('groups multiple new tiers and keeps the repair separate on a harvest', () => {
    const d = doc()
    d.progress.level = 5
    awardXp(d, levelSpan(5) + levelSpan(6) + levelSpan(7), EVENING, 'harvest')
    const sent = deliverLetters(d, AFTER_MIDNIGHT)
    expect(sent).toMatchObject([
      { from: 'cida', unlocks: ['regador-1', 'enxada-1'] },
      { from: 'cedinho', unlocks: ['estacao', 'casinha'] },
    ])
  })

  it('covers every available repair step once and no Em breve orders', () => {
    const repairs = UNLOCK_LETTERS.filter(({ from }) => from === 'cedinho')
    expect(repairs.map(({ level, unlock }) => [level, unlock])).toEqual([
      [7, 'estacao'],
      [8, 'casinha'],
      [13, 'monjolo'],
      [15, 'estacao-pluviometro'],
      [15, 'cozinha'],
      [16, 'forno'],
      [18, 'ponte'],
      [22, 'galinheiro'],
      [22, 'bancada'],
      [25, 'estufa'],
      [26, 'galinheiro-8'],
      [26, 'silo'],
      [28, 'estufa-4'],
      [29, 'estacao-higrometro'],
      [30, 'celeiro'],
      [31, 'galinheiro-12'],
      [33, 'viveiro'],
      [34, 'celeiro-8'],
      [34, 'estufa-5'],
      [36, 'bica'],
      [38, 'celeiro-12'],
      [40, 'bica-4'],
      [45, 'bica-tudo'],
    ])
    for (const id of REPAIRS_SOON) expect(repairs.map(({ unlock }) => unlock)).not.toContain(id)
    expect(new Set(UNLOCK_LETTERS.map(({ unlock }) => unlock)).size).toBe(UNLOCK_LETTERS.length)
  })
})
