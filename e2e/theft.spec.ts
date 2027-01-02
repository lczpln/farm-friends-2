import { expect } from '@playwright/test'
import { cropById } from '@ff2/shared'
import { befriend, signUp, test } from './online'
import {
  bubbleOf,
  cameraSettled,
  choresDone,
  freezeGame,
  openGame,
  readyAfterWalk,
  tapTile,
  unfreezeGame,
  walkTo,
} from './game'

/** The ripe radishes of `/api/e2e/ripe-plots`, and its fruit tree. */
const PLANTS = [
  [21, 18],
  [22, 18],
] as const
const TREE = [18, 21] as const
const THINGS = [...PLANTS, TREE]

test('a visitor told to take two plants and the fruit of a tree takes one after the other, and a reload keeps the harvest and the place, indoors too', async ({
  page: owner,
  newFarmer,
}) => {
  const tag = Math.random().toString(36).slice(2, 7)
  const host = 'Bia' + tag,
    guest = 'Leo' + tag,
    farm = 'Sitio ' + tag
  await signUp(owner, host, farm, 'campo')
  const visitor = await newFarmer(guest, 'Horta ' + tag)
  await befriend(visitor, owner, host, guest)
  const both = [owner, visitor]
  for (const player of both) {
    await player.setViewportSize({ width: 390, height: 844 })
    expect((await player.request.post('/api/e2e/ripe-plots', { data: { fruitTree: true } })).status()).toBe(204)
  }
  expect((await owner.request.post('/api/e2e/estufa', { data: { level: 1 } })).status()).toBe(204)
  await openGame(visitor, `debug&visitar=${encodeURIComponent(farm)}`)
  await visitor.waitForFunction(() => window.__ff2!.mapIn() && !window.__ff2!.isWalking())
  await walkTo(visitor, 20.5, 18.5)
  await openGame(owner)
  await Promise.all(
    both.map((p) =>
      p.waitForFunction(() => window.__ff2!.hasFrame('rabanete_maduro') && window.__ff2!.otherFarmers() === 1),
    ),
  )
  await readyAfterWalk(visitor)
  // Told while the game stands still, so both orders are in before the first bar starts, however slow the machine.
  await freezeGame(visitor)
  for (const [u, v] of THINGS) {
    await tapTile(visitor, u + 0.5, v + 0.5)
    const take = await bubbleOf(visitor, 'steal')
    await visitor.mouse.click(take.x, take.y)
  }
  expect(await visitor.evaluate(() => window.__ff2world!.chores())).toHaveLength(THINGS.length)
  await unfreezeGame(visitor)
  await Promise.all(both.map((p) => p.waitForFunction(() => !window.__ff2!.hasFrame('rabanete_maduro'))))
  await choresDone(visitor)
  // The tree still stands there, with nothing left to take: only its owner may cut it.
  await cameraSettled(visitor)
  await expect(async () => {
    await tapTile(visitor, TREE[0] + 0.5, TREE[1] + 0.5)
    expect(await visitor.evaluate(() => window.__ff2world!.bubbleActions())).toEqual(['walk', 'chop'])
  }).toPass()
  for (const plot of PLANTS)
    expect(await owner.evaluate(([u, v]) => window.__ff2!.tile(u, v), plot)).toMatchObject({ tilled: true, crop: null })

  // Rejoining must restore the visitor's reserved stack, not grant it as spendable produce, and the same farmer in the
  // same place: never on the trail, never twice.
  const stood = await visitor.evaluate(() => window.__ff2!.position())
  await visitor.reload()
  await visitor.waitForFunction(() => window.__ff2?.ready && window.__ff2.mapIn() && window.__ff2.otherFarmers() === 1)
  const back = await visitor.evaluate(() => window.__ff2!.position())
  expect(Math.hypot(back.u - stood.u, back.v - stood.v)).toBeLessThan(0.1)
  expect(await owner.evaluate(() => window.__ff2!.otherFarmers())).toBe(1)
  expect(await visitor.evaluate(() => window.__ff2!.hasFrame('rabanete_maduro'))).toBe(false)
  expect(await visitor.evaluate(() => window.__ff2!.player().inventory.some((s) => s.itemId === 'rabanete'))).toBe(
    false,
  )
  const bag = await visitor.evaluate(() => window.__ff2!.bagButtonOnPage())
  await visitor.mouse.click(bag.x, bag.y)
  await visitor.waitForFunction(() => window.__ff2!.bagStacks().length > 0)
  // Each plant rolled its own stars, so they may lie in two stacks.
  const harvest = await visitor.evaluate(() => window.__ff2!.bagStacks().filter((s) => s.itemId === 'rabanete'))
  for (const stack of harvest) expect(stack).toMatchObject({ pendingLoot: true })
  expect(harvest.reduce((sum, { qty }) => sum + qty, 0)).toBe(PLANTS.length * cropById('rabanete')!.units)
  expect(await visitor.evaluate(() => window.__ff2!.bagStacks().some((s) => s.itemId === 'fruta-laranja'))).toBe(true)
  await visitor.keyboard.press('Escape')

  // Inside the friend's greenhouse too: the game reopens there, and its door still leads out.
  await walkTo(visitor, 18.8, 30.5)
  await readyAfterWalk(visitor)
  const door = async (u: number, v: number) => {
    await tapTile(visitor, u, v)
    const enter = await bubbleOf(visitor, 'enter')
    await visitor.mouse.click(enter.x, enter.y)
  }
  await door(18.8, 29.4)
  await visitor.waitForFunction(() => window.__ff2!.area === 'estufa')
  await cameraSettled(visitor)
  const inside = await visitor.evaluate(() => window.__ff2!.position())
  await visitor.reload()
  await visitor.waitForFunction(() => window.__ff2?.ready && window.__ff2.mapIn())
  expect(await visitor.evaluate(() => window.__ff2!.area)).toBe('estufa')
  expect(await visitor.evaluate(() => window.__ff2!.position())).toEqual(inside)
  await cameraSettled(visitor)
  await door(2.5, 5.5)
  await visitor.waitForFunction(() => window.__ff2!.area === 'farm')
})
