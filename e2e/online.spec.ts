import { FRIEND_ROUTES, gateDoorOf } from '@ff2/shared'
import { expect, type Page, type WebSocketRoute } from '@playwright/test'
import {
  api,
  bubbleOf,
  cameraSettled,
  freezeGame,
  goThroughGate,
  openGame,
  tapTile,
  trailDoor,
  TRAIL_HOME_DOOR,
  unfreezeGame,
  waitForWorkDone,
  walkTo,
  plantByDrag,
  sceneIs,
  startingAt,
} from './game'
import { test } from './online'

/** Colyseus reconnects only a room joined at least this long ago (its reconnection.minUptime, 5 s), plus margin. */
const RECONNECT_MIN_UPTIME_MS = 5_500
/** A close code Colyseus reads as a drop worth reconnecting (CloseCode.MAY_TRY_RECONNECT). */
const MAY_TRY_RECONNECT = 4010
const stateIs = (page: Page, state: string) =>
  page.waitForFunction((want) => window.__ff2!.connectionState() === want, state)
const unique = () => Math.random().toString(36).slice(2, 6)

/** Makes two players friends through the server's routes: one asks by name, the other accepts. */
async function befriend(asker: Page, asked: Page, askedName: string, askerName: string) {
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

/** Taps on a point the debug API gave, failing when there is none. */
async function tapPoint(page: Page, point: { x: number; y: number } | null) {
  if (!point) throw new Error('nothing to tap')
  await page.mouse.click(point.x, point.y)
}

/** Taps the Nível medal, the menu's Amigos row and a button on the friend's line, each once it stands still. */
async function tapFriendButton(page: Page, friend: string, which: 'visit' | 'gift') {
  await tapPoint(page, await api(page, () => window.__ff2!.menuPointOnPage('medal')))
  await tapPoint(
    page,
    await (await page.waitForFunction(() => window.__ff2!.menuPointOnPage('friendsRow'))).jsonValue(),
  )
  const button = await page.waitForFunction(
    ([name, kind]) => window.__ff2!.friendButtonOnPage(name!, kind as 'visit' | 'gift'),
    [friend, which],
  )
  await tapPoint(page, await button.jsonValue())
}

/** The farm's gate (its door's middle, tiles), and a point on the path just inside it. */
const SHIPPING_BOX_TAP = { u: 9.7, v: 31.0 }
const FARM_GATE = [12, 35.5] as const
const FARM_GATE_INSIDE = [12, 33.5] as const

const answered = (page: Page) => page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)

test('online: the server keeps the farm, and a friend visits from the friends list, both see each other walk, the friend goes home by the gate and sends a gift', async ({
  newFarmer,
}) => {
  const tag = Math.random().toString(36).slice(2, 6)
  const farmName = `Sitio ${tag}`
  const owner = await newFarmer(`Dona${tag}`, farmName)
  const ownerErrors = await openGame(owner, startingAt(21.5, 21.5))

  // Planting runs at once on the prediction; the server's answers leave it as it was.
  const before = await api(owner, () => window.__ff2!.player())
  await plantByDrag(owner, 'semente-rabanete', [
    [19.5, 18.5],
    [19.5, 22.5],
  ])
  await waitForWorkDone(owner)
  await answered(owner)
  expect(await api(owner, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: 'rabanete' })
  const after = await api(owner, () => window.__ff2!.player())
  expect(after.energy).toBeLessThan(before.energy)

  // The farm comes back from the server after a reload: nothing is kept in the browser.
  await owner.reload()
  await owner.waitForFunction(() => window.__ff2?.ready === true)
  expect(await api(owner, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: 'rabanete' })

  // The weather panel (#306) drops from the HUD clock: the thermometer reads the sky in words and °C, the
  // instruments the farm lacks are locked; a second tap on the clock puts it away.
  await tapPoint(owner, await api(owner, () => window.__ff2!.menuPointOnPage('clock')))
  const weather = await (await owner.waitForFunction(() => window.__ff2!.weatherPanelText())).jsonValue()
  expect(weather?.[0]?.[0]).toMatch(/^(Céu limpo|Poucas nuvens|Nublado|Chuva|Tempestade|Neblina|Geada) (-?\d+°C|-)$/)
  expect(weather?.[2]).toEqual(['Barômetro Nível 7'])
  await tapPoint(owner, await api(owner, () => window.__ff2!.menuPointOnPage('clock')))
  await owner.waitForFunction(() => !window.__ff2!.weatherPanelText())

  // A friend (#165) visits from the friends list (#166): the Nível medal, Amigos, Visitar on the owner's line.
  const visitor = await newFarmer(`Visita${tag}`, `Outro ${tag}`)
  await befriend(visitor, owner, `Dona${tag}`, `Visita${tag}`)
  // The owner is told who came and who left (#169); watched from before, as the notice fades by itself.
  const noticeOnOwner = (text: string) => owner.waitForFunction((shown) => window.__ff2!.noticeText() === shown, text)
  const arrived = noticeOnOwner(`Visita${tag} está na sua fazenda`)
  const visitorErrors = await openGame(visitor)
  await tapFriendButton(visitor, `Dona${tag}`, 'visit')
  await arrived
  await owner.waitForFunction(() => window.__ff2!.otherFarmers() === 1)
  // The visitor's own farm closed and the friend's opened: the check reads the new farm once it is in, and the
  // visitor's few steps in through the gate are over.
  await visitor.waitForFunction(() => window.__ff2?.otherFarmers() === 1)
  await visitor.waitForFunction(() => window.__ff2!.mapIn() && !window.__ff2!.isWalking())

  // The visitor's own steps reach the owner's screen through the room. A short walk from the farm's entrance, where
  // visitors come in, up the path to the side path under the field's fence, in view of the plot: on the CI runner a
  // starved page runs game time slower than the clock (frames past Phaser's 200 ms cap), so the walk stays short.
  await walkTo(visitor, 16.5, 25.5)
  await owner.waitForFunction(() => window.__ff2!.otherFarmers() === 1)

  // A visitor only walks, fishes and takes: the friend's own plot (the radish the owner planted, still dry) shows its
  // one bubble locked, from the room's view of it and not the visitor's own doc (#439); the same scene restarted from
  // the visitor's own farm, so nothing of that farm's plots may survive in it.
  await walkTo(visitor, 16.5, 19.5)
  await cameraSettled(visitor)
  await tapTile(visitor, 19.5, 18.5)
  await bubbleOf(visitor, 'walk')
  const options = await api(visitor, () => window.__ff2!.bubbleOptions())
  expect(options.map((option) => [option.action, option.locked ?? false])).toEqual([
    ['walk', false],
    ['water', true],
  ])
  // A locked bubble answers softly: nothing opens, and the farmer stays.
  const lockedWater = await bubbleOf(visitor, 'water')
  await visitor.mouse.click(lockedWater.x, lockedWater.y)
  expect(await api(visitor, () => window.__ff2!.isWalking())).toBe(false)
  // The shipping box offers Vender locked, never the visitor's own box.
  await walkTo(visitor, 11.5, 31.5)
  await cameraSettled(visitor)
  // The locked bubbles stay open after their soft no: a tap beside them only closes them, the next opens the box's.
  await tapTile(visitor, SHIPPING_BOX_TAP.u, SHIPPING_BOX_TAP.v)
  await visitor.waitForFunction(() => window.__ff2!.bubbleOptions().length === 0)
  await tapTile(visitor, SHIPPING_BOX_TAP.u, SHIPPING_BOX_TAP.v)
  await bubbleOf(visitor, 'walk')
  expect(
    (await api(visitor, () => window.__ff2!.bubbleOptions())).map((option) => [option.action, option.locked ?? false]),
  ).toEqual([
    ['walk', false],
    ['ship', true],
  ])
  // Its one bubble walks there, and the bubbles close.
  const walkHere = await bubbleOf(visitor, 'walk')
  await visitor.mouse.click(walkHere.x, walkHere.y)

  // Voltar on the friend's gate (#168): the visitor walks to it and goes out onto the trail, in front of the friend's
  // gate (#337), then home through their own.
  const left = noticeOnOwner(`Visita${tag} foi embora`)
  await walkTo(visitor, FARM_GATE_INSIDE[0], FARM_GATE_INSIDE[1])
  await cameraSettled(visitor)
  await tapTile(visitor, FARM_GATE[0], FARM_GATE[1])
  const voltar = await bubbleOf(visitor, 'go-home')
  await visitor.mouse.click(voltar.x, voltar.y)
  await sceneIs(visitor, 'trail')
  await visitor.waitForFunction(() => window.__ff2world!.trailDoors().length > 0)
  await owner.waitForFunction(() => window.__ff2!.otherFarmers() === 0)
  await left
  const friendGate = await trailDoor(visitor, gateDoorOf(farmName))
  const outside = await visitor.evaluate(() => window.__ff2world!.position())
  // On the lane right in front of the friend's gate (its spawn `de:<farm>`), not at the far own gate.
  expect(Math.abs(outside.u - friendGate.door[0]!)).toBeLessThan(1.5)
  const ownGate = await trailDoor(visitor, TRAIL_HOME_DOOR)
  await goThroughGate(visitor, ownGate.near, ownGate.door)
  await visitor.waitForFunction(() => window.__ff2?.ready === true && !window.__ff2.visiting())

  // Back home, a gift (#195): Presentear on the friend's line opens the Bolsa on their tab, a stack raises the paper,
  // one more and the wrapped box send two; they land in the friend's Bolsa and the friend is told.
  const units = (page: Page) =>
    api(page, () => window.__ff2!.player().inventory.reduce((sum, stack) => sum + stack.qty, 0))
  const ownerHad = await units(owner)
  const visitorHad = await units(visitor)
  const told = owner.waitForFunction((text) => window.__ff2!.noticeText() === text, `Visita${tag} te mandou 2`)
  await tapFriendButton(visitor, `Dona${tag}`, 'gift')
  await tapPoint(visitor, await (await visitor.waitForFunction(() => window.__ff2!.bagCellOnPage(0))).jsonValue())
  await tapPoint(
    visitor,
    await (await visitor.waitForFunction(() => window.__ff2!.giftButtonOnPage('more'))).jsonValue(),
  )
  await tapPoint(visitor, await api(visitor, () => window.__ff2!.giftButtonOnPage('send')))
  await told
  await owner.waitForFunction(
    (had) => window.__ff2!.player().inventory.reduce((sum, s) => sum + s.qty, 0) === had + 2,
    ownerHad,
  )
  await visitor.waitForFunction(
    (had) => window.__ff2!.player().inventory.reduce((sum, s) => sum + s.qty, 0) === had - 2,
    visitorHad,
  )
  expect(ownerErrors).toEqual([])
  expect(visitorErrors).toEqual([])
})

/**
 * Passes the page's farm room WebSockets through to the server, and can cut them: `drop` closes the live one as a
 * network drop would, and new connections are refused until `restore`.
 */
async function cuttableRooms(page: Page) {
  let live: WebSocketRoute | undefined
  let blocked = false
  await page.routeWebSocket(/\/rooms\//, (socket) => {
    if (blocked) {
      void socket.close({ code: MAY_TRY_RECONNECT })
      return
    }
    socket.connectToServer()
    live = socket
  })
  return {
    drop: async () => {
      blocked = true
      await live?.close({ code: MAY_TRY_RECONNECT })
    },
    restore: () => {
      blocked = false
    },
  }
}

test('online: a dropped connection comes back on the same seat, without loading the farm again', async ({
  newFarmer,
}) => {
  const tag = unique()
  const owner = await newFarmer(`Volta${tag}`, `Sitio Volta ${tag}`)
  const network = await cuttableRooms(owner)
  const errors = await openGame(owner, startingAt(21.5, 21.5))
  // A mark on this scene's debug API: loading the farm again would make a new one.
  await owner.evaluate(() => Object.assign(window.__ff2!, { sameScene: true }))
  await owner.waitForTimeout(RECONNECT_MIN_UPTIME_MS)

  // A cell is marked for planting with the game held still, and the connection drops before the farmer gets
  // there. The farm stays, says so, holds taps and pauses queued work until the connection returns.
  await tapTile(owner, 19.5, 18.5)
  const plant = await bubbleOf(owner, 'plant')
  await owner.mouse.click(plant.x, plant.y)
  const seed = await bubbleOf(owner, 'plant', 'semente-rabanete')
  await freezeGame(owner)
  await owner.mouse.click(seed.x, seed.y)
  await network.drop()
  await unfreezeGame(owner)
  await stateIs(owner, 'reconnecting')
  expect(await api(owner, () => window.__ff2!.noticeText())).toMatch(/^Reconectando/)
  const posWhileDown = await api(owner, () => window.__ff2!.position())
  await owner.waitForTimeout(300)
  expect(await api(owner, () => window.__ff2!.position())).toEqual(posWhileDown)
  expect(await api(owner, () => window.__ff2!.pendingWork())).toBeGreaterThan(0)
  expect(await api(owner, () => window.__ff2!.pendingCommands())).toBe(0)
  await tapTile(owner, 21.5, 21.5)
  expect(await api(owner, () => window.__ff2!.bubbleOptions())).toEqual([])

  // Back on the same seat: the queued planting resumes, the server takes it and the farm plays again.
  network.restore()
  await stateIs(owner, 'up')
  await waitForWorkDone(owner)
  await owner.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  expect(await owner.evaluate(() => (window.__ff2 as { sameScene?: boolean }).sameScene)).toBe(true)
  expect(await api(owner, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: 'rabanete' })

  // The same farm opened in another tab takes over; the first one says so and stays closed until it plays here.
  const other = await owner.context().newPage()
  const otherErrors = await openGame(other)
  await stateIs(owner, 'replaced')
  expect(await api(other, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: 'rabanete' })
  await other.waitForTimeout(RECONNECT_MIN_UPTIME_MS)
  expect(await owner.evaluate(() => (window.__ff2 as { sameScene?: boolean }).sameScene)).toBe(true)
  expect(await api(other, () => window.__ff2!.otherFarmers())).toBe(0)

  // "Jogar aqui" takes the farm back: the other tab is the one replaced now.
  const button = (await api(owner, () => window.__ff2!.takeOverButtonOnPage()))!
  await owner.mouse.click(button.x, button.y)
  await stateIs(other, 'replaced')
  await owner.waitForFunction(() => window.__ff2?.connectionState() === 'up')

  // The farm loaded again on the same scene object: work there plays its feedback on this load's views only (a
  // feedback bus kept from the load before froze the game on the iPhone, Lucas 2026-12-12).
  await cameraSettled(owner)
  await plantByDrag(owner, 'semente-rabanete', [[20.5, 18.5]])
  await waitForWorkDone(owner)
  await answered(owner)
  expect(await api(owner, () => window.__ff2!.tile(20, 18))).toMatchObject({ crop: 'rabanete' })
  // Colyseus logs a dropped socket as an error; nothing else may.
  expect(errors.filter((error) => !error.includes('WebSocket'))).toEqual([])
  expect(otherErrors).toEqual([])
})

test('online: a visitor (dev) sees their own numbers in the HUD, not a blank farm', async ({ newFarmer }) => {
  const tag = unique()
  const farmName = `Sitio Casa ${tag}`
  const owner = await newFarmer(`Casa${tag}`, farmName)
  await openGame(owner)
  const visitor = await newFarmer(`Ver${tag}`, `Outro Ver ${tag}`)
  const errors = await openGame(visitor, `debug&visitar=${encodeURIComponent(farmName.toLowerCase())}`)
  const seen = await api(visitor, () => window.__ff2!.player())
  // A new farmer starts with seeds and a full bar; a blank doc held neither.
  expect(seen.inventory.some((stack) => stack.itemId.startsWith('semente-'))).toBe(true)
  expect(seen.energy).toBeGreaterThan(0)
  expect(seen.energy).toBe(seen.maxEnergy)
  expect(errors).toEqual([])
})
