# farm-friends-2

Jogo de fazenda no estilo de pixel da casa `casa-pedra`: isométrico 2:1, pixel 4, linha em tom, luz da esquerda alta.

A arte é feita com o motor [asset-atelier](https://github.com/lczpln/asset-atelier) (CLI `mlab`), usado direto do
repositório dele, sem cópia congelada aqui.

- `art/`: o projeto de arte (estilo, paleta, materiais e peças). Hoje: `casa-pedra`, `casa` e 7 props (barril,
  caixote, poço, cerca, árvore, pinheiro, arbusto). É a base de estilo de todo asset novo.
- `ref/casa.png`: a referência de estilo. `ref/conjunto-atual.png`: o conjunto como o motor desenha hoje.
- `tools/bench-casa.py`: a folha de comparação (casa da referência + casas + props lado a lado).

## Jogo

Monorepo pnpm (Node 22+): `packages/shared` (regras puras em TS) e `apps/client` (Phaser 4 + Vite). Mapas Tiled em
`maps/`. Plano: `docs/plan/rewrite-plan.md`.

```sh
pnpm install
pnpm dev            # http://localhost:5173 (?debug mostra a colisão; F2 liga/desliga)
pnpm test           # Vitest
pnpm e2e            # Playwright (desktop + celular)
pnpm perf           # caminhada roteirizada: fps, p95, draw calls, heap
pnpm art:export     # exporta a arte com o atelier para o jogo
```

## Arte (uso do atelier)

```sh
git clone https://github.com/lczpln/asset-atelier ../asset-atelier
node ../asset-atelier/mlab.mjs piece art arvore --out /tmp/arvore.png
node ../asset-atelier/mlab.mjs check art
python3 tools/bench-casa.py ../asset-atelier/mlab.mjs art /tmp/banco.png --zoom 1
```

Node 20+. O motor não tem dependências; o banco usa Python 3 + Pillow.
