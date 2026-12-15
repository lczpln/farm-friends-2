import {
  CLIENT_ERROR_KIND,
  CLIENT_ERROR_MAX_PER_PAGE,
  CLIENT_ERROR_PATH,
  type ClientErrorKind,
  type ClientErrorReport,
} from '@ff2/shared'

const MS_PER_SECOND = 1000

/** Sends one report; the page may be closing, so the request must outlive it. */
export type ReportSender = (report: ClientErrorReport) => void

const postReport: ReportSender = (report) => {
  void fetch(CLIENT_ERROR_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(report),
    keepalive: true,
  }).catch(() => undefined)
}

/**
 * Sends the game's uncaught errors to the game server's log (Lucas 2026-12-12: a phone's console is out of reach, and
 * an error inside a frame stops Phaser for good). A test server logs them; production has no such route and answers
 * 404, which is ignored. At most CLIENT_ERROR_MAX_PER_PAGE reports per page.
 */
export class ErrorReporter {
  private sent = 0

  constructor(
    private readonly send: ReportSender = postReport,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /** Listens to the window's uncaught errors and rejected promises. */
  install(target: Window = window): void {
    target.addEventListener('error', (event) => this.report(CLIENT_ERROR_KIND.error, event.error ?? event.message))
    target.addEventListener('unhandledrejection', (event) => this.report(CLIENT_ERROR_KIND.rejection, event.reason))
  }

  report(kind: ClientErrorKind, thrown: unknown): void {
    if (this.sent >= CLIENT_ERROR_MAX_PER_PAGE) return
    this.sent++
    const error = thrown instanceof Error ? thrown : undefined
    this.send({
      kind,
      message: error ? `${error.name}: ${error.message}` : String(thrown),
      stack: error?.stack ?? '',
      page: globalThis.location?.href ?? '',
      userAgent: globalThis.navigator?.userAgent ?? '',
      uptimeSeconds: Math.round(this.now() / MS_PER_SECOND),
    })
  }
}

/** The page's shared reporter, installed in main.ts. */
export const errorReporter = new ErrorReporter()

/** Sends a caught error to ErrorReporter without rethrowing, so the game loop keeps running. */
export function reportClientError(thrown: unknown, reporter: ErrorReporter = errorReporter): void {
  console.error('[client]', thrown)
  reporter.report(CLIENT_ERROR_KIND.error, thrown)
}
