/**
 * The drawings one kind of tree comes in (Lucas 2026-12-25), so a grove never repeats one crown: the piece's name ->
 * atlas frames, itself first. Looks only: the rules, saves and collisions know the piece's own name, and a tree keeps
 * its drawing by its id (world/pieceName `treeLook`), the same after a reload and for every visitor.
 */
export const TREE_LOOKS = {
  // Small trees, the planted ones too: five shapes, each in two of the three greens.
  arvore_nova: [
    'arvore_nova',
    'arvore-fria_nova-alta',
    'arvore-clara_nova-larga',
    'arvore_nova-torta',
    'arvore-fria_nova-dupla',
    'arvore-clara_nova',
    'arvore_nova-alta',
    'arvore_nova-larga',
    'arvore-fria_nova-torta',
    'arvore_nova-dupla',
  ],
  // The pieces arvore-clara and arvore-fria are, by themselves, a leaning tree and a forked one.
  arvore: ['arvore', 'arvore-fria', 'arvore_torta', 'arvore-clara'],
  arvore_larga: ['arvore_larga', 'arvore-clara_larga'],
  arvore_alta: ['arvore_alta', 'arvore-fria_alta'],
  arvore_cipos: ['arvore_cipos', 'arvore-fria_cipos-alta', 'arvore-clara_cipos-torta'],
  pinheiro: ['pinheiro', 'pinheiro-frio', 'pinheiro_largo', 'pinheiro_velho'],
  pinheiro_araucaria: [
    'pinheiro_araucaria',
    'pinheiro_araucaria-jovem',
    'pinheiro_araucaria-b',
    'pinheiro_araucaria-alta',
  ],
} as const satisfies Readonly<Record<string, readonly string[]>>

export type VariedTree = keyof typeof TREE_LOOKS

/** Every drawing of these kinds of tree, for the lists kept by a picture's name. */
export function looksOf(...trees: readonly VariedTree[]): readonly string[] {
  return trees.flatMap((tree) => [...TREE_LOOKS[tree]])
}
