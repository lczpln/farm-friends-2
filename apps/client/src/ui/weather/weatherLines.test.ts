import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  atDensity,
  createPlayerDoc,
  defaultStarterLook,
  farmInstruments,
  HOUR_MS,
  WEATHER_INSTRUMENTS,
  WEATHER_INSTRUMENT,
  type SkyReading,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { WEATHER_SHEET_ART } from '../../constants/entryArt'
import { WEATHER_PANEL } from '../../constants/hud'
import type { AtelierFontData } from '../atelierFont'
import { weatherLines } from './weatherLines'

const NOW = Date.UTC(2026, 11, 18, 15)

const SKY: SkyReading = {
  rainMm: 0,
  cloud: 0.4,
  temperature: 23.6,
  humidity: 0.716,
  windU: 0.1,
  windV: -0.02,
  fog: 0,
  storm: 0,
  dew: 0,
  frost: 0,
}

describe('weatherLines', () => {
  it('reads only the vane on the farm and the instruments in the completed station', () => {
    const doc = createPlayerDoc({
      id: 'owner',
      look: defaultStarterLook('mulher'),
      farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
      spawn: { mapId: 'farm', x: 1, y: 1 },
      now: NOW,
    })
    const visible = () =>
      weatherLines({ have: farmInstruments(doc), sky: SKY, gauges: undefined, now: NOW })
        .filter((line) => !line.locked)
        .map((line) => line.instrument)
    expect(visible()).toEqual(['termometro'])
    doc.layout.placed.push({
      id: doc.layout.nextPlacedId++,
      frame: 'galo-cata-vento',
      map: 'farm',
      position: { x: 1, y: 2 },
    })
    expect(visible()).toEqual(['termometro', 'galo'])
    for (const level of [1, 2, 3]) {
      doc.repairs.estacao = level
      expect(visible()).toEqual(WEATHER_INSTRUMENTS.slice(0, level + 2))
    }
    doc.layout.placed.pop()
    expect(visible()).toEqual(['termometro', 'barometro', 'pluviometro', 'higrometro'])
  })

  it('shows the thermometer and locks every other instrument with its Nível on a farm that has only the thermometer', () => {
    const lines = weatherLines({
      have: new Set([WEATHER_INSTRUMENT.thermometer]),
      sky: SKY,
      gauges: undefined,
      now: NOW,
    })
    expect(lines).toEqual([
      { instrument: 'termometro', locked: false, texts: [{ label: 'Poucas nuvens', value: '24°C' }] },
      { instrument: 'galo', locked: true, texts: [{ label: 'Galo cata-vento', value: 'Nível 7' }] },
      { instrument: 'barometro', locked: true, texts: [{ label: 'Barômetro', value: 'Nível 7' }] },
      { instrument: 'pluviometro', locked: true, texts: [{ label: 'Pluviômetro', value: 'Nível 15' }] },
      { instrument: 'higrometro', locked: true, texts: [{ label: 'Higrômetro', value: 'Nível 29' }] },
    ])
  })

  it('leaves the name of a locked instrument clear of its Nível', () => {
    const file = fileURLToPath(new URL('../../../public/assets/atelier/fontes/rotulo.json', import.meta.url))
    const font = JSON.parse(readFileSync(file, 'utf8')) as AtelierFontData
    const widthOf = (line: string) => [...line].reduce((width, letter) => width + font.chars[letter]!.xadvance, 0)
    const room = atDensity(WEATHER_SHEET_ART.letters * WEATHER_SHEET_ART.letterWidth) - WEATHER_PANEL.gap
    const have = new Set([WEATHER_INSTRUMENT.thermometer])
    for (const { texts } of weatherLines({ have, sky: SKY, gauges: undefined, now: NOW }))
      for (const { label, value } of texts) expect(widthOf(label) + widthOf(value), label).toBeLessThanOrEqual(room)
  })

  it('reads every instrument on a farm that has them all', () => {
    const lines = weatherLines({
      have: new Set(WEATHER_INSTRUMENTS),
      sky: SKY,
      gauges: { rainChance: 0.36, rainTodayMm: 0.34, rainWeekMm: 21.4, wetUntil: NOW + 30 * HOUR_MS },
      now: NOW,
    })
    expect(lines.every((line) => !line.locked)).toBe(true)
    expect(lines.map((line) => line.texts)).toEqual([
      [{ label: 'Poucas nuvens', value: '24°C' }],
      // Wind to the east runs right on the iso screen.
      [{ label: 'Vento', value: expect.stringMatching(/^→ \d+ km\/h$/) as unknown as string }],
      [{ label: 'Chance de chuva', value: '40%' }],
      [
        { label: 'Chuva hoje', value: '0,3 mm' },
        { label: 'Últimos 7 dias', value: '21 mm' },
      ],
      [
        { label: 'Umidade', value: '72%' },
        { label: 'Solo seco em', value: '30 h' },
      ],
    ])
  })

  it('says what it cannot read yet instead of a number', () => {
    const lines = weatherLines({
      have: new Set(WEATHER_INSTRUMENTS),
      sky: { ...SKY, windU: 0, windV: 0 },
      gauges: {},
      now: NOW,
    })
    expect(lines[1]?.texts[0]?.value).toBe('Calmo')
    expect(lines[2]?.texts[0]?.value).toBe('-')
    expect(lines[3]?.texts.map((text) => text.value)).toEqual(['-', '-'])
  })
})
