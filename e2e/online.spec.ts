import { FARM_ROOM_JOIN_PATH, FRIEND_ROUTES, gateDoorOf, PROTOCOL_HEADER, PROTOCOL_VERSION } from '@ff2/shared'
import { expect, type Page, type WebSocketRoute } from '@playwright/test'
import {
  api,
  bubbleOf,
  BY_THE_MAILBOX,
  MAILBOX_TAP,
  tapMailBubble,
  cameraSettled,
  frames,
  freezeGame,
  goThroughGate,
  openGame,
  readyAfterWalk,
  tapTile,
  trailDoor,
  unfreezeGame,
  waitForWorkDone,
  visitByPlaque,
  walkTo,
  plantByDrag,
  expectArrival,
  sceneIs,
  startingAt,
} from './game'
import { befriend, test } from './online'

/** Colyseus reconnects only a room joined at least this long ago (its reconnection.minUptime, 5 s), plus margin. */
const RECONNECT_MIN_UPTIME_MS = 5_500
/** The trail can place the friend's gate on the far side of several biomes. */
const VISIT_TIMEOUT_MS = 300_000
// A desktop view wide enough to see the friend's approach, and a phone view for the visitor.
// Drawing two wide farms at once is expensive on the CI runner's software WebGL.
const OWNER_VIEWPORT = { width: 1200, height: 960 }
const VISITOR_VIEWPORT = { width: 360, height: 640 }
/** A close code Colyseus reads as a drop worth reconnecting (CloseCode.MAY_TRY_RECONNECT). */
const MAY_TRY_RECONNECT = 4010
/** A close code Colyseus never reconnects from: the seat is gone. */
const SEAT_LOST = 4005
/** What the server answers a page built for another protocol version. */
const UPGRADE_REQUIRED = 426
const stateIs = (page: Page, state: string) =>
  page.waitForFunction((want) => window.__ff2!.connectionState() === want, state)
const unique = () => Math.random().toString(36).slice(2, 6)

/** Taps on a point the debug API gave, failing when there is none. */
async function tapPoint(page: Page, point: { x: number; y: number } | null) {
  if (!point) throw new Error('nothing to tap')
  await page.mouse.click(point.x, point.y)
}

/** Taps the Nível medal, the menu's Amigos row and a button on the friend's line, each once it stands still. */
async function tapFriendButton(page: Page, friend: string, which: 'gift' | 'unfriend') {
  await tapPoint(page, await api(page, () => window.__ff2!.menuPointOnPage('medal')))
  await tapPoint(
    page,
    await (await page.waitForFunction(() => window.__ff2!.menuPointOnPage('friendsRow'))).jsonValue(),
  )
  const button = await page.waitForFunction(([name, wanted]) => window.__ff2!.friendButtonOnPage(name, wanted), [
    friend,
    which,
  ] as const)
  await tapPoint(page, await button.jsonValue())
}

/** Waits for what a player's name chip says about their voice (#662). */
const voiceMarkIs = (page: Page, name: string, mark: string) =>
  page.waitForFunction(([who, want]) => window.__ff2!.voice()?.names.find((chip) => chip.name === who)?.mark === want, [
    name,
    mark,
  ] as const)

/** Taps the microphone over the Bolsa and waits for it to open or close, and the game's sound to go down or back up. */
async function tapMic(page: Page, open: boolean) {
  await tapPoint(page, (await api(page, () => window.__ff2!.voice()))!.mic)
  await page.waitForFunction((want) => {
    const voice = window.__ff2!.voice()
    return voice?.mic?.open === want && voice.gameVolume < 0.5 === want
  }, open)
}

/** The farm's gate (its door's middle, tiles), and a point on the path just inside it. */
const SHIPPING_BOX_TAP = { u: 9.7, v: 31.0 }
const FARM_GATE = [12, 35.5] as const
const FARM_GATE_INSIDE = [12, 33.5] as const
/** From a farmer's feet up to their body, on the page. */
const FARMER_CHEST_PX = 15

const answered = (page: Page) => page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)

test('online: the server keeps the farm, and a friend visits from the trail, both see each other walk, sends a gift and leaves by the gate', async ({
  newFarmer,
}) => {
  test.setTimeout(VISIT_TIMEOUT_MS)
  const tag = Math.random().toString(36).slice(2, 6)
  const farmName = `Sitio ${tag}`
  const owner = await newFarmer(`Dona${tag}`, farmName, 'mata')
  await owner.setViewportSize(OWNER_VIEWPORT)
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

  // A friend (#165) walks through their own gate and then the owner's on the trail (#457).
  const visitor = await newFarmer(`Visita${tag}`, `Outro ${tag}`, 'mata')
  await visitor.setViewportSize(VISITOR_VIEWPORT)
  await befriend(visitor, owner, `Dona${tag}`, `Visita${tag}`)
  const visitorErrors = await openGame(visitor, startingAt(...FARM_GATE_INSIDE))
  // Capture starts on the home farm and follows the visitor through both doors.
  await tapMic(visitor, true)
  await goThroughGate(visitor, FARM_GATE_INSIDE, FARM_GATE)
  await sceneIs(visitor, 'trail')
  await expectArrival(visitor, 'Trilha', 'trail')
  await visitor.waitForFunction(() => window.__ff2world!.trailDoors().length > 0)
  // Returning to FarmScene must still resolve the character sheets against the manifest.
  // A bare PNG happens to load in this build but is absent in the WebP deployment.
  const sheets: URL[] = []
  visitor.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname.includes('/assets/atelier/personagens/')) sheets.push(url)
  })
  const entrance = await trailDoor(visitor, gateDoorOf(farmName))
  // A notice fades by itself. Watch each one alongside the action that triggers it, never across unrelated steps.
  const noticeOnOwner = (text: string) => owner.waitForFunction((shown) => window.__ff2!.noticeText() === shown, text)
  await Promise.all([
    noticeOnOwner(`Visita${tag} está na sua fazenda`),
    visitByPlaque(visitor, entrance.near, gateDoorOf(farmName)),
  ])
  await expectArrival(visitor, farmName, 'mata')
  await owner.waitForFunction(() => window.__ff2!.otherFarmers() === 1)
  // The visitor's own farm closed and the friend's opened: the check reads the new farm once it is in, and the
  // visitor's few steps in through the gate are over.
  await visitor.waitForFunction(() => window.__ff2?.visiting() && window.__ff2.otherFarmers() === 1)
  await visitor.waitForFunction(() => window.__ff2!.mapIn() && !window.__ff2!.isWalking())
  expect(sheets.some((url) => /\/corpo\.(png|webp)$/.test(url.pathname))).toBe(true)
  expect(sheets.filter((url) => !url.searchParams.get('v')).map((url) => url.pathname)).toEqual([])

  // The visitor's own steps reach the owner's screen through the room. A short walk from the farm's entrance, where
  // visitors come in, up the path to the side path under the field's fence, in view of the plot: on the CI runner a
  // starved page runs game time slower than the clock (frames past Phaser's 200 ms cap), so the walk stays short.
  await walkTo(visitor, 16.5, 25.5)
  await owner.waitForFunction(() => window.__ff2!.otherFarmers() === 1)

  // The visitor wishes the owner's growing radish luck (#359): the powder lands and both see it on the plant.
  await walkTo(visitor, 16.5, 19.5)
  await readyAfterWalk(visitor)
  await tapTile(visitor, 19.5, 18.5)
  const wishLuck = await bubbleOf(visitor, 'wish-luck')
  await visitor.mouse.click(wishLuck.x, wishLuck.y)
  for (const page of [visitor, owner]) await page.waitForFunction(() => window.__ff2!.isLucky(19, 18))

  // A tap on one's own farmer beside the field adds "Reagir" to what the ground offers; it opens the stickers, and the
  // one picked shows over them to both.
  const farmer = await api(visitor, () => {
    const { u, v } = window.__ff2world!.position()
    return window.__ff2world!.tileToPage(u, v)
  })
  const [seen] = await Promise.all([
    owner.waitForFunction(() => window.__ff2world!.stickers()[0]),
    (async () => {
      await visitor.mouse.click(farmer.x, farmer.y - FARMER_CHEST_PX)
      const react = await bubbleOf(visitor, 'react')
      await visitor.mouse.click(react.x, react.y)
      const sticker = await bubbleOf(visitor, 'send-reaction')
      await visitor.mouse.click(sticker.x, sticker.y)
    })(),
  ])
  expect(await seen.jsonValue()).toBe('oi-down')

  // The visitor cannot tend the owner's crops: once it has its luck, the friend's own plot (the radish the owner planted, still dry) shows its
  // one bubble locked, from the room's view of it and not the visitor's own doc (#439); the same scene restarted from
  // the visitor's own farm, so nothing of that farm's plots may survive in it. The sky is real: when an hour of rain
  // wets the radish on the way here, its plot takes no water and offers the walk alone.
  await walkTo(visitor, 16.5, 19.5)
  await readyAfterWalk(visitor)
  await tapTile(visitor, 19.5, 18.5)
  await bubbleOf(visitor, 'walk')
  const options = await api(visitor, () => window.__ff2!.bubbleOptions())
  const rainedOn = (await api(owner, () => window.__ff2!.tile(19, 18)))!.wet
  expect(options.map((option) => [option.action, option.locked ?? false])).toEqual([
    ['walk', false],
    ...(rainedOn ? [] : [['water', true]]),
  ])
  if (!rainedOn) {
    // A locked bubble answers softly: nothing opens, and the farmer stays.
    const lockedWater = await bubbleOf(visitor, 'water')
    await visitor.mouse.click(lockedWater.x, lockedWater.y)
    expect(await api(visitor, () => window.__ff2!.isWalking())).toBe(false)
  }

  // The owner hears the visitor speak without touching a microphone (#696); then both speak and hear each other (#647):
  // the voice goes straight between the two pages.
  expect((await api(visitor, () => window.__ff2!.voice()))?.mic?.open).toBe(true)
  await voiceMarkIs(owner, `Visita${tag}`, 'speaking')
  await tapMic(owner, true)
  await voiceMarkIs(visitor, `Dona${tag}`, 'speaking')
  // A tap on the friend's name silences them for the visitor alone.
  // Their chip takes taps from the frame after they first speak, and a tap in between is lost.
  await frames(visitor, 2)
  const ownerName = (await api(visitor, () => window.__ff2!.voice()))!.names[0]!
  await tapPoint(visitor, ownerName)
  await voiceMarkIs(visitor, `Dona${tag}`, 'muted')
  await voiceMarkIs(owner, `Visita${tag}`, 'speaking')
  await tapMic(visitor, false)
  await voiceMarkIs(owner, `Visita${tag}`, 'quiet')
  await tapMic(owner, false)

  // The visitor heads to the shipping box while the owner walks to the mailbox.
  // Both remain in the same room; the owner will only open the gift after the delivery notice.
  await Promise.all([walkTo(visitor, 11.5, 31.5), walkTo(owner, ...BY_THE_MAILBOX)])
  await readyAfterWalk(visitor)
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

  // Still visiting, a gift (#195): Presentear on the friend's line opens the Bolsa on their tab, a stack raises the paper,
  // one more and the wrapped box send two; they wait in the mailbox until the friend opens them.
  const units = (page: Page) =>
    api(page, () => window.__ff2!.player().inventory.reduce((sum, stack) => sum + stack.qty, 0))
  const ownerHad = await units(owner)
  const visitorHad = await units(visitor)
  await tapFriendButton(visitor, `Dona${tag}`, 'gift')
  const firstGift = await (await visitor.waitForFunction(() => window.__ff2!.bagCellOnPage(0))).jsonValue()
  const giftStacks = await api(visitor, () => window.__ff2!.bagStacks())
  expect(giftStacks[0]?.itemId).toBe('semente-rabanete')
  expect(giftStacks.filter((e) => e.itemId === 'ferramenta-vara')).toHaveLength(1)
  await tapPoint(visitor, firstGift)
  await tapPoint(
    visitor,
    await (await visitor.waitForFunction(() => window.__ff2!.giftButtonOnPage('more'))).jsonValue(),
  )
  const send = await api(visitor, () => window.__ff2!.giftButtonOnPage('send'))
  await Promise.all([noticeOnOwner(`Visita${tag} te mandou um presente`), tapPoint(visitor, send)])
  expect(await units(owner)).toBe(ownerHad)
  await openGiftAtMailbox(owner)
  await owner.waitForFunction(
    (had) => window.__ff2!.player().inventory.reduce((sum, s) => sum + s.qty, 0) === had + 2,
    ownerHad,
  )
  await visitor.waitForFunction(
    (had) => window.__ff2!.player().inventory.reduce((sum, s) => sum + s.qty, 0) === had - 2,
    visitorHad,
  )

  // The friends list took the Bolsa's place, ready for the next gift; the medal closes it.
  await visitor.waitForFunction((name) => window.__ff2!.friendButtonOnPage(name, 'gift'), `Dona${tag}`)
  expect(await api(visitor, () => window.__ff2!.bagTab())).toBe(-1)
  await tapPoint(visitor, await api(visitor, () => window.__ff2!.menuPointOnPage('medal')))
  await visitor.waitForFunction((name) => !window.__ff2!.friendButtonOnPage(name, 'gift'), `Dona${tag}`)

  // Voltar on the friend's gate (#168): the visitor walks to it and goes out onto the trail, in front of the friend's
  // gate (#337). The walk home along the trail is not repeated here: gates may stand far apart, and the village spec
  // already walks the trail through a gate.
  await walkTo(visitor, FARM_GATE_INSIDE[0], FARM_GATE_INSIDE[1])
  await readyAfterWalk(visitor)
  await tapTile(visitor, FARM_GATE[0], FARM_GATE[1])
  const voltar = await bubbleOf(visitor, 'go-home')
  await Promise.all([noticeOnOwner(`Visita${tag} foi embora`), visitor.mouse.click(voltar.x, voltar.y)])
  await sceneIs(visitor, 'trail')
  await expectArrival(visitor, 'Trilha', 'trail')
  await visitor.waitForFunction(() => window.__ff2world!.trailDoors().length > 0)
  await owner.waitForFunction(() => window.__ff2!.otherFarmers() === 0)
  const friendGate = await trailDoor(visitor, gateDoorOf(farmName))
  const outside = await visitor.evaluate(() => window.__ff2world!.position())
  // On the lane right in front of the friend's gate (its spawn `de:<farm>`), not at the far own gate.
  expect(Math.abs(outside.u - friendGate.door[0]!)).toBeLessThan(1.5)

  // The owner ends the friendship from the list: the X asks first, and once confirmed the friend's line is gone.
  await tapFriendButton(owner, `Visita${tag}`, 'unfriend')
  const confirm = await owner.waitForFunction(() => window.__ff2!.unfriendPlankOnPage('yes'))
  await tapPoint(owner, await confirm.jsonValue())
  await owner.waitForFunction((name) => !window.__ff2!.friendButtonOnPage(name, 'unfriend'), `Visita${tag}`)
  const friendsLeft = await visitor.evaluate(async (path) => (await fetch(path)).json(), FRIEND_ROUTES.list)
  expect(friendsLeft).toEqual({ friends: [], received: [], sent: [] })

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
  await tapMic(owner, true)
  const other = await owner.context().newPage()
  const otherErrors = await openGame(other)
  await stateIs(owner, 'replaced')
  expect((await api(owner, () => window.__ff2!.voice()))?.mic?.open).toBe(false)
  expect((await api(other, () => window.__ff2!.voice()))?.mic?.open).toBe(false)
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

test('online: a refused reconnect cannot expose the old farm before a single fresh join, and a page older than the server loads itself again', async ({
  newFarmer,
}) => {
  const tag = unique()
  const owner = await newFarmer('Queda' + tag, 'Sitio ' + tag)
  let first: WebSocketRoute | undefined
  let reconnect: WebSocketRoute | undefined
  let latest: WebSocketRoute | undefined
  let joins = 0
  owner.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === FARM_ROOM_JOIN_PATH) joins++
  })
  await owner.routeWebSocket(/\/rooms\//, (socket) => {
    if (!first) first = socket
    else if (!reconnect) {
      reconnect = socket
      return
    }
    latest = socket
    socket.connectToServer()
  })
  await openGame(owner)
  await owner.waitForTimeout(RECONNECT_MIN_UPTIME_MS)
  await first!.close({ code: MAY_TRY_RECONNECT })
  await stateIs(owner, 'reconnecting')
  await expect.poll(() => Boolean(reconnect)).toBe(true)
  // Sample every frame, even during the interval between losing the seat and shutting down the scene.
  const staleFrame = owner.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const oldFarm = window.__ff2!
        const sample = () => {
          if (window.__ff2 !== oldFarm) resolve(false)
          else if (oldFarm.connectionState() === 'up') resolve(true)
          else requestAnimationFrame(sample)
        }
        sample()
      }),
  )
  // A transient outage outlasts Phaser's built-in attempts for the body sheet. The rejoined
  // map must not become playable with the farmer still on its invisible placeholder.
  let interrupted = false
  await owner.route(
    '**/personagens/**/corpo.{png,webp}*',
    async (route) => {
      interrupted = true
      await route.abort()
    },
    { times: 3 },
  )
  await reconnect!.close({ code: SEAT_LOST })
  expect(await staleFrame).toBe(false)
  await owner.waitForFunction(() => window.__ff2?.connectionState() === 'up')
  expect(interrupted).toBe(true)
  expect(await owner.evaluate(() => window.__ff2!.animation())).not.toBeNull()
  expect(joins).toBe(2)

  // A deploy while the tab stays open: its seat is lost and it asks for another with the version it was built for.
  // The server refuses it, and the page loads itself again (the new files) and comes back to the farm.
  await owner.route(
    `**${FARM_ROOM_JOIN_PATH}`,
    (route) =>
      route.continue({
        headers: { ...route.request().headers(), [PROTOCOL_HEADER]: String(PROTOCOL_VERSION - 1) },
      }),
    { times: 1 },
  )
  const refused = owner.waitForResponse((response) => response.url().endsWith(FARM_ROOM_JOIN_PATH))
  const loadedAgain = owner.waitForEvent('load')
  await latest!.close({ code: SEAT_LOST })
  expect((await refused).status()).toBe(UPGRADE_REQUIRED)
  await loadedAgain
  await owner.waitForFunction(() => window.__ff2?.connectionState() === 'up')
  expect(joins).toBe(4)
})

test('online: a visitor (dev) sees their own HUD and can knock at the private door', async ({ newFarmer }) => {
  const tag = unique()
  const farmName = `Sitio Casa ${tag}`
  const owner = await newFarmer(`Casa${tag}`, farmName, 'rio')
  const visitor = await newFarmer(`Ver${tag}`, `Outro Ver ${tag}`, 'campo')
  await Promise.all([owner.setViewportSize(VISITOR_VIEWPORT), visitor.setViewportSize(VISITOR_VIEWPORT)])
  const errors = await openGame(visitor, `debug&visitar=${encodeURIComponent(farmName.toLowerCase())}`)
  await expectArrival(visitor, farmName, 'rio')
  const seen = await api(visitor, () => window.__ff2!.player())
  // A new farmer starts with seeds and a full bar; a blank doc held neither.
  expect(seen.inventory.some((stack) => stack.itemId.startsWith('semente-'))).toBe(true)
  expect(seen.energy).toBeGreaterThan(0)
  expect(seen.energy).toBe(seen.maxEnergy)
  // The gate arrival owns the first walk. Keep only one farm rendering during the trip to the house.
  await visitor.waitForFunction(() => window.__ff2!.mapIn() && !window.__ff2!.isWalking())
  await walkTo(visitor, 12, 16)
  await openGame(owner, startingAt(12, 16))
  await owner.waitForFunction(() => window.__ff2!.mapIn() && window.__ff2!.otherFarmers() === 1)
  await readyAfterWalk(visitor)
  await tapTile(visitor, 9.9, 11.2)
  // As at the gate, the bubble scales around its fixed, tappable centre from the first frame.
  const menu = await visitor.waitForFunction(() => {
    const actions = window.__ff2world!.bubbleActions()
    const centre = window.__ff2world!.bubblesOnPage()[0]
    return actions.length && centre ? { actions, centre } : null
  })
  const { actions, centre } = (await menu.jsonValue())!
  expect(actions).toEqual(['knock'])
  await tapPoint(visitor, centre)
  await Promise.all([
    owner.waitForFunction((text) => window.__ff2!.noticeText() === text, 'Ver' + tag + ' bateu na sua porta'),
    visitor.waitForFunction((text) => window.__ff2!.noticeText() === text, 'A casa de Casa' + tag + ' é só dele(a)'),
  ])
  expect(errors).toEqual([])
})

async function openGiftAtMailbox(page: Page, cancel = false) {
  await cameraSettled(page)
  await page.waitForFunction(() => window.__ff2!.mailbox().letterWaits)
  await tapTile(page, ...MAILBOX_TAP)
  await tapMailBubble(page, 'open-gift')
  await page.waitForFunction(() => window.__ff2!.mailbox().giftReady)
  const { width, height } = page.viewportSize()!
  await page.mouse.click(width / 2, cancel ? height / 4 : height / 2)
  await page.waitForFunction(() => !window.__ff2!.mailbox().sheetOpen)
}

test('offline gifts wait in the mailbox until opened (#437) @phone', async ({ newFarmer }) => {
  const tag = unique(),
    from = 'Lia' + tag,
    to = 'Bia' + tag
  const sender = await newFarmer(from, 'Lago' + tag)
  const owner = await newFarmer(to, 'Serra' + tag)
  const ownerJoins: string[] = []
  owner.on('request', (request) => {
    if (new URL(request.url()).pathname === FARM_ROOM_JOIN_PATH) ownerJoins.push(request.url())
  })
  await befriend(sender, owner, to, from)
  await openGame(sender, startingAt(...BY_THE_MAILBOX) + '&bolsa=tomate:8')
  for (const qty of [2, 1]) {
    const status = await sender.evaluate(
      async ({ name, qty }) => {
        const { itemId, quality } = window.__ff2!.player().inventory.find((s) => s.itemId === 'tomate')!
        return (
          await fetch('/api/friends/gift', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name, itemId, quality, qty }),
          })
        ).status
      },
      { name: to, qty },
    )
    expect(status).toBe(200)
  }
  // Stop rendering Lia's game, keeping her signed-in context for the history check.
  const senderRequest = sender.request
  await sender.close()
  expect(ownerJoins).toHaveLength(0)
  const errors = await openGame(owner, startingAt(...BY_THE_MAILBOX) + '&carta=galinheiro')
  await owner.waitForFunction(() => window.__ff2!.noticeText() === 'Chegaram 2 presentes no correio')
  const units = () => api(owner, () => window.__ff2!.player().inventory.reduce((sum, s) => sum + s.qty, 0))
  const before = await units()
  await openGiftAtMailbox(owner, true)
  expect(await units()).toBe(before)
  expect(await api(owner, () => window.__ff2!.mailbox().giftWaits)).toBe(true)
  // A second letter arrives on rejoin. The two unopened gifts must not inflate its badge.
  errors.push(...(await openGame(owner, startingAt(...BY_THE_MAILBOX) + '&carta=mina')))
  await cameraSettled(owner)
  await tapTile(owner, ...MAILBOX_TAP)
  const mailActions = () =>
    api(owner, () =>
      window
        .__ff2!.bubbleOptions()
        .filter((o) => ['read-letter', 'letters', 'open-gift'].includes(o.action))
        .map((o) => [o.action, o.count]),
    )
  await expect.poll(mailActions).toEqual([
    ['open-gift', undefined],
    ['letters', 2],
  ])
  await tapMailBubble(owner, 'open-gift')
  const { width, height } = owner.viewportSize()!
  for (const received of [2, 3]) {
    await owner.waitForFunction(() => window.__ff2!.mailbox().giftReady)
    await owner.mouse.click(width / 2, height / 2)
    await expect.poll(units).toBe(before + received)
  }
  await owner.waitForFunction(() => !window.__ff2!.mailbox().sheetOpen && window.__ff2!.pendingCommands() === 0)
  await tapTile(owner, ...MAILBOX_TAP)
  await expect.poll(mailActions).toEqual([['letters', 2]])
  const history = async (page: Page) => page.evaluate(async () => (await fetch('/api/mail/read')).json())
  expect(await history(owner)).toMatchObject({
    entries: [
      { kind: 'gift', fromName: from, qty: 1 },
      { kind: 'gift', fromName: from, qty: 2 },
    ],
    next: null,
  })
  const sent = await senderRequest.get('/api/mail/read')
  expect(sent.status()).toBe(200)
  expect(await sent.json()).toMatchObject({ entries: [], next: null })
  expect(errors).toEqual([])
})
