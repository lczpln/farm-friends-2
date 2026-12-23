import { expect } from '@playwright/test'
import { cropById } from '@ff2/shared'
import { befriend, signUp, test } from './online'
import { bubbleOf, cameraSettled, openGame, readyAfterWalk, tapTile, walkTo } from './game'

test('one theft clears the ripe crop for both players, and a reload keeps the harvest and the place, indoors too', async ({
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
    expect((await player.request.post('/api/e2e/ripe-plot')).status()).toBe(204)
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
  await tapTile(visitor, 21.5, 18.5)
  const take = await bubbleOf(visitor, 'steal')
  await visitor.mouse.click(take.x, take.y)
  await Promise.all(both.map((p) => p.waitForFunction(() => !window.__ff2!.hasFrame('rabanete_maduro'))))
  expect(await owner.evaluate(() => window.__ff2!.tile(21, 18))).toMatchObject({ tilled: true, crop: null })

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
  const harvest = await visitor.evaluate(() => window.__ff2!.bagStacks().filter((s) => s.itemId === 'rabanete'))
  expect(harvest).toEqual([expect.objectContaining({ qty: cropById('rabanete')!.units, pendingLoot: true })])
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
