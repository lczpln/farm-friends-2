import type Phaser from 'phaser'
import { ALERTS_ASK_PAPER, ALERTS_TEXT } from '../constants/push'
import { ALERTS_ON } from '../constants/alertPictures'
import { AskPaper, type AskPaperOptions } from '../ui/kit/AskPaper'
import { ensurePixelTexture } from '../ui/kit/pixelTexture'
import { PushAlerts } from './PushAlerts'

/**
 * As the game opens, a paper asks whether the player wants its notifications, every time until they say yes or no
 * (Lucas 2026-12-27); later the switch in Configurações answers. An iPhone in the browser reads how to have them
 * instead. Done once it is answered, at once when there is nothing to ask.
 */
export async function askAboutAlerts(scene: Phaser.Scene): Promise<void> {
  const alerts = PushAlerts.of(scene.game)
  if (!alerts) return
  const ready = alerts.start()
  // Who answered before never waits for the server here.
  if (alerts.isAnswered) return
  await ready
  if (!alerts.mayAsk) return
  ensurePixelTexture(scene, ALERTS_ON)
  const { width, height } = scene.scale
  await new Promise<void>((answered) => {
    const decline = () => {
      alerts.decline()
      answered()
    }
    const look = { look: ALERTS_ASK_PAPER, icon: ALERTS_ON }
    const options: AskPaperOptions =
      alerts.state === 'install'
        ? { ...look, ...ALERTS_TEXT.install, onYes: decline }
        : { ...look, ...ALERTS_TEXT.ask, onNo: decline, onYes: () => void alerts.turnOn().then(() => answered()) }
    new AskPaper(scene, options).ask({ x: width / 2, y: height / 2 })
  })
}
