import Phaser from 'phaser'
import versions, { revision } from 'virtual:asset-versions'
import type { SoundManifest } from '../audio/soundManifest'
import { AREA_MUSIC, AUDIO_PATH } from '../constants/audio'
import type { AssetPack } from '../entities/characterPack'
import { syncAssets } from './assetCache'
import { downloadVersions } from './downloadVersions'
import { versionedUrl } from './versionedUrl'

// E2E and perf use disposable browser contexts. Load the assets they actually visit
// without installing a worker and downloading the full game for every fresh player.
const scriptedBuild = import.meta.env.MODE !== 'deploy' && import.meta.env.VITE_E2E === '1'
export const cacheEnabled = import.meta.env.PROD && !scriptedBuild && 'serviceWorker' in navigator && 'caches' in window

// Eager registration can fail in private browsing. Catch even synchronous access failures.
async function register() {
  try {
    return await navigator.serviceWorker.register('./sw.js')
  } catch (error) {
    console.warn('Farm Friends service worker', error)
    return undefined
  }
}
let registration = cacheEnabled ? register() : undefined

/** The game's worker, or none where the browser refused it or this build has none. */
export async function gameWorker(): Promise<ServiceWorkerRegistration | undefined> {
  return registration
}

function canPrune(): Promise<boolean> {
  const controller = navigator.serviceWorker.controller
  if (!controller) return Promise.resolve(false)
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    const finish = (ok: boolean) => {
      channel.port1.close()
      resolve(ok)
    }
    const timer = setTimeout(() => finish(false), 3000)
    channel.port1.onmessage = (event) => {
      clearTimeout(timer)
      finish(event.data === true)
    }
    controller.postMessage({ type: 'check-release', revision }, [channel.port2])
  })
}

function retryDownload(required = false): Promise<boolean> {
  const dialog = document.querySelector<HTMLDialogElement>('#download-error')
  if (!dialog?.showModal)
    return Promise.resolve(
      window.confirm('Falha ao baixar os arquivos. Confira sua conexão e o espaço livre. Tentar de novo?'),
    )
  return new Promise((resolve) => {
    if (required) {
      for (const line of dialog.querySelectorAll('p')) line.hidden = !line.hidden
      dialog.querySelector('button[value="skip"]')?.remove()
      dialog.addEventListener('cancel', (event) => event.preventDefault())
    }
    dialog.returnValue = ''
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'retry'), { once: true })
    dialog.showModal()
  })
}

/** Phaser calls create even when a required texture or the pack itself failed to load. */
export function missingStartupFiles(failed: boolean): boolean {
  if (!failed) return false
  void retryDownload(true).then(() => window.location.reload())
  return true
}

export async function downloadGame(
  game: Phaser.Game,
  pack: AssetPack,
  audio: SoundManifest,
  progress: (share: number) => void,
): Promise<void> {
  if (!cacheEnabled) return
  const wanted = downloadVersions(
    versions,
    pack,
    audio,
    (urls) => Phaser.Loader.FileTypes.AudioFile.getAudioURL(game, urls)?.url,
  )
  while (true) {
    try {
      const worker = await (registration ??= register())
      if (!worker) {
        registration = undefined
        throw new Error('Service worker unavailable')
      }
      const name = 'ff2-assets:' + worker.scope
      // The worker caches these on the first visit only. Prune obsolete hashes as usual.
      const keep = new Set<string>()
      for (const id of AREA_MUSIC) {
        for (const url of audio.sounds[id]?.urls ?? []) {
          keep.add(new URL(versionedUrl(AUDIO_PATH + url, versions), worker.scope).href)
        }
      }
      const sync = async () => syncAssets(await caches.open(name), worker.scope, wanted, progress, canPrune, keep)
      if (navigator.locks) await navigator.locks.request(name, sync)
      else await sync()
      return
    } catch (error) {
      console.warn('Farm Friends asset download', error)
      if (!(await retryDownload())) return
    }
  }
}
