import { expect, type Page } from '@playwright/test'
import { goThroughGate, openGame, readyAfterWalk, sceneIs, startingAt, stillOnPage, walkTo } from './game'
import { test } from './online'

/** Where the farm's gate is walked through (every farm map). */
const FARM_GATE = { near: [12, 33.5], door: [12, 35.5] } as const
const TOMATOES = 4
const START_REIS = 5000
/** Upright, as the game is played: two games drawn at once are less for CI's two cores to paint. */
const UPRIGHT = { width: 480, height: 720 }

const stallOf = async (page: Page, farm: string) => {
  const stall = await page.waitForFunction(
    (name) => window.__ff2world!.gateStalls().find((candidate) => candidate.farm === name),
    farm,
  )
  return (await stall.jsonValue())!
}

const signSays = (page: Page, farm: string, open: boolean) =>
  page.waitForFunction(
    ([name, wanted]) => window.__ff2world!.gateStalls().find((stall) => stall.farm === name)?.open === wanted,
    [farm, open] as const,
  )

/** From the farm to beside a stall on the trail. */
async function goToStall(page: Page, farm: string): Promise<void> {
  await goThroughGate(page, FARM_GATE.near, FARM_GATE.door)
  await sceneIs(page, 'trail')
  const { u, v } = await stallOf(page, farm)
  await walkTo(page, u + 0.5, v + 2)
  await readyAfterWalk(page)
}

/** Taps the stall's counter and its bubble, and waits for the sheet. */
async function openStall(page: Page, farm: string): Promise<void> {
  const { u, v } = await stallOf(page, farm)
  const foot = await page.evaluate(([x, y]) => window.__ff2world!.tileToPage(x, y), [u, v] as const)
  await page.mouse.click(foot.x, foot.y - 12)
  const { actions, bubble } = await page.evaluate(() => ({
    actions: window.__ff2world!.bubbleActions(),
    bubble: window.__ff2world!.bubblesOnPage()[1]!,
  }))
  expect(actions).toEqual(['walk', 'gate-stall'])
  await page.mouse.click(bubble.x, bubble.y)
  await page.waitForFunction(() => window.__ff2world!.bagActionOnPage())
}

async function pressAction(page: Page, label: string): Promise<void> {
  await page.waitForFunction((words) => window.__ff2world!.bagActionLabel() === words, label)
  const plank = await stillOnPage(page, () => page.evaluate(() => window.__ff2world!.bagActionOnPage()!))
  await page.mouse.click(plank.x, plank.y)
}

test('a neighbour buys all a farmer put on their stall, its sign turns, and the owner collects at the coin', async ({
  newFarmer,
}) => {
  const tag = Math.random().toString(36).slice(2, 7)
  const farm = 'Sitio ' + tag
  // One biome, one after the other: their gates stand side by side, however many farms the server's trail already has.
  const owner = await newFarmer('Zeca' + tag, farm, 'campo')
  const neighbour = await newFarmer('Bia' + tag, 'Horta ' + tag, 'campo')
  for (const page of [owner, neighbour]) await page.setViewportSize(UPRIGHT)
  await openGame(owner, `${startingAt(...FARM_GATE.near)}&nivel=12&reis=0&bolsa=tomate:${TOMATOES}`)
  await goToStall(owner, farm)
  await openStall(owner, farm)
  await pressAction(owner, 'Escolher da Bolsa')
  await pressAction(owner, 'Pôr à venda')
  await signSays(owner, farm, true)
  await owner.keyboard.press('Escape')
  const ownerHad = await owner.evaluate(() => window.__ff2world!.reis()!)

  // The neighbour is nobody's friend: anyone on the trail may buy.
  await openGame(neighbour, `${startingAt(...FARM_GATE.near)}&nivel=12&reis=${START_REIS}`)
  await goToStall(neighbour, farm)
  await signSays(neighbour, farm, true)
  await openStall(neighbour, farm)
  const most = await stillOnPage(neighbour, () =>
    neighbour.evaluate(() => window.__ff2world!.bagQuantityOnPage('value')!),
  )
  await neighbour.mouse.click(most.x, most.y)
  await neighbour.waitForFunction((qty) => window.__ff2world!.bagQuantity() === qty, TOMATOES)
  await pressAction(neighbour, 'Comprar')
  await Promise.all([owner, neighbour].map((page) => signSays(page, farm, false)))
  const paid = START_REIS - (await neighbour.evaluate(() => window.__ff2world!.reis()!))
  expect(paid).toBeGreaterThan(0)

  // Nothing is paid until the owner takes it from the coin over the stall.
  await owner.waitForFunction(() => window.__ff2world!.stallCoinOnPage())
  expect(await owner.evaluate(() => window.__ff2world!.reis())).toBe(ownerHad)
  const coin = await owner.evaluate(() => window.__ff2world!.stallCoinOnPage()!)
  await owner.mouse.click(coin.x, coin.y)
  await owner.waitForFunction((reis) => window.__ff2world!.reis() === reis, ownerHad + paid)
  await owner.waitForFunction(() => !window.__ff2world!.stallCoinOnPage())
})
