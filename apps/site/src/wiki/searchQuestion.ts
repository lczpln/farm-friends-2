/**
 * What a question asks for, read from the way it is put: "que horas", "onde", "quanto tempo". An entry of the wiki that
 * has that kind of answer (an hour, a place, a duration) counts more than one that only shares its words.
 */
import { SHORT_FOR } from './searchWords'

/** Each kind of question: how it is asked and what its answer looks like, both without accents (`normalize`). */
const KINDS = {
  howLong: {
    asked: /\bquanto tempo\b|\bquantos? (?:dias?|minutos?)\b|\bquantas horas\b|\bdemora|\bleva\b|\bdura\b/,
    answer: /\d (?:min|h|dias?|horas?|minutos?|segundos?)\b/,
  },
  when: {
    asked: /\bquando\b|\bque horas?\b|\bhorario\b|\bque dia\b|\bepoca\b/,
    answer:
      /\b\d+h\b|\bmeia-noite\b|\btod[oa] (?:dia|noite|semana)\b|\bmanha\b|\bdia seguinte\b|\bassim que\b|\bjaneiro\b|\bfevereiro\b|\bjunho\b|\bsetembro\b|\bdezembro\b/,
  },
  where: {
    asked: /\bonde\b|\bcade\b|\bque lugar\b|\bque andar\b/,
    answer:
      /\bficam?\b|\bao lado d|\bandar \d|\bdepois d[ao]\b|\bem frente\b|\bperto d|\bna (?:vila|feira|bancada|forja|trilha|cozinha|bolsa|banca|medalha)\b|\bno (?:quintal|poco|caixote|correio|morro|mural|rio|brejo|topo|estabulo|bau)\b/,
  },
  howMany: {
    asked: /\bquant[oa]s\b|\bmaxim[oa]\b|\blimite\b/,
    answer: /\bate \d|\b(?:cabem?|tem|sao|limite de|comporta|somente|so|apenas) (?:ate )?(?:\d|um\b|uma\b)|\bpor dia\b/,
  },
  how: {
    asked: /\bcomo\b|\bo que (?:eu )?(?:faco|fazer|devo)\b|\bda para\b|\btem como\b|\bjeito de\b|\bnao consigo\b/,
    answer:
      /\b(?:toque|abra|escolha|selecione|arraste|compre|peca|fale|siga|coloque|leia|pergunte|regue|plante|junte|guarde|encha|entre|envie|aperte|pegue|mantenha|ande|quebre|derrube|procure|use|cuide)\b/,
  },
  why: {
    asked: /\bpor que\b|\bnao (?:consigo|da|posso|aparece|funciona|recebo)\b/,
    answer: /\bso (?:e|da|cabe|funciona|vale|pode)\b|\bnao da\b|\bprecisam?\b|\bse \w+/,
  },
  /** "Quanto custa", "qual semente", "em que nível": the thing itself has it. */
  which: { asked: /\bquanto\b|\bqua(?:l|is)\b|^(?:em |de )?que \w/, answer: undefined },
  /** "Pra que serve", "o que é", "posso": what tells about the thing, whatever it says. */
  about: {
    asked: /\bpara que\b|\bserve|\bo que (?:e|sao|quer|significa)\b|\bposso\b|\bprecis[ao]\b|\bquem\b/,
    answer: undefined,
  },
  /** "Minha bolsa está cheia", "quero mais canteiros": what happened or what one wants, to be solved. */
  told: {
    asked: /\b(?:eu|meus?|minhas?|me|quero|estou|estao|esta|nao|tem|sumiu|perdi|acabou|acabaram|esqueci)\b/,
    answer: undefined,
  },
} as const satisfies Record<string, { asked: RegExp; answer: RegExp | undefined }>

export type QuestionKind = keyof typeof KINDS

const ALL_KINDS = Object.keys(KINDS) as QuestionKind[]

/** Short forms written out, so "qto tempo" and "quanto tempo" are one question. `text` comes from `normalize`. */
export const inFull = (text: string): string => text.replace(/[a-z]+/g, (word) => SHORT_FOR[word] ?? word)

/** Asked for a list: every answer counts, not only the best ones. */
const ALL_OF_THEM = /\bquais\b|\btod[oa]s\b|\blista\b/

/** What the search asks for; none when it only names a thing ("tomate"). `text` comes from `normalize`. */
export const questionKinds = (text: string): QuestionKind[] => ALL_KINDS.filter((kind) => KINDS[kind].asked.test(text))

export const asksForAll = (text: string): boolean => ALL_OF_THEM.test(text)

/** The kinds of question an entry has an answer to. */
export const answeredKinds = (text: string): ReadonlySet<QuestionKind> =>
  new Set(ALL_KINDS.filter((kind) => KINDS[kind].answer?.test(text)))
