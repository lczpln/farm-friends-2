import type { NameProblem } from '@ff2/shared'
import { ENTRY_TEXT, NAME_PROBLEM_TEXT } from '../constants/entry'
import { AccountError } from './AccountGateway'

/** The line shown under a name field when saving it failed: a rule broken, the name taken, or no connection. */
export function nameErrorText(error: unknown): string {
  if (!(error instanceof AccountError)) return ENTRY_TEXT.saveFailed
  if (error.code === 'nome-em-uso') return ENTRY_TEXT.nameTaken
  const problem = error.details.problem as NameProblem | undefined
  return problem && problem in NAME_PROBLEM_TEXT ? NAME_PROBLEM_TEXT[problem] : ENTRY_TEXT.saveFailed
}
