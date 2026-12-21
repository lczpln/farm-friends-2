import { FRIEND_ROUTES, type Biome } from '@ff2/shared'
import { test as base, expect, type BrowserContext, type Page } from '@playwright/test'

/** A starter look the server accepts (shared defaultStarterLook('mulher')). */
const LOOK = {
  body: 'mulher',
  wearing: [{ item: 'cabelo-longo' }, { item: 'camisa' }, { item: 'calca' }, { item: 'botas' }],
}

/** Signs up a dev player with a character and a farm. */
export type NewFarmer = (name: string, farmName: string, biome?: Biome) => Promise<Page>

/**
 * The test with `newFarmer`: each farmer plays in a browser context of their own, closed when the test ends (a
 * context left open keeps its game running and slows every test after it on the worker).
 */
export const test = base.extend<{ newFarmer: NewFarmer }>({
  newFarmer: async ({ browser }, use) => {
    const contexts: BrowserContext[] = []
    await use(async (name, farmName, biome) => {
      const context = await browser.newContext()
      contexts.push(context)
      return signUp(await context.newPage(), name, farmName, biome)
    })
    await Promise.all(contexts.map((context) => context.close()))
  },
})

/** A dev player with a character and a farm, signed in on the given page. */
export async function signUp(page: Page, name: string, farmName: string, biome?: Biome): Promise<Page> {
  // Setup needs a same-origin document for fetch, without starting the game. Opening '/' can now
  // auto-join as soon as sign-in completes, consuming one-shot notices before openGame.
  const setup = '/e2e-setup'
  await page.route(setup, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }), { times: 1 })
  await page.goto(setup)
  const statuses = await page.evaluate(
    async ({ name, farmName, look, biome }) => {
      const send = (path: string, body: unknown, method = 'POST') =>
        fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      return [
        (await send('/api/auth/dev/sign-in', { name })).status,
        (await send('/api/profile/character', { name, look }, 'PUT')).status,
        (await send(biome ? '/api/e2e/farm' : '/api/farm', { name: farmName, biome })).status,
      ]
    },
    { name, farmName, look: LOOK, biome },
  )
  expect(statuses).toEqual([200, 204, 201])
  return page
}

/** Makes two players friends through the server's routes: one asks by name, the other accepts. */
export async function befriend(asker: Page, asked: Page, askedName: string, askerName: string) {
  const post = (page: Page, path: string, name: string) =>
    page.evaluate(
      async ([to, body]) =>
        (
          await fetch(to!, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: body }),
          })
        ).status,
      [path, name],
    )
  expect(await post(asker, FRIEND_ROUTES.request, askedName)).toBe(200)
  expect(await post(asked, FRIEND_ROUTES.accept, askerName)).toBe(200)
}
