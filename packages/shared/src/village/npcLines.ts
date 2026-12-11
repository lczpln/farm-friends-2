import type { VillageNpcId } from './villageNpcs'

/**
 * What each NPC says when a player talks to them in M4 (pt-BR; Tio Cedinho in Minas speech). The room picks the
 * line, the client shows it (`{sobrinho}` becomes sobrinho or sobrinha, as on the farm-creation talk). Their real business (the fair, the forge, repairs) comes in later stages.
 */
export const NPC_LINES: Readonly<Record<VillageNpcId, readonly string[]>> = {
  lurdinha: [
    'Bom dia, meu bem! A venda tá sempre aberta pra você.',
    'Passa na banca, que todo dia chega coisa nova da feira.',
    'Ô, que bom te ver por aqui! Como vai a roça?',
    'Se precisar de semente, é só falar com a Tia.',
  ],
  cida: [
    'Opa! A forja era do meu pai. Agora quem bate o ferro sou eu.',
    'Ferramenta boa é ferramenta bem temperada.',
    'Cuidado com as faíscas, viu?',
    'Bronze, prata, ouro... um dia eu forjo tudo isso pra você.',
  ],
  mane: [
    'E aí! Telhado, cerca, poço... é comigo mesmo.',
    'Madeira boa tem cheiro, sabia?',
    'Quando quiser consertar alguma coisa na roça, me chama.',
    'Tô sempre com um prego atrás da orelha.',
  ],
  zeca: [
    'Hum. O rio já foi cheio de peixe, sabe...',
    'Na minha época a gente pescava traíra do tamanho de um braço.',
    'O rio sabe de muita coisa. É só saber escutar.',
    'Hum... bom dia.',
  ],
  cedinho: [
    'Ô, {sobrinho}! Chegou bem? Tá cuidando direitinho da terra?',
    'Essa vila já foi animada demais da conta. Um dia volta a ser.',
    'Passa aqui pra um cafezinho qualquer hora, uai.',
    'O sino da capela tá quietinho faz tempo...',
  ],
}

/** What a closed door or a sleeping NPC answers at night (docs: never nothing). */
export const NPC_ASLEEP_LINE = 'zzz... volta às 5h'
