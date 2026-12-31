import { gateDoorOf, villageStretchBiome } from '@ff2/shared'
import { expect, type Page } from '@playwright/test'
import {
  bubbleOf,
  goThroughGate,
  openGame,
  readyAfterWalk,
  sceneIs,
  startingAt,
  tapTile,
  trailDoor,
  walkTo,
} from './game'
import { befriend, test } from './online'

// Run alone against the local test server so nobody else joins the trail during the fault injection.
// FF2_VOICE_E2E=1 pnpm e2e e2e/voice.spec.ts --project=desktop --workers=1
test.skip(process.env.FF2_VOICE_E2E !== '1', 'Opt-in, local two-browser voice test')
test.use({
  launchOptions: {
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--allow-loopback-in-peer-connection',
      '--disable-features=WebRtcHideLocalIpsWithMdns',
    ],
  },
})

const FARM_GATE = { near: [12, 33.5], door: [12, 35.5] } as const
const AUDIO_WAIT_MS = 15_000

declare global {
  interface Window {
    __voiceTest: { peers: RTCPeerConnection[]; rejectOffer: boolean; rejected: number }
  }
}

/** Keep the game's ICE servers and the browser's codec, RTP and audio pipeline. Only route local host
 * candidates over loopback so two headless contexts also work where local multicast is blocked. */
async function instrument(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__voiceTest = { peers: [], rejectOffer: false, rejected: 0 }
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(config?: RTCConfiguration) {
        super(config)
        window.__voiceTest.peers.push(this)
      }

      override addIceCandidate(candidate?: RTCIceCandidateInit | null): Promise<void> {
        if (candidate?.candidate?.includes(' typ host ')) {
          const fields = candidate.candidate.split(' ')
          fields[4] = '127.0.0.1'
          candidate = { ...candidate, candidate: fields.join(' ') }
        }
        return super.addIceCandidate(candidate)
      }

      override async setRemoteDescription(description: RTCSessionDescriptionInit): Promise<void> {
        const probe = window.__voiceTest
        if (probe.rejectOffer && description.type === 'offer') {
          probe.rejectOffer = false
          probe.rejected++
          throw new Error('One simulated SDP rejection')
        }
        return super.setRemoteDescription(description)
      }
    }
  })
}

async function openMic(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__ff2!.mapIn() && !window.__ff2!.isWalking())
  const mic = await page.evaluate(() => window.__ff2!.voice()!.mic!)
  expect(mic.open).toBe(false)
  await page.mouse.click(mic.x, mic.y)
  await page.waitForFunction(() => window.__ff2!.voice()?.mic?.open)
}

/** Require increasing audio counters on the same live connection. Never export the stats report. */
async function flowing(page: Page, other: string): Promise<void> {
  await page.waitForFunction((name) => window.__ff2world!.otherPlayers().includes(name), other)
  expect(await page.evaluate(() => window.__ff2world!.otherPlayers()), 'Run the voice test on its own').toEqual([other])
  await page.waitForFunction(
    async () => {
      const [peer, duplicate] = window.__voiceTest.peers.filter((pc) => pc.connectionState !== 'closed')
      if (duplicate || peer?.connectionState !== 'connected') return false
      const packets = async () => {
        let sent = 0
        let received = 0
        const report = await peer.getStats()
        report.forEach((stat) => {
          if (stat.kind !== 'audio') return
          if (stat.type === 'outbound-rtp') sent += stat.packetsSent
          if (stat.type === 'inbound-rtp') received += stat.packetsReceived
        })
        return { sent, received }
      }
      const before = await packets()
      await new Promise((resolve) => setTimeout(resolve, 250))
      const after = await packets()
      return peer.connectionState === 'connected' && after.sent > before.sent && after.received > before.received
    },
    undefined,
    { timeout: AUDIO_WAIT_MS },
  )
}

test('voice recovers a rejected offer after two farmers leave and reunite, then carries audio back home', async ({
  newFarmer,
}) => {
  const tag = Math.random().toString(36).slice(2, 6)
  const farm = `Sitio Voz ${tag}`
  const ownerName = `Lu${tag}`
  const visitorName = `Bia${tag}`
  const owner = await newFarmer(ownerName, farm, villageStretchBiome())
  const visitor = await newFarmer(visitorName, `Sitio Bia ${tag}`)
  const both = [owner, visitor]
  const checkAudio = () => Promise.all([flowing(owner, visitorName), flowing(visitor, ownerName)])
  await befriend(visitor, owner, ownerName, visitorName)
  await Promise.all(both.map(instrument))
  await openGame(owner, startingAt(...FARM_GATE.near))
  await openGame(visitor, `debug&visitar=${encodeURIComponent(farm.toLowerCase())}`)
  await Promise.all(both.map(openMic))
  await checkAudio()

  // The visitor leaves first. Silence in different rooms must come from closing both old peers.
  await walkTo(visitor, ...FARM_GATE.near)
  await readyAfterWalk(visitor)
  await tapTile(visitor, ...FARM_GATE.door)
  const back = await bubbleOf(visitor, 'go-home')
  await visitor.mouse.click(back.x, back.y)
  await sceneIs(visitor, 'trail')
  await Promise.all(
    both.map((page) =>
      page.waitForFunction(() => window.__voiceTest.peers.every((pc) => pc.connectionState === 'closed')),
    ),
  )

  // The second arrival answers the first one's offer. The first answer must fail exactly once.
  await owner.evaluate(() => {
    window.__voiceTest.rejectOffer = true
  })
  await goThroughGate(owner, FARM_GATE.near, FARM_GATE.door)
  await sceneIs(owner, 'trail')
  await checkAudio()
  expect(await owner.evaluate(() => window.__voiceTest.rejected)).toBe(1)

  await Promise.all(
    both.map(async (page) => {
      const gate = await trailDoor(page, gateDoorOf(farm))
      await goThroughGate(page, gate.near, gate.door, page === owner ? 'travel' : 'visit')
      await sceneIs(page, 'farm')
    }),
  )
  await checkAudio()
})
