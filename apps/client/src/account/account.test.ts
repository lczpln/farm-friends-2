import { STARTER_WEAR, isStarterLook } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { CharacterDraft, NO_ITEM_CHOICE } from '../character/CharacterDraft'
import { AccountError } from './AccountGateway'
import { HttpAccountGateway } from './HttpAccountGateway'
import { nextEntryStep } from './entryRoute'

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
    // the body, the skin, the hair cut, the top, the trousers and the hat's colour have rows of their own
    expect(again.options()).toHaveLength(STARTER_WEAR.length + 6)
  })
})
