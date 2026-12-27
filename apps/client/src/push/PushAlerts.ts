import type { PushDevice, PushEvent, PushSignUp } from '@ff2/shared'
import type Phaser from 'phaser'

const REGISTRY_KEY = 'pushAlerts'

/**
 * Notifications on this device: `none` when the browser or the server has no way to send them, `install` on an iPhone
 * whose player opened the game in the browser (Apple only notifies from the Home Screen), `blocked` when the player
 * refused them to the browser, which only its own settings undo.
 */
export type PushState = 'none' | 'install' | 'off' | 'on' | 'blocked'

/** What this device remembers: nothing until the player answered the game's question. */
export type PushChoice = 'on' | 'off' | null

/** The browser and the server, as the alerts need them. */
export interface PushPort {
  /** An iPhone or iPad playing in the browser instead of from the Home Screen. */
  readonly needsInstall: boolean
  readonly supported: boolean
  permission(): NotificationPermission
  /** Must be called straight from a tap. */
  askPermission(): Promise<NotificationPermission>
  /** The server's public key, null when it sends no notifications. */
  serverKey(): Promise<string | null>
  /** This device's address for notifications made with that key, made now when there is none. */
  subscribe(key: string): Promise<PushDevice>
  /** Ends it in the browser and tells which one it was. */
  unsubscribe(): Promise<string | undefined>
  save(device: PushSignUp): Promise<void>
  forget(endpoint: string): Promise<void>
  choice: PushChoice
  /** The news the player does not want on this device. */
  muted: readonly PushEvent[]
}

/** The game's notifications on this device, one for the whole game: a paper asks as it opens, the menu turns them on and off. */
export class PushAlerts {
  private current: PushState = 'none'
  private key: string | null = null
  private working = false
  private readonly listeners = new Set<() => void>()

  constructor(private readonly port: PushPort) {}

  static install(game: Phaser.Game, port: PushPort): void {
    game.registry.set(REGISTRY_KEY, new PushAlerts(port))
  }

  static of(game: Phaser.Game): PushAlerts | undefined {
    return game.registry.get(REGISTRY_KEY) as PushAlerts | undefined
  }

  get state(): PushState {
    return this.current
  }

  /** The player said yes or no on this device. */
  get isAnswered(): boolean {
    return this.port.choice !== null
  }

  /** They did not yet, and there is something to ask. */
  get mayAsk(): boolean {
    return !this.isAnswered && (this.current === 'off' || this.current === 'install')
  }

  /** This device takes this news while its notifications are on. */
  wants(event: PushEvent): boolean {
    return !this.port.muted.includes(event)
  }

  /** From its own switch, while the notifications are on. It moves once the server knows. */
  async toggle(event: PushEvent): Promise<void> {
    if (this.current !== 'on' || this.working) return
    const { muted } = this.port
    await this.work(async () => {
      await this.subscribe(this.wants(event) ? [...muted, event] : muted.filter((each) => each !== event))
    })
  }

  /** The player answered the question with a no, or read what to do. */
  decline(): void {
    this.port.choice = 'off'
  }

  /** Once the player is in the game: finds how things stand, and tells the server again where to find this device. */
  async start(): Promise<void> {
    const { port } = this
    if (this.key !== null || this.working || (!port.supported && !port.needsInstall)) return
    await this.work(async () => {
      this.key = await port.serverKey()
      if (this.key === null) return
      if (port.needsInstall) return this.become('install')
      this.settle()
      if (this.current === 'off' && port.permission() === 'granted' && port.choice === 'on') await this.subscribe()
    })
  }

  /** From a tap. The browser asks the player the first time. */
  async turnOn(): Promise<PushState> {
    if (this.current !== 'off' || this.working) return this.current
    await this.work(async () => {
      // Before anything else is waited for: a browser only asks while it still sees the tap.
      await this.port.askPermission()
      this.settle()
      if (this.port.permission() !== 'granted') return
      this.port.choice = 'on'
      await this.subscribe()
    })
    return this.current
  }

  async turnOff(): Promise<void> {
    if (this.current !== 'on') return
    this.port.choice = 'off'
    await this.leave()
  }

  /** The account leaves this device: its farm's news stops here, and the next account's starts if it was on. */
  async leave(): Promise<void> {
    if (this.current !== 'on' || this.working) return
    await this.work(async () => {
      this.become('off')
      const endpoint = await this.port.unsubscribe()
      if (endpoint) await this.port.forget(endpoint)
    })
  }

  /** Calls `listener` on every change; returns the way to stop. */
  watch(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private async subscribe(muted = this.port.muted): Promise<void> {
    await this.port.save({ ...(await this.port.subscribe(this.key!)), muted: [...muted] })
    this.port.muted = muted
    this.become('on')
  }

  private settle(): void {
    this.become(this.port.permission() === 'denied' ? 'blocked' : 'off')
  }

  private become(state: PushState): void {
    this.current = state
    for (const listener of this.listeners) listener()
  }

  /** One thing at a time; a browser or a network that fails leaves the switch where it honestly is. */
  private async work(run: () => Promise<void>): Promise<void> {
    this.working = true
    try {
      await run()
    } catch (error) {
      console.warn('Farm Friends notifications', error)
    } finally {
      this.working = false
    }
  }
}
