# More crops after the beta (#324)

The beta shipped 17 crops, the ladder (`packages/shared/src/items/crops.ts`). Lucas approved the next 53, up to Nível 66,
on 2026-12-27; all of them are in the game, one row each in `packages/shared/src/items/roleCrops.ts`. Four crops wait
for a later batch (below).

## Decided (Lucas, 2026-12-27)

- **All 53 come in**, as they are ingredients for later dishes. More than one new seed at a Nível is fine, three at most.
- **The ladder does not change**: not a price, a time nor a Nível of the 17 players already know.
- **A simple choice: balance, réis or XP** (Lucas, 2026-12-29). Each crop is measured against the ladder's newest seed of
  its Nível. Players read three kinds (Lucas, 2026-12-28): **Equilibrada** (the ladder and the fast ones, whose shorter
  time stands beside the name), **Mais réis** and **Mais XP**, and a crop's numbers must earn its name:
  - **réis**: the same time; 9 to 20 % more réis, 6 to 9 % less XP. The last two (Gengibre, Cúrcuma) pay 30 and 49 % more a
    harvest than Algodão and take 6 h and 6 h 45 to its 5 h 30: an older seed has better odds of stars, and at 12 % each
    opened behind the one before it;
  - **XP**: about the same time; 7 to 21 % more XP, 8 to 17 % fewer réis. The first with 180 XP is Ervilha seca; from then on
    the ladder gives no more XP, so each new one gives 2 XP more than the one before it (182 to 194);
  - **fast**: about half the time for about half of both; 12 % more réis an hour, the same XP an hour. Pimentão gives 6 %
    more an hour and Berinjela 15 %, so that Berinjela and Sorgo are each worth planting as they open (2026-12-27).
- **The names hold with any number of stars** (0 to 3 on both seeds), a harvest and in the same time: as a seed opens, no
  other open one gives more of what it is named after, and the balanced one stands between the other two. With the better
  odds of stars of the older ones counted, each réis crop still opens ahead of them. A star is worth at least one real a unit
  (`priceAtQuality`). `crops.test.ts` checks all of it.
- **The three do not open together** (Lucas, 2026-12-29). The réis crop mostly comes a Nível after the balanced one, and
  until then (Níveis 3, 7, 9, 11, 13, 15, and 18 to 23) the new balanced seed pays more than the old réis one. At 5 and from 18
  to 21 it also gives more XP than the old XP one.
- Until 2026-12-29 a réis crop took 1.4 to 2.2 times as long. Players compare what they see: planted again in the same
  time, the XP seed gave more XP and more réis too, so the names read as wrong. With the shorter time, who comes four times
  a day earns 7 to 9 % more réis, who plays all day 9 to 14 %, and who comes twice a day the same.
- **The time in the game follows the real cycle** inside each role, and so does the Nível.
- **The XP curve and what the ladder pays stay where they are.** Side work, cooking XP and the limits of ore and bar prices go on
  being measured by the ladder alone (`newestSeedAt`), and so do the sims' marks (`LAST_LADDER_LEVEL`).
- **Seed crate:** besides the ladder's three seeds of the day, three of the ones with a role, drawn apart.
- **One harvest per planting.** Crops that regrow in life wait for #858.
- **Names:** the taro is called **Inhame** and the yam **Cará**.
- **Cassava (Nível 40) comes in only to sell**; its flour house and dishes are #857.
- **Strawberry stays at Nível 24**, though its real cycle would put it near Nível 5.

Three PRs: Nível 16 to 36 (14 crops, #853), 37 to 66 (11, #854), then 6 to 15 and 2 to 5 together (19 and 9, #855, #856).

## Rules for every batch

- **Plot crops only**, planted from seed or a small seedling. Fruit trees have their own system (`frutiferas.md`).
- **Worth planting for three Níveis** (from Nível 16; below, a Nível passes in hours): until then no crop gives as much réis and
  XP in as little time. An old seed also has more stars, so a réis crop must not out-earn the next one as it opens.
- **Prices**: seed about 38 % of the harvest's gross value; `crops.test.ts` holds every crop to its role, and the sims of
  `tools/crops` (`sim`, `season-sim`, `spending-sim`, `economy-sim`, `energy-sim`, all `--check`) must pass.
  `cropsWithoutUse` in `sim.ts` fails when a crop is never the best to plant, for any time away, by réis, by XP or for who
  wants both.
- **Game feel first:** each crop must read at a glance in the field at every stage, and its ripe stage must look
  different from the others around it.
- **Climate**: the ranges were chosen for a 7-day mean temperature (since 2027-01-02 the game goes by the temperature of the hour). Checked for the first batch: rice 20 to 35 °C in the
  soil and no less than 17 °C in flower (Embrapa, Steinmetz), scarlet eggplant best at 26 to 28 °C and poor in the cold
  (Embrapa, Plantar Jiló), castor bean 20 to 30 °C (Embrapa BPD 25), arrowroot over 25 °C and dormant under 15 °C (Embrapa,
  Hortaliças tradicionais). Frost: oats, peas, garlic and broccoli take it, rice, peppers and eggplant do not (FAO, Frost
  protection, tables 4.1, 4.4 and 4.5). Second batch, against FAO EcoCrop's best range: sorghum 27 to 35 °C, cassava 20 to
  29 °C (it grows from 10 °C, and from 15 °C here so a cold month always has a long crop), chickpea and lentil 15 to 29 °C, quinoa
  14 to 18 °C (up to 35 °C), barley 15 to 20 °C, the yams 20 to 32 °C, turmeric 20 to 30 °C (Embrapa); flax likes the cold and
  wet and suffers from late heat (Epagri). Frost: lentil, flax and barley take it as they sprout (FAO, same tables), chickpea too
  (EcoCrop). The game's ranges are a little wider or cooler, as they are for a 7-day mean. The others are estimates in the
  usual range of each crop.
- Sources of the real cycles: the codes of section 5 of `crops-catalogue.md` (Embrapa, EPAMIG, Emater-DF, UFV, UnB);
  cassava, sugarcane and coffee from `crops-balance.md`.

## The 53

Seed and sell in réis (sell per unit × units a harvest), water L/M/H as in `crops-balance.md`.

| Nível | Crop | Role | Real cycle | Source | Time in game | Seed | Sell | XP | Water | Climate °C |
|---|---|---|---|---|---|---|---|---|---|---|
| 2 | Abobrinha | XP | 45–60 days | H1 | 8 min | 9 | 8 × 3 | 12 | M | 16–27 |
| 2 | Milheto | réis | 50–60 days | G13 | 8 min | 11 | 8 × 4 | 10 | L | 20–32 |
| 3 | Manjericão | fast | 45 days | H2 | 6 min | 11 | 14 × 2 | 8 | M | 18–30 |
| 3 | Pepino | XP | 45–60 days | H1 | 11 min | 15 | 10 × 4 | 16 | H | 18–28 |
| 4 | Mostarda | fast | 45–50 days | H1 | 7 min | 10 | 15 × 2 | 9 | M | 12–24, takes frost |
| 4 | Nabo | XP | 50–60 days | H1 | 12 min | 16 | 14 × 3 | 17 | M | 11–23, takes frost |
| 4 | Maxixe | réis | 60–70 days | H1 | 12 min | 21 | 14 × 4 | 14 | M | 20–32 |
| 5 | Rúcula | fast | 40–60 days | H1 | 8 min | 14 | 18 × 2 | 9 | H | 12–22, hates rain |
| 5 | Painço | réis | 60–90 days | — | 20 min | 35 | 19 × 5 | 20 | L | 18–30 |
| 6 | Coentro | fast | 50–60 days | H1 | 12 min | 21 | 19 × 3 | 13 | M | 18–29 |
| 6 | Vagem | XP | 60–70 days | H1 | 21 min | 25 | 17 × 4 | 25 | M | 16–27 |
| 7 | Beterraba | fast | 60–70 days | H1 | 14 min | 30 | 25 × 3 | 14 | M | 12–24, takes frost |
| 7 | Feijão-de-corda | XP | 60–80 days | G6 | 26 min | 40 | 28 × 4 | 34 | L | 20–32 |
| 8 | Agrião | fast | 60–70 days | H1 | 16 min | 30 | 40 × 2 | 16 | H | 12–23 |
| 8 | Taioba | réis | 70–100 days | H1, H9 | 30 min | 55 | 78 × 2 | 28 | H | 20–31 |
| 9 | Salsa | fast | 60–70 days | H1 | 17 min | 40 | 55 × 2 | 16 | M | 13–24, takes frost |
| 9 | Cebolinha | XP | 80–100 days | H1 | 45 min | 85 | 110 × 2 | 47 | M | 12–25, takes frost |
| 10 | Almeirão | fast | 60–70 days | H1 | 18 min | 45 | 40 × 3 | 17 | M | 13–24 |
| 10 | Chuchu | réis | 80–110 days | H4 | 45 min | 120 | 77 × 4 | 39 | H | 16–26 |
| 11 | Ervilha-torta | fast | 60–70 days | H1 | 23 min | 65 | 40 × 4 | 20 | M | 11–21, hates rain, takes frost |
| 11 | Gergelim | XP | 90 days | G10 | 55 min | 115 | 60 × 5 | 59 | L | 21–32, hates rain |
| 12 | Espinafre | fast | 60–80 days | H1 | 25 min | 65 | 85 × 2 | 22 | H | 15–27 |
| 12 | Couve-flor | réis | 90–110 days | H1 | 1 h | 150 | 410 × 1 | 49 | M | 13–23, hates rain, takes frost |
| 13 | Hortelã | fast | 60–90 days | H3 | 33 min | 95 | 50 × 5 | 27 | H | 15–27 |
| 13 | Repolho | XP | 90–110 days | H1 | 1 h 20 | 200 | 520 × 1 | 82 | M | 11–23, takes frost |
| 14 | Quiabo | fast | 70–80 days | H1 | 34 min | 100 | 65 × 4 | 28 | M | 21–33 |
| 14 | Trigo | réis | 105 days | G4 | 1 h 30 | 270 | 140 × 5 | 68 | H | 11–22, hates rain, takes frost |
| 15 | Pimenta | XP | 90–120 days | H1, H5 | 1 h 45 | 280 | 150 × 5 | 103 | M | 19–30 |
| 16 | Brócolis | fast | 80–110 days | H1 | 55 min | 180 | 230 × 2 | 42 | M | 12–23, takes frost |
| 16 | Arroz | réis | 100–120 days | G1 | 2 h | 380 | 205 × 5 | 86 | H | 20–32 |
| 17 | Jiló | fast | 90–100 days | H1 | 1 h | 210 | 130 × 4 | 46 | M | 19–30 |
| 19 | Amaranto | fast | 90–100 days | — | 1 h 5 | 230 | 120 × 5 | 46 | L | 18–30 |
| 20 | Ora-pro-nóbis | fast | 90–120 days | H6, H9 | 1 h 50 | 390 | 340 × 3 | 78 | L | 17–30 |
| 22 | Ervilha seca | XP | 110–120 days | G9 | 3 h 45 | 690 | 370 × 5 | 180 | M | 11–21, hates rain, takes frost |
| 24 | Inhame | réis | 150–180 days | H1 | 4 h 15 | 1090 | 720 × 4 | 150 | H | 20–31 |
| 25 | Pimentão | fast | 100–120 days | H1 | 2 h 15 | 560 | 370 × 4 | 80 | M | 18–27 |
| 26 | Aveia | XP | 110–130 days | — | 4 h 5 | 860 | 450 × 5 | 182 | M | 11–22, takes frost |
| 28 | Alho | réis | 150–180 days | H1 | 4 h 30 | 1150 | 610 × 5 | 150 | M | 11–20, hates rain, takes frost |
| 29 | Mamona | XP | 120 days | G12 | 4 h 15 | 880 | 580 × 4 | 184 | L | 20–31 |
| 31 | Berinjela | fast | 100–120 days | H1 | 2 h 30 | 630 | 550 × 3 | 84 | M | 19–30 |
| 32 | Soja | XP | 100–150 days | G2 | 4 h 30 | 900 | 480 × 5 | 186 | M | 20–30 |
| 34 | Araruta | réis | 180–210 days | G16 | 5 h | 1260 | 830 × 4 | 150 | L | 20–31 |
| 38 | Sorgo | fast | 100–120 days | G3 | 3 h | 730 | 380 × 5 | 87 | L | 20–32 |
| 40 | Mandioca | réis | 180–360 days | crops-balance.md | 5 h 20 | 1300 | 890 × 4 | 150 | L | 15–32 |
| 42 | Linhaça | XP | 120–150 days | — | 4 h 50 | 980 | 520 × 5 | 188 | L | 11–22, hates rain, takes frost |
| 44 | Grão-de-bico | fast | 100–120 days | G8 | 3 h 10 | 770 | 400 × 5 | 92 | M | 14–24, hates rain, takes frost |
| 47 | Gengibre | réis | 240–300 days | H1 | 6 h | 1450 | 985 × 4 | 150 | H | 19–30 |
| 50 | Cará-do-ar | XP | 120–150 days | G16 | 5 h | 1000 | 660 × 4 | 190 | M | 20–31 |
| 53 | Lentilha | fast | 100–120 days | — | 3 h 25 | 820 | 430 × 5 | 99 | L | 11–21, hates rain, takes frost |
| 56 | Quinoa | XP | 145 days | G14 | 5 h 15 | 1040 | 540 × 5 | 192 | L | 14–26, hates rain |
| 59 | Cúrcuma | réis | 240–300 days | H7 | 6 h 45 | 1600 | 890 × 5 | 150 | H | 20–31 |
| 62 | Cevada | fast | 110–120 days | G5 | 3 h 55 | 1000 | 520 × 5 | 114 | H | 11–21, hates rain, takes frost |
| 66 | Cará | XP | 150–180 days | H1 | 5 h 30 | 1080 | 710 × 4 | 194 | M | 20–31 |

## Waiting for a later batch

The Níveis are the old plan's (one Nível per real cycle). Lucas finds the jump between them too big (2026-12-27); nothing is
decided.

| Crop | Real cycle | Source | Old plan |
|---|---|---|---|
| Mandioquinha | 300–360 days | H1 | 72 |
| Cana (seedling) | 365–540 days | crops-balance.md | 84 |
| Abacaxi (seedling) | 420–540 days | F3 | 87 |
| Café (seedling) | 730 days | crops-balance.md | 100 |

## Coming back with their crops

- **Cassava (Nível 40), sugarcane and coffee** return with their old art (`art/pieces/mandioca.json`,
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

## The beta crops (for reference)

Rabanete, alface, feijão, couve, melancia, cenoura, amendoim, girassol, milho, abóbora, batata, tomate (Nível 21),
morango (24), batata-doce (27), milho-pipoca (30), cebola (33) and algodão (36). Their numbers are in
`crops-game-table.md`.
