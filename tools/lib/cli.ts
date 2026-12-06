/** Small helpers for the command-line tools in tools/. */
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** True when this module is the script node was started with (Python's `if __name__ == '__main__'`). */
export function isMain(moduleUrl: string): boolean {
  const entry = process.argv[1]
  if (!entry) return false
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(moduleUrl))
  } catch {
    return false
  }
}

/** The script's own arguments (after `node script.ts`). */
export function scriptArgs(): string[] {
  return process.argv.slice(2)
}

/** Runs a balance check: prints its failures, or `okText` when there are none, and sets the exit code. */
export function reportCheck(failures: readonly string[], okText = 'check ok'): void {
  for (const failure of failures) console.log(`FAIL ${failure}`)
  if (failures.length) {
    console.log(`${failures.length} failure(s)`)
    process.exitCode = 1
  } else console.log(okText)
}

/** Whole-number argument at `index`, or the fallback when it is missing or not all digits. */
export function intArg(args: readonly string[], index: number, fallback: number): number {
  const text = args[index]
  return text !== undefined && /^\d+$/.test(text) ? Number(text) : fallback
}

/** Says how to run a tool and stops. */
export function usage(text: string): never {
  console.error(`usage: ${text}`)
  process.exit(2)
}
