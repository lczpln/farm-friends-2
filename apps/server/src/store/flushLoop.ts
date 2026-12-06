import type { GameStore } from './GameStore'

export interface FlushLoop {
  /** Stops the timer and writes everything still dirty (graceful shutdown). */
  stop: () => Promise<void>
}

/** Flushes the store every `intervalMs`. A failed flush is reported and retried on the next tick. */
export function startFlushLoop(store: GameStore, intervalMs: number, onError: (error: unknown) => void): FlushLoop {
  const timer = setInterval(() => {
    store.flush().catch(onError)
  }, intervalMs)
  timer.unref()

  return {
    stop: async () => {
      clearInterval(timer)
      await store.flush()
    },
  }
}
