import { STARTER_WEAR, isStarterLook } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { CharacterDraft, NO_ITEM_CHOICE } from '../character/CharacterDraft'
import { AccountError } from './AccountGateway'
import { HttpAccountGateway } from './HttpAccountGateway'
import { LocalAccountGateway, type KeyValueStore } from './LocalAccountGateway'
import { nextEntryStep } from './entryRoute'

const memoryStore = (): KeyValueStore => {
  const values = new Map<string, string>()
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) }
}

describe('nextEntryStep', () => {
  const session = { userId: 'u', name: 'Ana' }
  it('sends the player to what they still lack, in order', () => {
    expect(nextEntryStep(null, null)).toBe('login')
    expect(nextEntryStep(session, { character: null, characterName: null, farm: null })).toBe('character')
    const character = new CharacterDraft().look()
    expect(nextEntryStep(session, { character, characterName: null, farm: null })).toBe('character')
    expect(nextEntryStep(session, { character, characterName: 'Zé', farm: null })).toBe('farm-creation')
    expect(nextEntryStep(session, { character, characterName: 'Zé', farm: { name: 'Sítio', biome: 'rio' } })).toBe(
      'farm',
    )
  })
})

describe('LocalAccountGateway', () => {
  it('walks a new player from sign-in to a farm with a drawn biome', async () => {
    const gateway = new LocalAccountGateway(memoryStore(), () => 0.6)
    expect(await gateway.getSession()).toBeNull()
    await gateway.signInWithGoogle()
    await gateway.saveCharacter('Zé', new CharacterDraft().look())
    const farm = await gateway.createFarm('  Sítio   Boa Vista ')
    expect(farm).toEqual({ name: 'Sítio Boa Vista', biome: 'serra' })
    expect((await gateway.getProfile()).farm).toEqual(farm)
  })

  it('refuses as the server does', async () => {
    const gateway = new LocalAccountGateway(memoryStore())
    await expect(gateway.getProfile()).rejects.toMatchObject({ code: 'nao-autenticado' })
    await gateway.signInDev()
    await expect(gateway.createFarm('Sítio')).rejects.toMatchObject({ code: 'sem-personagem' })
    await expect(gateway.saveCharacter('Zé', { body: 'homem', wearing: [] })).rejects.toMatchObject({
      code: 'personagem-invalido',
    })
    await expect(gateway.saveCharacter('Z', new CharacterDraft().look())).rejects.toMatchObject({
      code: 'nome-invalido',
      details: { problem: 'curto' },
    })
    await gateway.saveCharacter('Zé', new CharacterDraft().look())
    await expect(gateway.createFarm('<b>')).rejects.toMatchObject({
      code: 'nome-invalido',
      details: { problem: 'caracteres' },
    })
    await gateway.createFarm('Sítio')
    await expect(gateway.createFarm('Outro')).rejects.toMatchObject({ code: 'fazenda-existe' })
  })

  it('keeps the profile across sessions of the same browser', async () => {
    const store = memoryStore()
    const first = new LocalAccountGateway(store)
    await first.signInDev()
    await first.saveCharacter('Zé', new CharacterDraft().look())
    await first.signOut()
    const again = new LocalAccountGateway(store)
    expect(await again.getSession()).toBeNull()
    await again.signInDev()
    expect((await again.getProfile()).character).not.toBeNull()
  })
})

describe('HttpAccountGateway', () => {
  const reply = (status: number, body: unknown) =>
    Promise.resolve(new Response(body === null ? '' : JSON.stringify(body), { status }))

  it('reads the session and the profile from the server routes, with the cookie', async () => {
    const calls: [string, RequestInit | undefined][] = []
    const gateway = new HttpAccountGateway((input, init) => {
      calls.push([String(input), init])
      if (String(input).endsWith('/get-session')) return reply(200, { user: { id: 'u1', name: 'Ana' } })
      return reply(200, { character: null, characterName: null, farm: null })
    })
    expect(await gateway.getSession()).toEqual({ userId: 'u1', name: 'Ana' })
    expect(await gateway.getProfile()).toEqual({ character: null, characterName: null, farm: null })
    expect(calls.map(([url]) => url)).toEqual(['/api/auth/get-session', '/api/profile'])
    expect(calls.every(([, init]) => init?.credentials === 'include')).toBe(true)
  })

  it('turns the server refusals into account errors', async () => {
    const gateway = new HttpAccountGateway(() => reply(400, { error: 'nome-invalido', problem: 'longo' }))
    const failure = await gateway.createFarm('x').catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(AccountError)
    expect(failure).toMatchObject({ code: 'nome-invalido', details: { problem: 'longo' } })
    const signedOut = new HttpAccountGateway(() => reply(401, null))
    await expect(signedOut.getProfile()).rejects.toMatchObject({ code: 'nao-autenticado' })
    const offline = new HttpAccountGateway(() => Promise.reject(new TypeError('offline')))
    await expect(offline.getSession()).rejects.toMatchObject({ code: 'rede' })
  })
})

describe('CharacterDraft', () => {
  it('only ever makes starter looks, whatever is picked', () => {
    const draft = new CharacterDraft()
    for (const option of draft.options()) {
      for (let index = 0; index < option.choices.length; index++) {
        draft.pick(option.id, index)
        expect(isStarterLook(draft.look())).toBe(true)
      }
    }
  })

  it('switches the hair item with the body and drops the hat on "sem"', () => {
    const draft = new CharacterDraft()
    draft.pick('corpo', 1)
    expect(draft.look().wearing.map((w) => w.item)).toContain('cabelo-longo')
    const hat = draft.options().find((option) => option.id === 'chapeu')!
    draft.pick('chapeu', hat.choices.indexOf(NO_ITEM_CHOICE))
    expect(draft.look().wearing.some((w) => w.item === 'chapeu')).toBe(false)
  })

  it('starts again from a saved look', () => {
    const draft = new CharacterDraft()
    draft.pick('pele', 2)
    draft.pick('camisa', 3)
    const again = new CharacterDraft(draft.look())
    expect(again.look()).toEqual(draft.look())
    expect(again.options().map((o) => o.index)).toEqual(draft.options().map((o) => o.index))
    expect(STARTER_WEAR.length + 2).toBe(again.options().length)
  })
})
