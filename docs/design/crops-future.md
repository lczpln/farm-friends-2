# Crops after the beta (#324, #326)

Owner decisions of 2026-12-16 (economy brainstorm). The plot crop list is final, in the order of each crop's real
growing cycle. The beta ships 17 crops (`packages/shared/src/items/crops.ts`); the 57 below come after it, a few at a
time, each batch balanced when it comes in. Each batch becomes its own issue, specified like the F0 to F5 ones
(numbers, art, sounds, acceptance), before work starts.

## Rules for every batch

- **Plot crops only**, planted from seed or a small seedling. Fruit trees get their own system (not here).
- **Order by the real cycle** (sowing or planting to the first harvest); the time in the game follows the order, not
  the real time.
- **Time scale:** up to Nível 21 the ladder of today (2 min to 4 h); from 21 to 100,
  `time = 4 h x 6^((Nível - 21) / 79)`: 5.5 h at 36, 7.7 h at 50, 9.7 h at 60, 12.2 h at 70, 15.2 h at 80, 19.1 h at 90
  and 24 h at 100. 24 h crops only at Nível 100.
- **Prices per batch:** simulated with `tools/crops` (`sim`, `season-sim`, `spending-sim`, `economy-sim`, all `--check`),
  keeping #145's rules (after the tomato each crop pays more per harvest and less XP per hour) and the casual player's
  income; the owner approves the numbers before the batch is built.
- **Game feel first:** each crop must read at a glance in the field at every stage, and its ripe stage must look
  different from the others around it.
- Sources: the codes of section 5 of `crops-catalogue.md` (Embrapa, EPAMIG, Emater-DF, UFV, UnB); cassava, sugarcane
  and coffee from `crops-balance.md`.

## Coming back with their crops

- **Cassava (Nível 60), sugarcane (84) and coffee (100)** return with their old art (`art/pieces/mandioca.json`,
  `cana`, `cafe` and their icons stay in the repo). No save conversion (owner 2026-12-16: nobody is playing yet,
  so no notice or fallback).
- With them, the workshops and goods that left the beta (the `AFTER_BETA_*` lists in `tools/crops/items-catalogue.ts`:
  bring them back by moving the lines into `WORKSHOP_OUTPUTS`, `PROCESSING` and `WORKSHOPS`): coffee roasting
  at the forno (Café torrado), the engenho's Rapadura, the casa de farinha's Farinha, and the Doce de leite that takes
  rapadura; and the dishes that need them (Caldo de mandioca, Tutu de feijão, Canjica, Pão de queijo, Feijão
  tropeiro, Café com rapadura, Doce de leite, Queijo com doce de laranja, Mesa farta), which become recipes of the
  kitchen's stove (shared `STOVE.recipes`), priced as [cozinha.md](cozinha.md) says. The other pieces follow #269
  (processing repairs).

## Still to decide

- Coffee: a plot seedling at Nível 100, or a fruit tree?
- Strawberry (in the beta at Nível 24) would sit near Nível 5 by its real cycle: move it or leave it.
- The batches: which crops come together, and when.

## The list

Planned Nível and time follow the scale above; no prices yet. "Source" is the code in `crops-catalogue.md`, section 5.

| Crop | Real cycle | Source | Planned Nível | Time in game | Regrows |
|---|---|---|---|---|---|
| Manjericão | 45 days | H2 | 2 (band 1–20) | 8 min | yes |
| Mostarda | 45–50 days | H1 | 2 (band 1–20) | 8 min | no |
| Rúcula | 40–60 days | H1 | 2 (band 1–20) | 8 min | yes |
| Abobrinha | 45–60 days | H1 | 3 (band 1–20) | 12 min | yes |
| Pepino | 45–60 days | H1 | 3 (band 1–20) | 12 min | yes |
| Nabo | 50–60 days | H1 | 3 (band 1–20) | 12 min | no |
| Coentro | 50–60 days | H1 | 3 (band 1–20) | 12 min | no |
| Milheto | 50–60 days | G13 | 3 (band 1–20) | 12 min | no |
| Beterraba | 60–70 days | H1 | 4 (band 1–20) | 17 min | no |
| Agrião | 60–70 days | H1 | 4 (band 1–20) | 17 min | yes |
| Salsa | 60–70 days | H1 | 4 (band 1–20) | 17 min | yes |
| Almeirão | 60–70 days | H1 | 4 (band 1–20) | 17 min | yes |
| Maxixe | 60–70 days | H1 | 4 (band 1–20) | 17 min | yes |
| Vagem | 60–70 days | H1 | 4 (band 1–20) | 17 min | yes |
| Ervilha-torta | 60–70 days | H1 | 4 (band 1–20) | 17 min | yes |
| Feijão-de-corda | 60–80 days | G6 | 5 (band 1–20) | 20 min | no |
| Espinafre | 60–80 days | H1 | 5 (band 1–20) | 20 min | yes |
| Painço | 60–90 days | — | 5 (band 1–20) | 20 min | no |
| Hortelã | 60–90 days | H3 | 5 (band 1–20) | 20 min | yes |
| Quiabo | 70–80 days | H1 | 5 (band 1–20) | 20 min | yes |
| Taioba | 70–100 days | H1, H9 | 7 (band 1–20) | 30 min | yes |
| Cebolinha | 80–100 days | H1 | 8 (band 1–20) | 38 min | yes |
| Gergelim | 90 days | G10 | 9 (band 1–20) | 45 min | no |
| Brócolis | 80–110 days | H1 | 10 (band 1–20) | 53 min | no |
| Chuchu | 80–110 days | H4 | 10 (band 1–20) | 53 min | yes |
| Amaranto | 90–100 days | — | 10 (band 1–20) | 53 min | no |
| Jiló | 90–100 days | H1 | 10 (band 1–20) | 53 min | yes |
| Repolho | 90–110 days | H1 | 12 (band 1–20) | 1.25 h | no |
| Couve-flor | 90–110 days | H1 | 12 (band 1–20) | 1.25 h | no |
| Ora-pro-nóbis | 90–120 days | H6, H9 | 14 (band 1–20) | 1.75 h | yes |
| Pimenta | 90–120 days | H1, H5 | 14 (band 1–20) | 1.75 h | yes |
| Trigo | 105 days | G4 | 15 (band 1–20) | 2 h | no |
| Pimentão | 100–120 days | H1 | 20 (band 1–20) | 3.75 h | yes |
| Berinjela | 100–120 days | H1 | 20 (band 1–20) | 3.75 h | yes |
| Arroz | 100–120 days | G1 | 20 (band 1–20) | 3.75 h | no |
| Sorgo | 100–120 days | G3 | 20 (band 1–20) | 3.75 h | no |
| Grão-de-bico | 100–120 days | G8 | 20 (band 1–20) | 3.75 h | no |
| Lentilha | 100–120 days | — | 20 (band 1–20) | 3.75 h | no |
| Ervilha seca | 110–120 days | G9 | 21 (band 21–36) | 4 h | no |
| Cevada | 110–120 days | G5 | 21 (band 21–36) | 4 h | no |
| Aveia | 110–130 days | — | 24 (band 21–36) | 4.25 h | no |
| Mamona | 120 days | G12 | 24 (band 21–36) | 4.25 h | no |
| Soja | 100–150 days | G2 | 27 (band 21–36) | 4.5 h | no |
| Linhaça | 120–150 days | — | 30 (band 21–36) | 5 h | no |
| Cará-do-ar | 120–150 days | G16 | 30 (band 21–36) | 5 h | no |
| Quinoa | 145 days | G14 | 33 (band 21–36) | 5.25 h | no |
| Alho | 150–180 days | H1 | 42 (band 37–50) | 6.5 h | no |
| Inhame | 150–180 days | H1 | 42 (band 37–50) | 6.5 h | no |
| Taro | 150–180 days | H1 | 42 (band 37–50) | 6.5 h | no |
| Araruta | 180–210 days | G16 | 51 (band 51–70) | 8 h | no |
| Mandioca | 180–360 days | crops-balance.md | 60 (band 51–70) | 9.75 h | no |
| Gengibre | 240–300 days | H1 | 63 (band 51–70) | 10.25 h | no |
| Cúrcuma | 240–300 days | H7 | 63 (band 51–70) | 10.25 h | no |
| Mandioquinha | 300–360 days | H1 | 72 (band 71–90) | 12.75 h | no |
| Cana (seedling) | 365–540 days | crops-balance.md | 84 (band 71–90) | 16.75 h | yes |
| Abacaxi (seedling) | 420–540 days | F3 | 87 (band 71–90) | 17.75 h | no |
| Café (seedling) | 730 days | crops-balance.md | 100 (band 91–100) | 24 h | yes |

## The beta crops (for reference)

Rabanete, alface, feijão, couve, melancia, cenoura, amendoim, girassol, milho, abóbora, batata, tomate (Nível 21),
morango (24), batata-doce (27), milho-pipoca (30), cebola (33) and algodão (36). Their numbers are in
`crops-game-table.md`.
