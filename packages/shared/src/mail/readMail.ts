import type { EpochMs, Letter, WaitingGift } from '../player/PlayerDoc'

export const MAIL_ROUTES = { read: '/api/mail/read' } as const
export const MAIL_PAGE_SIZE = 20
export type GiftMail = Omit<WaitingGift, 'sentAt' | 'toldAt'> & {
  kind: 'gift'
  receivedAt: EpochMs
  readAt: EpochMs | null
}
export type MailEntry = Letter | GiftMail
export type ReadMail = MailEntry & { readAt: EpochMs }
export interface MailPage {
  entries: ReadMail[]
  next: string | null
}

export function giftMail(gift: WaitingGift): GiftMail {
  const { id, fromId, fromName, itemId, quality, qty, sentAt } = gift
  return { kind: 'gift', id, fromId, fromName, itemId, quality, qty, receivedAt: sentAt, readAt: null }
}
