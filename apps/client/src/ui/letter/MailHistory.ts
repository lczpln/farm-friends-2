import { MAIL_ROUTES, type ReadMail, type MailPage } from '@ff2/shared'

/** Keeps only the pages visited during this farm session, plus just-opened mail. */
export class MailHistory {
  entries: ReadMail[] = []
  next: string | null | undefined
  loading = false
  failed = false

  remember(mail: ReadMail): void {
    this.entries = [mail, ...this.entries.filter((e) => e.id !== mail.id)]
  }

  async load(): Promise<void> {
    if (this.loading || this.next === null) return
    this.loading = true
    this.failed = false
    try {
      const response = await fetch(MAIL_ROUTES.read + (this.next ? '?before=' + encodeURIComponent(this.next) : ''))
      if (!response.ok) throw new Error('mail')
      const page: MailPage = await response.json()
      const seen = new Set(this.entries.map((e) => e.id))
      this.entries.push(...page.entries.filter((e) => !seen.has(e.id)))
      this.next = page.next
    } catch {
      this.failed = true
    } finally {
      this.loading = false
    }
  }
}
