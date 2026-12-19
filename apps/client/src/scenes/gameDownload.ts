import versions from 'virtual:asset-versions'
import { syncAssets } from './assetCache'

export const cacheEnabled = import.meta.env.PROD && 'serviceWorker' in navigator && 'caches' in window

/** Start registration before Phaser boots so returning players can reuse the title assets too. */
const registration = cacheEnabled ? navigator.serviceWorker.register('./sw.js').catch(() => undefined) : undefined

export async function downloadGame(progress: (share: number) => void): Promise<void> {
  if (!cacheEnabled) return
  const worker = await registration
  if (!worker) return
  while (true) {
    try {
      const cache = await caches.open('ff2-assets:' + worker.scope)
      await syncAssets(cache, worker.scope, versions, progress)
      return
    } catch (error) {
      console.warn('Farm Friends asset download', error)
      const retry = window.confirm(
        'Não foi possível baixar os arquivos do jogo neste aparelho. Confira a conexão e o espaço livre. Tentar de novo? Cancele para jogar sem concluir o download.',
      )
      if (!retry) return
    }
  }
}
