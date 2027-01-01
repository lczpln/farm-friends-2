import type { ProcessorId } from '@ff2/shared'

/** How a machine of `PROCESSORS` looks, sounds and speaks. */
interface ProcessorLook {
  /** The frames of it at work, `<working> 0` and on, and the one of it with something ready. */
  working: string
  ready: string
  /** Heard as something goes in and again as it is ready. */
  sound: string
  /** What its bubble says it does. */
  verb: string
  /** With nothing to put in: the toast, and the icon beside it. */
  missing: { text: string; icon: string }
  /** The loop of what it made coming out; without one it goes straight to the Bolsa. */
  comesOut?: string
}

export const PROCESSOR_LOOK: Readonly<Record<ProcessorId, ProcessorLook>> = {
  maioneseira: {
    working: 'maioneseira_batendo',
    ready: 'maioneseira_pronta',
    sound: 'maioneseira',
    verb: 'Bater ovo',
    missing: { text: 'Falta ovo na Bolsa', icon: 'ovo' },
  },
  prensa: {
    working: 'prensa_pressing',
    ready: 'prensa_ready',
    sound: 'prensa',
    verb: 'Prensar',
    missing: { text: 'Falta leite na Bolsa', icon: 'leite-vaca' },
    comesOut: 'pilha_queijo-sai',
  },
}

/** Drawings of a machine at work, and how long each one shows. */
export const PROCESSOR_LOOP = { frames: 4, frameMs: 200 } as const
