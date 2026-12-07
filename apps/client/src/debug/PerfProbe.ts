import type Phaser from 'phaser'
import { PERF_FRAME_SAMPLES } from '../constants/debug'

export interface PerfStats {
  frames: number
  averageFps: number
  averageFrameMs: number
  p95FrameMs: number
  maxFrameMs: number
  averageDrawCalls: number
  maxDrawCalls: number
  heapUsedMb: number | null
}

const MS_PER_SECOND = 1000
export const BYTES_PER_MB = 1024 * 1024
const P95 = 0.95

/**
 * Records frame times and WebGL draw calls per frame into fixed ring buffers (no allocation per frame).
 * Draw calls are counted by wrapping the context's draw functions, which is why the probe is only on with ?perf.
 */
export class PerfProbe {
  private readonly frameMs = new Float32Array(PERF_FRAME_SAMPLES)
  private readonly drawCalls = new Uint16Array(PERF_FRAME_SAMPLES)
  private count = 0
  private callsThisFrame = 0

  constructor(private readonly game: Phaser.Game) {
    const renderer = game.renderer as Phaser.Renderer.WebGL.WebGLRenderer
    if (renderer.gl) this.countDrawCalls(renderer.gl)
    game.events.on('postrender', this.onFrameEnd, this)
  }

  reset(): void {
    this.count = 0
  }

  stats(): PerfStats {
    const frames = Math.min(this.count, PERF_FRAME_SAMPLES)
    const times = Array.from(this.frameMs.subarray(0, frames)).sort((a, b) => a - b)
    const calls = Array.from(this.drawCalls.subarray(0, frames))
    const averageFrameMs = times.reduce((sum, ms) => sum + ms, 0) / Math.max(1, frames)
    const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
    return {
      frames,
      averageFps: averageFrameMs > 0 ? MS_PER_SECOND / averageFrameMs : 0,
      averageFrameMs,
      p95FrameMs: times[Math.min(frames - 1, Math.floor(frames * P95))] ?? 0,
      maxFrameMs: times[frames - 1] ?? 0,
      averageDrawCalls: calls.reduce((sum, value) => sum + value, 0) / Math.max(1, frames),
      maxDrawCalls: Math.max(0, ...calls),
      heapUsedMb: memory ? memory.usedJSHeapSize / BYTES_PER_MB : null,
    }
  }

  private onFrameEnd(): void {
    const slot = this.count % PERF_FRAME_SAMPLES
    this.frameMs[slot] = this.game.loop.delta
    this.drawCalls[slot] = this.callsThisFrame
    this.callsThisFrame = 0
    this.count++
  }

  private countDrawCalls(gl: WebGLRenderingContext): void {
    const wrap = <K extends 'drawElements' | 'drawArrays'>(name: K) => {
      const original = gl[name].bind(gl) as (...args: unknown[]) => void
      ;(gl as unknown as Record<K, (...args: unknown[]) => void>)[name] = (...args: unknown[]) => {
        this.callsThisFrame++
        original(...args)
      }
    }
    wrap('drawElements')
    wrap('drawArrays')
  }
}
