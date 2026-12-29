import type { GameAudio } from '../../audio/GameAudio'
import { SOUND } from '../../constants/audio'
import { COIN_ICON, FEEL, MONEY_FLIGHT } from '../../constants/ui'
import type { FarmHud } from '../FarmHud'
import { DEFAULT_FLIGHT, FlyingIcons, type FlightLook, type ScreenPoint } from './FlyingIcons'

/** Réis per flying coin in a payout burst (more réis, more coins, up to FEEL.maxCoinsFlying). */
const REIS_PER_COIN = 50
const coinCount = (reis: number) => Math.max(1, Math.min(FEEL.maxCoinsFlying, Math.ceil(reis / REIS_PER_COIN)))

/** A fee leaves the balance for the person or service receiving it. */
export function payFee(
  { flying, hud, audio }: { flying: FlyingIcons; hud: FarmHud; audio: GameAudio },
  reis: number,
  target: () => ScreenPoint | undefined,
  coins = coinCount(reis),
): void {
  if (reis <= 0) return
  hud.showChange(-reis)
  hud.pulseCoin()
  const from = hud.coinCentre()
  flying.fly(
    COIN_ICON,
    from,
    () => target() ?? from,
    coins,
    () => audio.playInRow(SOUND.coin),
    MONEY_FLIGHT,
  )
}

/**
 * Réis paid to the player fly into their balance (Danilo's payment, a stall's sales): it rolls up from the first coin's
 * landing to the last one's. Call it before the balance is told of the payment, which it times.
 */
export function payCoins(
  { flying, hud, audio }: { flying: FlyingIcons; hud: FarmHud; audio: GameAudio },
  reis: number,
  from: ScreenPoint,
  timing: Partial<FlightLook> = {},
): void {
  audio.play(SOUND.sell)
  const coins = coinCount(reis)
  const look = { ...DEFAULT_FLIGHT, ...timing }
  const { firstMs, spreadMs } = FlyingIcons.landings(coins, look)
  hud.rollNextRiseOver({ delayMs: firstMs, durationMs: Math.max(spreadMs, FEEL.countUpMs) })
  let landed = 0
  const onLand = () => {
    if (landed++ === 0) hud.showChange(reis)
    hud.pulseCoin()
    audio.play(SOUND.coin)
  }
  flying.fly(COIN_ICON, from, () => hud.coinCentre(), coins, onLand, look)
}
