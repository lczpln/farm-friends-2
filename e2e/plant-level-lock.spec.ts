import { expect, test, type Page } from '@playwright/test'
import {
  api,
  bubbleOf,
  cameraSettled,
  openGame,
  PHONE_TAG,
  settled,
  startingAt,
  tapTile,
  waitForWorkDone,
} from './game'

const CAPTURE_DIR = process.env.FF2_CAPTURE_DIR

async function snap(page: Page, name: string): Promise<void> {
  if (!CAPTURE_DIR) return
  await page.screenshot({ path: `${CAPTURE_DIR}/${name}.png` })
}

test(
  'gifted seeds above player level show padlock in Plantar picker and Nível in Bolsa, then unlock at required level (#636)',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    const tag = isMobile ? 'mobile' : 'desktop'

    // Level 4 account carrying gifted watermelon (Nível 5) and carrot seeds alongside radish.
    await openGame(page, `${startingAt(21.5, 21.5)}&nivel=4&bolsa=semente-melancia:2,semente-cenoura:1`)
    await cameraSettled(page)

    // 1. Bolsa entry point at Level 4: seed, count and cultivation info stay visible; action shows padlock + "Nível 5".
    const bagButton = await api(page, () => window.__ff2!.bagButtonOnPage())
    await page.mouse.click(bagButton.x, bagButton.y)
    await page.waitForFunction(() => window.__ff2!.bagTab() === 0)
    const stacks = await api(page, () => window.__ff2!.bagStacks())
    const melonIndex = stacks.findIndex((s) => s.itemId === 'semente-melancia')
    expect(melonIndex).toBeGreaterThanOrEqual(0)
    expect(stacks[melonIndex]).toMatchObject({ qty: 2, label: '2' })

    const melonCell = await settled(page, (i) => window.__ff2!.bagCellOnPage(i), melonIndex)
    await page.mouse.click(melonCell.x, melonCell.y)
    await snap(page, `${tag}-01-bolsa-level4-melancia`)

    const actionBtn = await api(page, () => window.__ff2!.bagActionOnPage())
    expect(actionBtn).not.toBeNull()
    await page.mouse.click(actionBtn!.x, actionBtn!.y)
    await expect.poll(() => api(page, () => window.__ff2!.noticeText())).toBe('Plantio libera no nível 5')
    await snap(page, `${tag}-02-bolsa-level4-refusal`)

    // Panel stays open, seed is not equipped, and inventory is unchanged.
    expect(await api(page, () => window.__ff2!.bagTab())).toBe(0)
    expect(await api(page, () => window.__ff2!.toolInHand())).toBeNull()
    expect(
      (await api(page, () => window.__ff2!.player())).inventory.find((s) => s.itemId === 'semente-melancia')?.qty,
    ).toBe(2)

    // Close Bolsa.
    await page.mouse.click(bagButton.x, bagButton.y)
    await page.waitForFunction(() => window.__ff2!.bagGone())

    // 2. Plot Plantar picker at Level 4: locked seeds show only the padlock and count (no Nível caption on the bubble).
    await tapTile(page, 19.5, 18.5)
    const plantBubble = await bubbleOf(page, 'plant')
    await page.mouse.click(plantBubble.x, plantBubble.y)
    await page.waitForFunction(() => window.__ff2!.bubbleOptions().some((o) => o.seedId === 'semente-melancia'))
    const seedOptions = await api(page, () => window.__ff2!.bubbleOptions())
    const melonOption = seedOptions.find((o) => o.seedId === 'semente-melancia')
    const carrotOption = seedOptions.find((o) => o.seedId === 'semente-cenoura')
    expect(melonOption).toMatchObject({
      action: 'plant',
      seedId: 'semente-melancia',
      count: 2,
      locked: true,
    })
    expect(melonOption?.caption).toBeUndefined()
    expect(carrotOption).toMatchObject({
      action: 'plant',
      seedId: 'semente-cenoura',
      count: 1,
      locked: true,
    })
    expect(carrotOption?.caption).toBeUndefined()
    await snap(page, `${tag}-03-picker-level4-locked`)

    // Tapping the locked watermelon bubble shakes it and shows the wooden-framed toast without closing, equipping or planting.
    const melonBubbleIdx = seedOptions.findIndex((o) => o.seedId === 'semente-melancia')
    const melonBubble = await settled(page, (i) => window.__ff2!.bubblesOnPage()[i] ?? null, melonBubbleIdx)
    await page.mouse.click(melonBubble.x, melonBubble.y)
    await expect.poll(() => api(page, () => window.__ff2!.noticeText())).toBe('Plantio libera no nível 5')
    await snap(page, `${tag}-04-picker-level4-refusal`)
    expect(await api(page, () => window.__ff2!.bubbleOptions())).toHaveLength(seedOptions.length)
    expect(await api(page, () => window.__ff2!.toolInHand())).toBeNull()
    expect(await api(page, () => window.__ff2!.tile(19, 18)?.crop ?? null)).toBeNull()

    // 3. The same account at Level 5, with the seeds it was given: watermelon is plantable normally from both Bolsa and Plantar picker; carrot stays locked.
    await openGame(page, `${startingAt(21.5, 21.5)}&nivel=5`)
    await cameraSettled(page)

    const bagBtn5 = await api(page, () => window.__ff2!.bagButtonOnPage())
    await page.mouse.click(bagBtn5.x, bagBtn5.y)
    await page.waitForFunction(() => window.__ff2!.bagTab() === 0)
    const stacks5 = await api(page, () => window.__ff2!.bagStacks())
    const melonIdx5 = stacks5.findIndex((s) => s.itemId === 'semente-melancia')
    const melonCell5 = await settled(page, (i) => window.__ff2!.bagCellOnPage(i), melonIdx5)
    await page.mouse.click(melonCell5.x, melonCell5.y)
    await snap(page, `${tag}-05-bolsa-level5-unlocked`)

    const plantBtn5 = await api(page, () => window.__ff2!.bagActionOnPage())
    await page.mouse.click(plantBtn5!.x, plantBtn5!.y)
    await page.waitForFunction(() => window.__ff2!.bagGone())
    expect(await api(page, () => window.__ff2!.toolInHand())).toBe('plant')

    // Plant one watermelon on (19, 18) and verify it lands.
    await tapTile(page, 19.5, 18.5)
    await waitForWorkDone(page)
    await expect.poll(() => api(page, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: 'melancia' })
    await snap(page, `${tag}-06-level5-planted`)
    expect(await api(page, () => window.__ff2!.toolInHand())).toBe('plant')

    // The last seed planted: the empty packet puts itself away (Lucas 2026-12-25), and the next tap opens bubbles again.
    await tapTile(page, 20.5, 18.5)
    await expect.poll(() => api(page, () => window.__ff2!.tile(20, 18))).toMatchObject({ crop: 'melancia' })
    await page.waitForFunction(() => window.__ff2!.toolInHand() === null && window.__ff2!.doneButtonOnPage() === null)
    await tapTile(page, 21.5, 18.5)
    await bubbleOf(page, 'plant')
  },
)
