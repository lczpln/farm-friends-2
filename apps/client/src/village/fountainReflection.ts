import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'

export const MIRROR = { width: 224, height: 166, duration: 10.8 } as const
const { width: W, height: H } = MIRROR
type Paint = CanvasRenderingContext2D

export function fade(t: number, start: number, end: number) {
  const u = Math.max(0, Math.min(1, (t - start) / (end - start)))
  return u * u * (3 - 2 * u)
}

function plate() {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const p = c.getContext('2d')!
  p.imageSmoothingEnabled = false
  return p
}

function glow(p: Paint, x: number, y: number, r: number, color: string) {
  const g = p.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color + '00')
  p.fillStyle = g
  p.fillRect(x - r, y - r, r * 2, r * 2)
}

function rect(p: Paint, c: string, x: number, y: number, w: number, h: number) {
  p.fillStyle = c
  p.fillRect(x, y, w, h)
}

// A light behind the child. Her pigtails and hand should read even at native resolution.
function wave(p: Paint, t: number) {
  p.save()
  p.globalAlpha = fade(t, 5.3, 6)
  const ink = '#101633'
  glow(p, 135, 90, 30, '#ffe0a1')
  p.translate(135, 99)
  rect(p, ink, -4, -16, 8, 8)
  rect(p, ink, -3, -17, 6, 9)
  rect(p, ink, -5, -14, 10, 4)
  for (const dir of [-1, 1]) {
    rect(p, ink, dir * 6 - 1, -14, 2, 3)
    rect(p, ink, dir * 6 - 1, -12, 2, 1)
    rect(p, ink, dir * 2 - 1, -2, 2, 5)
  }
  rect(p, ink, -1, -9, 2, 2)
  rect(p, ink, -3, -7, 6, 6)
  rect(p, ink, -4, -4, 8, 4)
  rect(p, ink, -5, -1, 10, 2)
  rect(p, ink, -5, -7, 2, 4)
  rect(p, ink, -6, -5, 2, 3)
  // Raise the elbow to shoulder height; the wave pivots at the elbow, not the shoulder.
  const up = fade(t, 6, 6.55) * (1 - fade(t, 8, 8.6))
  const elbowX = 4 + Math.round(up)
  const elbowY = -5 - Math.round(up)
  rect(p, ink, 3, -7, elbowX - 2, 2)
  const angle = up * (2.75 + Math.sin((t - 6.5) * 8) * 0.36)
  for (let i = 0; i <= 3; i++) {
    const x = elbowX + Math.round(Math.sin(angle) * i)
    const y = elbowY + Math.round(Math.cos(angle) * i)
    rect(p, ink, x, y, 2, 2)
  }
  p.restore()
}

/** Reuse the village atlas. Build the still skyline once; only the lit windows, pendulum and wave move. */
function skyline(scene: Phaser.Scene) {
  const p = plate()
  const sky = p.createLinearGradient(0, 0, 0, 130)
  sky.addColorStop(0, '#081533')
  sky.addColorStop(0.57, '#4788a7')
  sky.addColorStop(0.8, '#efae73')
  sky.addColorStop(1, '#14204b')
  p.fillStyle = sky
  p.fillRect(0, 0, W, H)
  for (let i = 0; i < 66; i++) rect(p, '#a7e1ef', (i * 19) % W, Math.floor(i * i * 1.3) % 65, 1, 1)
  for (let k = 0; k < 2; k++) {
    for (let x = 0; x < W; x++) {
      const h = Math.round(68 + k * 9 + 7 * Math.sin(x / 16 + k * 1.7) + 2 * Math.cos(x / 7))
      rect(p, k ? '#214369' : '#427491', x, h, 1, 118 - h)
    }
  }
  function piece(id: string, x: number, y: number, width: number, height: number) {
    const f = scene.textures.getFrame(PIECES_ATLAS_KEY, id)
    p.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, x, y, width, height)
  }
  p.save()
  p.translate(82, 0)
  p.scale(-1, 1)
  piece('casa-pedra', 0, 54, 76, 70)
  p.restore()
  piece('torre_restaurada', 80, 13, 61, 113)
  piece('casa-pedra', 148, 50, 76, 70)
  rect(p, '#0a20549e', 0, 0, W, H)
  glow(p, 136, 49, 39, '#92c3ed')
  rect(p, '#fff3bc', 131, 43, 10, 13)
  rect(p, '#fff3bc', 129, 45, 14, 9)
  rect(p, '#fff3bc', 133, 42, 6, 15)
  rect(p, '#142446', 0, 104, W, 62)
  for (let i = 0; i < 200; i++)
    rect(p, i % 2 ? '#233969' : '#1e3154', (i * 29) % W, 104 + ((i * 17) % 27), 3 + (i % 6), 1)
  return p.canvas
}

function bell(p: Paint, t: number) {
  const sway = fade(t, 1.8, 2.9) * (1 - fade(t, 4.2, 6))
  p.save()
  p.translate(90, 40)
  rect(p, '#131632', -6, -1, 12, 14)
  glow(p, 0, 6, 14, '#f5a73c')
  p.rotate(Math.sin((t - 1.8) * 4.1) * 0.56 * sway)
  rect(p, '#ffd878', -1, 0, 2, 12)
  rect(p, '#b56023', -3, 2, 7, 8)
  rect(p, '#ffb336', -3, 3, 5, 6)
  rect(p, '#ffed8b', -2, 3, 2, 6)
  rect(p, '#ffb336', -4, 8, 9, 2)
  rect(p, '#ffef9a', -5, 10, 11, 1)
  p.restore()
}

function lamp(p: Paint, x: number, y: number, w: number, h: number, alpha: number) {
  p.save()
  p.globalAlpha = alpha
  glow(p, x + 2, y + 3, 10, '#ffad3b')
  rect(p, '#ffc454', x, y, w, h)
  rect(p, '#fff8ae', x, y, w - 1, h - 1)
  if (w > 3) {
    rect(p, '#97532f', x + 2, y, 1, h)
    rect(p, '#97532f', x, y + 2, w, 1)
  }
  p.restore()
}

export function reflectionPainter(scene: Phaser.Scene, output: Paint) {
  const village = skyline(scene)
  const p = plate()
  output.imageSmoothingEnabled = false
  return (t: number) => {
    p.drawImage(village, 0, 0)
    bell(p, t)
    lamp(p, 59, 81, 5, 6, fade(t, 2.6, 3))
    lamp(p, 105, 65, 3, 7, fade(t, 3, 3.5))
    lamp(p, 166, 77, 5, 6, fade(t, 3.4, 3.8))
    lamp(p, 174, 92, 5, 6, fade(t, 3.8, 4.2))
    lamp(p, 51, 96, 5, 6, fade(t, 4, 4.6))
    lamp(p, 89, 83, 3, 8, fade(t, 4.3, 4.8))
    wave(p, t)
    // Painted shoreline and its inverted copy. A falling drop breaks both into concentric ripples.
    const impact = Math.max(0, t - 8.95)
    const dissolve = fade(t, 8.95, 10)
    const strength = 1 - fade(t, 0.4, 2.4) + dissolve
    output.clearRect(0, 0, W, H)
    output.save()
    output.beginPath()
    output.ellipse(112, 83, 107, 77, 0, 0, Math.PI * 2)
    output.clip()
    output.fillStyle = '#14305b'
    output.fillRect(0, 0, W, H)
    output.globalAlpha = fade(t, 0.2, 2) * (1 - dissolve)
    for (let y = 0; y < H; y++) {
      const depth = Math.max(0, y - 111)
      const drift = Math.round(
        Math.sin(y * 0.28 + t * 2) * (0.36 + depth * 0.047) +
          strength * (8 * Math.sin(y * 0.49 + 5 * t) + 4 * Math.cos(y * 1.1 + 11 * t)),
      )
      output.drawImage(p.canvas, 0, depth ? 111 - depth : y, W, 1, drift, y, W, 1)
    }
    output.globalAlpha = 1
    rect(output, '#20397479', 0, 112, W, 55)
    for (let i = 0; i < 29; i++) {
      const x = Math.round((i * 83 + Math.sin(t * 1.4 + i) * 3) % W)
      rect(output, i % 3 ? '#75b3d271' : '#fcefa788', x, 112 + ((i * 31) % 42), 3 + (i % 9), 1)
    }
    if (t > 8.56 && !impact) {
      const y = Math.round(92 * ((t - 8.56) / 0.39) ** 2)
      rect(output, '#b2f9ff', 111, y, 3, 6)
      rect(output, '#fafffc', 111, y + 2, 1, 2)
    }
    output.restore()
    for (let i = 0; i < 3; i++) {
      const progress = (t - 8.95 - i * 0.19) / 1.15
      if (progress <= 0 || progress >= 1) continue
      output.globalAlpha = 1 - progress
      output.beginPath()
      output.ellipse(112, 98, progress * 110, progress * 64, 0, 0, Math.PI * 2)
      output.strokeStyle = '#c3ffff'
      output.lineWidth = 2
      output.stroke()
      output.globalAlpha = 1
    }
    for (let i = 0; i < 2; i++) {
      output.beginPath()
      output.ellipse(112, 83, 107 + i * 3, 77 + i * 3, 0, 0, Math.PI * 2)
      output.strokeStyle = i ? '#67cafa66' : '#8ed5f5ae'
      output.lineWidth = i ? 1 : 2
      output.stroke()
    }
  }
}
