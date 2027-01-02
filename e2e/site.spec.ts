import { BIOMES, BIOME_TEXT } from '@ff2/shared'
import { expect, test } from '@playwright/test'
import { WIKI_ASKS } from '../apps/site/src/wiki/searchAsks'
import { SITE_PREVIEW_PORT } from '../playwright.config'

const SITE_URL = `http://localhost:${SITE_PREVIEW_PORT}/`
/** The game's address when VITE_GAME_URL is not set (apps/site/src/constants.ts). */
const DEFAULT_GAME_PATH = '/jogar/'

test('the landing site shows the four biome previews, the icons and a way into the game @phone', async ({
  page,
  isMobile,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(SITE_URL)

  const links = page.locator('[data-jogar]')
  await expect(links).toHaveCount(2)
  for (const link of await links.all()) await expect(link).toHaveAttribute('href', DEFAULT_GAME_PATH)
  await expect(page.locator('[data-icone="cesta"]')).not.toHaveCSS('background-position', '0px 0px')

  const slider = page.getByRole('slider')
  await slider.press('End')
  await expect(slider).toHaveValue('100')
  await slider.press('Home')
  await expect(slider).toHaveValue('0')

  const tabs = page.getByRole('tab')
  const panel = page.getByRole('tabpanel')
  await expect(tabs).toHaveCount(BIOMES.length)
  // An invalid CSS variable rendered every icon as the first sprite, even with valid data attributes.
  const icons = tabs.locator('[data-icone]')
  await expect(icons).toHaveCount(BIOMES.length)
  await expect
    .poll(
      async () =>
        new Set(await icons.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundPosition)))
          .size,
    )
    .toBe(BIOMES.length)
  for (const biome of BIOMES) {
    const data = BIOME_TEXT[biome]
    const tab = page.getByRole('tab', { name: data.name, exact: true })
    await expect(tab.locator(`[data-icone="bioma-${biome}"]`)).toBeVisible()
    if (isMobile) await tab.tap()
    else await tab.click()
    await expect(tab).toHaveAttribute('aria-selected', 'true')
    await expect(panel).toHaveAccessibleName(data.name)
    await expect(panel.getByRole('heading', { name: data.name }).locator('canvas')).toBeVisible()
    await expect(panel.locator('#plus')).toHaveText(data.advantage)
    await expect(panel.locator('#minus')).toHaveText(data.drawback)
    await expect(panel.getByRole('img', { name: data.name })).toHaveJSProperty('complete', true)
    await expect
      .poll(() =>
        panel.locator('img').evaluate((image) => (image instanceof HTMLImageElement ? image.naturalWidth : 0)),
      )
      .toBeGreaterThan(0)
  }
  await tabs.first().press('ArrowLeft')
  await expect(tabs.last()).toBeFocused()
  await tabs.last().press('Home')
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
  await expect
    .poll(() =>
      page
        .locator('img')
        .evaluateAll((images) => images.every((image) => image instanceof HTMLImageElement && image.naturalWidth > 0)),
    )
    .toBe(true)

  await page.locator('header .wiki').click()
  await expect(page).toHaveURL(SITE_URL + 'wiki/')
  await expect(page.locator('#titulo-wiki')).toBeVisible()
  await expect(page.locator('#hen, .galinha')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('the wiki links to the full XP table, navigates subjects and searches across them @phone', async ({
  page,
  isMobile,
}) => {
  // A cache may keep an old icon picture beside a new table, which shows wrong icons: both ask by their content.
  const sheets: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/arte/')) sheets.push(request.url())
  })
  await page.goto(SITE_URL + 'wiki/#xp-tabela')
  const table = page.locator('#xp-rolar')
  const rows = table.locator('tbody tr')
  await expect(table).toBeInViewport()
  await expect(rows).toHaveCount(100)
  expect(sheets.some((url) => url.includes('/icones.png'))).toBe(true)
  expect(sheets.filter((url) => !/\?v=\w+/.test(url))).toEqual([])
  // An icon that is not in the picture shows the first one of all, a pumpkin.
  const unknownIcons = await page.evaluate(
    async (sheet) => {
      const { icons } = (await (await fetch(sheet)).json()) as { icons: { id: string }[] }
      const known = new Set(icons.map((icon) => icon.id))
      const asked = [...document.querySelectorAll<HTMLElement>('[data-icone]')].map((icon) => icon.dataset.icone!)
      return asked.filter((id) => !known.has(id))
    },
    sheets.find((url) => url.includes('/icones.json'))!,
  )
  expect(unknownIcons).toEqual([])
  await expect(rows.last().locator('td').first()).toHaveText('100')
  await expect(page.locator('#indice a')).toHaveCount(22)
  await expect(page.locator('#indice a[aria-current]')).toHaveAttribute('href', '#xp')
  await expect(page.locator('#xp-tabela')).not.toBeFocused()
  await rows.last().scrollIntoViewIfNeeded()
  await expect(table.locator('thead')).toBeInViewport()
  await expect(rows.first()).not.toBeInViewport()

  const menu = page.locator('#menu')
  if (isMobile) {
    await menu.press('ArrowDown')
    await expect(page.locator('#indice a[aria-current]')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(menu).toBeFocused()
    await menu.tap()
  }
  await page.locator('#indice a[href="#culturas"]').click()
  await expect(page.locator('#culturas')).toBeVisible()
  for (const section of ['culturas', 'carpintaria']) {
    const labels = page.locator('#' + section + ' .wk-duration')
    await expect(labels.first()).toHaveText(/\d+ (?:min|h|dia)/)
    await expect(labels.locator('[data-icone="relogio"][aria-hidden="true"]')).toHaveCount(await labels.count())
  }
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  // The calculator answers as the Nível and the goal change, and its seed leads to the crop's own card.
  const bestSeed = page.locator('.wk-melhor a')
  await page.getByLabel('Seu nível').fill('30')
  await expect(bestSeed).toHaveText('Alho')
  await page.getByRole('button', { name: 'Mais XP', exact: true }).click()
  await expect(bestSeed).toHaveText('Mamona')
  await page.getByRole('button', { name: '1 h', exact: true }).click()
  await expect(bestSeed).toHaveText('Gergelim')
  await expect(bestSeed).toHaveAttribute('href', '#item-gergelim')
  const climate = page.locator('.wk-melhor').getByText('na sua fazenda')
  await expect(climate).toBeHidden()
  await page.getByRole('button', { name: 'Serra', exact: true }).click()
  await expect(climate).toBeVisible()
  await page.getByRole('button', { name: 'Não sei', exact: true }).click()
  await expect(table).toBeHidden()
  await page.goBack()
  await expect(table).toBeInViewport()
  await page.locator('#q').fill('milho')
  await expect(page.locator('#estrelas')).toBeHidden()
  await expect(page.locator('#culturas')).toBeVisible()
  await page.locator('#limpar').click()
  await expect(page.locator('main section:visible')).toHaveCount(1)
  await expect(table).toBeVisible()

  const theft = page.locator('#roubo')
  await page.locator('#q').fill('ladrao')
  await expect(theft.locator('li:visible')).toHaveCount(await theft.locator('li').count())
  await page.locator('#q').fill('latido')
  await expect(page.locator('main section:visible').first()).toHaveId('roubo')
  await expect(theft.locator('h3:visible')).toHaveCount(1)
  // A question typed as people talk, with a mistake in it: the right subject comes first and the fix is shown.
  await page.locator('#q').fill('onde compro cemente de cenora?')
  await expect(page.locator('#contagem')).toContainText('“compro semente cenoura”')
  await expect(page.locator('main section:visible').first()).toHaveId('culturas')
  // Questions whose answer has other words: the line that answers is the first one on the screen.
  for (const [question, answer] of [
    ['minha planta morreu', 'Planta com sede não morre'],
    ['qto tempo demora pra energia encher?', 'A energia se recupera sozinha'],
    ['nao consigo pegar o peixe', 'os dois aros se juntarem'],
  ] as const) {
    await page.locator('#q').fill(question)
    await expect(page.locator('main [data-item]:visible').first()).toContainText(answer)
  }
  await page.locator('#q').fill('casa cachorro')
  await expect(page.locator('main section:visible').first()).toHaveId('carpintaria')
  // The bar itself comes before the forge's tools, which only ask for it.
  await page.locator('#q').fill('barra de prata')
  const barRow = page.locator('#ferramentas tr:visible', { hasText: 'Barra de prata' })
  const forgeRow = page.locator('#ferramentas tr:visible', { hasText: 'Regador' })
  await expect(forgeRow).toBeVisible()
  expect((await barRow.boundingBox())!.y).toBeLessThan((await forgeRow.boundingBox())!.y)
  // The link must arrive although this search hides the theft guide.
  await page.locator('#q').fill('presentes')
  await expect(theft).toBeHidden()
  await page.locator('#q').fill('proteger a sua')
  await page.locator('#amigos a[href="#roubo"]').click()
  await expect(page).toHaveURL(/#roubo$/)
  await expect(page.locator('main section:visible')).toHaveCount(1)
  await expect(theft).toBeInViewport()

  // What a job asks for leads to the thing itself, and back to the search and the row it was tapped in.
  await page.locator('#q').fill('estacao do tempo')
  const bars = page.locator('#carpintaria a:visible', { hasText: 'barras de cobre' }).first()
  await bars.click()
  await expect(page.locator('#item-barra-cobre')).toBeInViewport()
  await expect(page.locator('main section:visible')).toHaveCount(1)
  await expect(page.locator('#voltar')).toContainText('Voltar para a busca estacao do tempo')
  await page.locator('#voltar').click()
  await expect(page.locator('#q')).toHaveValue('estacao do tempo')
  await expect(bars).toBeInViewport()
  // The theft guide was reached by a link too: one more step back.
  await page.locator('#voltar').click()
  await expect(page.locator('#q')).toHaveValue('proteger a sua')
  await expect(page.locator('#voltar')).toBeHidden()
  // A line that was reworded would leave its questions with no answer.
  const unanswered = await page.evaluate(
    (says) => {
      const lines = [...document.querySelectorAll('[data-item]')].map((item) => item.textContent!.replace(/\s+/g, ' '))
      return says.filter((said) => !lines.some((line) => line.includes(said)))
    },
    WIKI_ASKS.map(({ says }) => says),
  )
  expect(unanswered).toEqual([])
  // Every link leads somewhere, and to one place only.
  const lost = await page.evaluate(() =>
    [...document.querySelectorAll('main a[href^="#"]')]
      .map((link) => link.getAttribute('href')!)
      .filter((href) => document.querySelectorAll(`[id="${href.slice(1)}"]`).length !== 1),
  )
  expect(lost).toEqual([])
})
