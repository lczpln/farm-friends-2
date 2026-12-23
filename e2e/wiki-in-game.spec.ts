import { expect, test } from '@playwright/test'
import { openGame, PHONE_TAG } from './game'

test(
  'the menu opens the wiki over the game, and closing it is back in the game',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    const errors = await openGame(page)
    const tapMenu = async (which: 'medal' | 'wikiRow') => {
      const point = await page.waitForFunction((which) => window.__ff2!.menuPointOnPage(which), which)
      const { x, y } = (await point.jsonValue())!
      if (isMobile) await page.touchscreen.tap(x, y)
      else await page.mouse.click(x, y)
    }
    await tapMenu('medal')
    await tapMenu('wikiRow')

    const drawer = page.getByRole('dialog', { name: 'Wiki' })
    const wiki = drawer.frameLocator('iframe')
    await expect(wiki.locator('#niveis')).toBeVisible()
    // Nothing in it leads to the site or to a second game.
    await expect(wiki.locator('a[href="/"]:visible, [data-jogar]:visible')).toHaveCount(0)

    if (isMobile) await wiki.locator('#menu').tap()
    await wiki.locator('#indice a[href="#pesca"]').click()
    await expect(wiki.locator('#pesca')).toBeVisible()
    // A page scrolling to its heading once pulled the whole drawer up with it.
    const foot = await drawer.locator('iframe').evaluate((frame) => frame.getBoundingClientRect().bottom)
    expect(foot).toBeCloseTo(page.viewportSize()!.height, 0)

    // On a phone the X is over the HUD's clock: its tap must stay on the drawer, or the menu would not open next.
    const close = drawer.getByRole('button', { name: 'Fechar a wiki' })
    if (isMobile) await close.tap()
    else await close.click()
    await expect(drawer).toHaveCount(0)
    await tapMenu('medal')
    await tapMenu('wikiRow')
    await expect(wiki.locator('#niveis')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(drawer).toHaveCount(0)
    expect(errors).toEqual([])
  },
)
