# Economy: prices of everything beyond crops

Status: **accepted for now** (Lucas, 2026-12-06): naps and regen, food buffs and cooking skill, the Livro de Ouro as the
endless sink, and the animal and fruit-tree payback times are decided; the other numbers stay as they are until
playtests. Builds on `crops-balance.md` (crop ladder, energy 2/1/2, rested XP,
section 6 daily progression). Design context: `game-design.md` sections 4, 6e (workshops), 6f (economy), 6g (energy,
sleep, food), 6h (animals), 7 (village).

Goal (Lucas): money must not pile up after day 7; progression smooth and fun; a non-stop player at most about 2×
the casual one.

## 1. One rule prices everything: DAY

**1 DAY = what a casual player earns in a day at that level** (measured by `economy-sim.ts`, table below). Every
price is "N DAY at the unlock level", so:
- each new thing is a goal of a few hours to two days for the casual player, at any point of the game;
- prices rise with the crop ladder by themselves, and a change to the crop table moves every price with it;
- the non-stop player, who earns more, buys the same things sooner, which is the reward for playing more.

Things that make money (animals, fruit trees, food workshops) are priced by **payback**: they must pay back in 1–5
weeks and together add only about a tenth of the income, so crops stay the core.

Code: `tools/crops/items-catalogue.ts` (all constants and price formulas), `pnpm exec tsx tools/crops/items-table.ts`
(prints the tables below), `pnpm exec tsx tools/crops/spending-sim.ts` (section 3).

### DAY by level (one day of a casual player's income)

| Level | 2 | 5 | 8 | 10 | 13 | 15 | 18 | 20 | 25 | 30 | 36 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 DAY (réis) | 200 | 922 | 2.258 | 4.500 | 12.000 | 16.869 | 29.326 | 43.000 | 100.000 | 120.000 | 200.000 |

### Tools (price per tool at the village blacksmith)

| Tier | Level | DAY | Blacksmith (réis) | At your own forge |
|---|---|---|---|---|
| Bronze | 8 | 0.5 | 1.150 | 383 + 3 bars + 2 charcoal |
| Prata | 18 | 0.6 | 17.500 | 5.833 + 6 bars + 6 charcoal |
| Ouro | 30 | 0.8 | 96.000 | 32.000 + 10 bars + 12 charcoal |

| Tool | Ferro (start) | Bronze | Prata | Ouro |
|---|---|---|---|---|
| Enxada | 1 canteiro | 3 em linha | 5 em cruz | 3×3 |
| Regador | 10 cargas | 20 cargas, 3 em linha | 40 cargas, 5 em cruz | 80 cargas, 3×3 |
| Machado | árvore pequena e toco | + árvore grande | + madeira de lei (ipê, jatobá) | + arranca toco num golpe |
| Picareta | rocha pequena (pedra) | + rocha grande, minério de ferro | + quartzo e camada funda | + ouro e pedras raras |

### Ana's fishing shop (#328)

Ana sells rods for réis alone. The farmer starts with bamboo. Bronze costs 4,000 at Nível 12 and silver costs
30,000 at Nível 24. Gold stays outside the beta. A paid rod returns half its purchase price on resale through
the shipping box. The equipped rod and the starter rod stay with the farmer.

Ana gives one free can of ten worms. Orders take one to ten units at a fixed price per bait. Worms cost 1 at
Nível 1, corn dough 2 at Nível 5, live bait 3 at Nível 10, isca boa 25 and the tucunaré lure 40 at Nível 18.
Fruit bait stays outside the shop. A bait is spent on a landed fish only when active in that pool. See [the net returns](fishing-balance.md#bait)
for the effect of the rod, bait and spot. Since #399, rod tiers shift the odds and fight difficulty.
A specialized lure can now be consumed even with bamboo or bronze if the target lives in that water.

### Beds

| Bed | Level | DAY | Réis | Planks | Wool | Sleep regen |
|---|---|---|---|---|---|---|
| Esteira | 1 | 0 | 0 | 0 | 0 | ×1.1 |
| Cama de madeira | 9 | 0.6 | 1.900 | 12 | 0 | ×1.3 |
| Cama com colchão de lã | 22 | 0.8 | 48.000 | 20 | 8 | ×1.6 |
| Cama de jacarandá com colcha | 32 | 1.2 | 181.500 | 30 | 16 | ×2.0 |

### Farm animals

| Animal | Level | Shelter (for 4) | Price | Makes (value) | Bought feed | Net / day | Pays back in |
|---|---|---|---|---|---|---|---|
| Galinha | 6 | Galinheiro 970 | 150 | Ovo: 1 every 1 d, 35 | 30% | 26 | 6 d |
| Abelha (colmeia) | 12 | Apiário 5.200 | 2.600 | Mel: 1 every 2 d, 690 | 0% | 346 | 8 d |
| Cabra | 14 | Cabril 11.500 | 5.000 | Leite de cabra: 1 every 1 d, 570 | 30% | 398 | 13 d |
| Vaca | 17 | Curral 24.000 | 14.500 | Leite: 1 every 1 d, 1.200 | 30% | 848 | 17 d |
| Ovelha | 22 | Aprisco 48.000 | 24.000 | Lã: 1 every 3 d, 7.250 | 30% | 1.687 | 14 d |

| Shelter size | Holds | Cost | Level |
|---|---|---|---|
| 1 | 4 | ×1 the shelter | +0 |
| 2 | 8 | ×2 the shelter | +6 |
| 3 | 12 | ×4 the shelter | +12 |

| Utility animal | Level | Where | Réis | Upkeep / day | What for |
|---|---|---|---|---|---|
| Cachorro | 4 | Casinha (conserto do Tio) | 0 | 7 | filhote do cachorro do Tio Cedinho; guarda contra ladrão |
| Gato | 8 | Celeiro | 450 | 11 | afasta ratos do celeiro |
| Cavalo | 15 | Estábulo | 33.500 | 337 | anda 1,6× mais rápido; viagens a amigos longe |

| Dog training | Level | Réis |
|---|---|---|
| alert 1 | 4 | 210 |
| alert 2 | 8 | 900 |
| alert 3 | 12 | 4.350 |
| alert 4 | 18 | 17.500 |
| alert 5 | 25 | 80.000 |

### Fruit trees

| Fruit | Level | Fair sapling | First fruit | Harvest in season | Units per harvest | Common unit |
|---|---|---|---|---|---|---|
| Uva | 12 | 2.000 | 3 d | 1 d | 1 | 130 |
| Jabuticaba | 18 | 5.000 | 5 d | 2 d | 2 | 375 |
| Laranja | 22 | 12.500 | 6 d | 2 d | 2 | 520 |
| Manga | 28 | 18.500 | 7 d | 2 d | 4 | 725 |

See [orchard economics](frutiferas.md) for yields, seasonal returns and actual planting by biome.

### Workshops (not in the repair list) and slots

| Workshop | Level | Réis | Wood | Stone | 2nd slot | 3rd slot | 4th slot |
|---|---|---|---|---|---|---|---|
| bancada | 3 | 190 | 10 | 0 | 150 | 300 | 600 |
| carvoaria | 8 | 1.800 | 20 | 30 | 900 | 1.800 | 3.600 |
| olaria | 12 | 8.650 | 30 | 40 | 3.450 | 6.900 | 14.000 |
| forja | 15 | 20.000 | 30 | 60 | 6.750 | 13.500 | 27.000 |
| casa de farinha | 30 | 120.000 | 80 | 40 | 48.000 | 96.000 | 192.000 |
| cozinha | 17 | 19.500 | 40 | 40 | 9.700 | 19.500 | 38.500 |

| Output | Workshop | In | Time | Out |
|---|---|---|---|---|
| Tábua | Bancada | 2 madeira | 0.5 h | 1 |
| Carvão | Carvoaria | 5 madeira | 12 h | 3 |
| Barra de ferro | Forja | 2 minério + 2 carvão | 2 h | 1 |
| Tijolo | Olaria | 2 argila + 1 madeira | 4 h | 4 |
| Telha | Olaria | 2 argila + 1 madeira | 4 h | 3 |
| Cal | Forno | 3 calcário + 1 madeira | 6 h | 2 |
| Vidro | Forno | 2 quartzo + 1 areia + 2 carvão | 4 h | 1 |
| Fubá | Monjolo | 2 milhos, same tier | 4 h | 1 |
| Café torrado | Forno | 1 café | 2 h | 1 |
| Rapadura | Engenho | 1 cana | 6 h | 2 |
| Farinha | Casa de farinha | 1 mandioca | 4 h | 3 |
| Queijo minas | Cozinha | 4 leite | 24 h | 1 |
| Doce de leite | Cozinha | 3 leite + 1 rapadura | 6 h | 2 |

### Materials

| Material | Shop pays | Fair asks |
|---|---|---|
| Madeira | 5 | 15 |
| Pedra | 6 | 20 |
| Argila | 4 | 12 |
| Areia | 2 | 8 |
| Calcário | 8 | 25 |
| Minério de ferro | 20 | 60 |
| Quartzo | 30 | 90 |
| Capim (feno) | 3 | 10 |

### Tio Cedinho's repairs

| Repair | Level | Réis | Wood | Stone | Mané's time |
|---|---|---|---|---|---|
| casinha do cachorro (dog) | 8 | 3.500 | 30 | 0 | 2 h |
| ponte | 18 | 44.000 | 50 | 40 | 8 h |
| monjolo | 13 | 18.000 | 40 | 60 | 4 h |
| forno | 16 | 30.000 | 30 | 100 | 6 h |
| estufa | 25 / 28 / 34 | 150.000 / 170.000 / 270.000 | 60 / 70 / 90 | 50 / 60 / 80 | 12 / 14 / 14 h |
| engenho | 84 | 180.000 | 120 | 80 | 12 h |
| viveiro | 33 | 45.000 | 80 | 60 | 6 h |
| bica | 36 / 40 / 45 | 300.000 / 365.000 / 465.000 | 60 / 80 / 100 | 120 / 150 / 180 | 8 / 10 / 12 h |

The numbers live in shared `REPAIRS` (`constants/repairs.ts`, #271); this table and tools/crops read it. The old poço, celeiro and casa rows are gone (not in the decided list).

### Food (all known from the start; a dish opens at its reference Nível, #404)

| Dish | Nível | Ingredients | Energy | Buff kind | Buff | Lasts |
|---|---|---|---|---|---|---|
| Fruta ou legume cru | — | 1 colheita | 5 | — | — | — |
| Ovo cozido | 3 | 1 ovo | 10 | — | — | — |
| Pamonha | 3 | 2 milho | 30 | lavoura | plantar e regar −20 % energia | 1 h |
| Cuscuz | 6 | 2 fubá + 1 ovo | 30 | corte | cortar árvore −20 % energia | 1 h |
| Caldo de mandioca | 6 | 2 mandioca + 1 couve | 35 | mineração | quebrar pedra −20 % energia | 1 h |
| Peixe frito | 9 | 2 peixe + 1 fubá | 35 | pesca | janela da fisgada +20 % | 1 h |
| Bolo de fubá | 9 | 2 fubá + 2 ovo + 1 leite | 45 | xp | +10 % XP de colheita | 2 h |
| Tutu de feijão | 12 | 3 feijão + 1 farinha | 50 | corte | −30 % energia; 1 em 4 árvores dá +1 madeira | 2 h |
| Canjica | 12 | 2 milho + 1 leite + 1 rapadura | 40 | sono | cama +0,3× no próximo sono | 8 h |
| Pão de queijo | 15 | 1 farinha + 1 queijo + 1 ovo | 50 | pesca | fisgada +30 %, anel +10 % | 2 h |
| Feijão tropeiro | 15 | 2 feijão + 1 farinha + 1 ovo + 1 couve | 60 | mineração | −30 % energia; 1 em 5 pedras dá minério | 2 h |
| Galinhada | 18 | 1 milho + 2 ovo + 1 cenoura | 55 | lavoura | plantar e regar −30 %; rega dura +20 % | 2 h |
| Moqueca de peixe | 21 | 3 peixe + 1 tomate + 1 abóbora | 60 | pesca | fisgada +40 %, peixe grande +15 % | 3 h |
| Café com rapadura | 21 | 1 café torrado + 1 rapadura | 25 | andar | anda 1,3× mais rápido | 2 h |
| Doce de leite | 24 | 1 doce de leite | 35 | visita | visitas à mesa ganham reputação | 3 h |
| Queijo com doce de laranja | 27 | 1 queijo + 2 laranja + 1 rapadura | 45 | sorte | +1 chance de colheita ★★ | 2 h |
| Mesa farta (para 4) | 30 | feijão tropeiro + galinhada + pão de queijo + café | 80 | xp | +15 % XP de tudo para quem comer à mesa | 3 h |

| Cooking level | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|
| Total cooking XP | 20 | 80 | 180 | 320 | 500 | 720 | 980 | 1280 | 1620 |
| XP per dish of that level | 10 | 13 | 16 | 19 | 22 | 25 | 28 | 31 | 34 |

### Fair

| Item | Price |
|---|---|
| Semente rara ★★ (colheita sai ★★) | 3× a semente comum |
| Muda de árvore frutífera | Preço por espécie na feira, uma fruta no viveiro |
| Peça de conserto (tábua, telha, prego, vidro) | 2,5× o valor de venda |
| Madeira e pedra (até 40 de cada por dia) | 3× o valor de venda |
| Decoração da semana | 0,3–2 DIA no nível do jogador |
| Procura-se (missões da Tia Lurdinha, village.md seção 6) | paga ~1,5× o valor da caixa, 2–3 pedidos por dia |

### Decoration

| Family | Examples | DAY at the player's level |
|---|---|---|
| Pequenos | vaso de flor, banco, lampião, placa com nome | 0.1 |
| Médios | caramanchão, carrinho de mão, espantalho enfeitado, fonte | 0.4 |
| Grandes | capela de quintal, gazebo, moinho de vento, roda d'água | 1.5 |
| Sazonais (festa junina, Natal) | bandeirinhas, fogueira, presépio; só na época | 0.5 |

### Livro de Ouro (village donations)

| Tier | 1 | 4 | 7 | 10 | 13 | 16 |
|---|---|---|---|---|---|---|
| Cost (réis) | 5.000 | 20.500 | 84.000 | 343.500 | 1.407.500 | 5.764.500 |

### Fence steps (the fenced garden grows; each step is paid once)

Owner's choice (Lucas, 2026-12-16): the "2 days" band of the economy chat's simulation. The simulation ran on main's
rules (the decided XP curve and late crops, rested XP) with Ana's rods (bronze 4.000, prata 30.000) and without Dona
Cida's tools (#170); every profile (casual: four 10-minute visits; engaged: 75 minutes a day; night only: two visits at
night) saves about 1,5 to 3 days per step, the night player at most 4. The 3-day band (4.800 up to 200.000) was
rejected: the night player waits over 4 days at almost every step and nearly 7 at the longest. Level pace and the
silver rod stay as before. Code: `GARDEN_STEPS` in `packages/shared/src/farming/garden.ts` (the only place the
prices live).

| Step | Nível | Garden | Price (réis) |
|---|---|---|---|
| 1 | 5 | 20 plots | 3.200 |
| 2 | 12 | 25 plots | 13.000 |
| 3 | 22 | 30 plots | 40.000 |
| 4 | 35 | 36 plots | 130.000 |

Níveis moved (Lucas, 2026-12-17, #411): steps every 5 Níveis were too close; they now open at 5, 12, 22 and 35 (gaps of
7, 10, 13, as Níveis slow down, so the real time between steps stays close; the last lands where the beta's crops end).
Prices unchanged for now. The first garden stops at 6×6.

Days saved before paying, simulated on the old Níveis (5, 10, 15, 20), not rerun for the new ones: casual 1,5 to 2,6 per step, night only 2 to 3 (4 at most).
Idea from it, for the gate sign (#139): show how much has been saved, so waiting reads as progress.

### Second garden (#270)

At Nível 42 Tio Cedinho offers a second 4×4 garden at 360,000 réis, 120 lenha and 80 pedra for 12 working hours.
The first garden can still be 4×4. Each fence sign sells the same four steps from the table above. A player at
Nível 42 can already buy all four in order if space and funds permit. Both gardens reach 6×6 independently.
The estufa remains separate. The new fence includes a broken bica, with repairs ordered at each spout. Tier two
waters four rows. Tier three becomes useful at 5×5 and requires Nível 45. Optional bica costs are separate.

Building costs 1.8 DAY at the 200,000 reference in `dayIncomeAt`. The materials match the first barn. The new
garden costs 546,200 réis including all four expansions. One common cotton cycle nets 16 × (4 × 770 − 1,170) =
30,560 réis at 4×4 and 68,760 at 6×6. At level 42 with perfect care in season, expected daily margins for one cycle
are about 38,436 and 86,480 réis respectively. Cash recovery takes 9.37 and 6.32 days. Compare 17 nights for
the first coop with four hens and 23 for the first barn with four cows, buying feed and collecting every day
through the product quality streak. These scenarios assume enough energy and visits. They exclude building
time, material gathering, optional bica costs, crop losses and time away.

### The Baú's steps (#409; each step is paid once, at the Baú, and it grows at once)

Owner's choice (Lucas, 2026-12-25): "one day of income each". The first proposal (0.55 to 0.8 DAY) was cheap: a casual
player reaching Nível 23 or 39 already had the price in the pocket in all four biomes, at Nível 20 in three of them.
At one DAY each, Nível 15, 25, 36 and 40 move at most a day in the spending sim (four biomes, 60 days). Code:
`CHEST_STEPS` in `packages/shared/src/constants/inventory.ts` (the only place the prices live).

| Step | Nível | Slots | Price (réis) |
|---|---|---|---|
| 0 | 1 | 20 | - |
| 1 | 9 | 25 | 3.500 |
| 2 | 14 | 30 | 15.000 |
| 3 | 20 | 35 | 45.000 |
| 4 | 23 | 40 | 75.000 |
| 5 | 32 | 50 | 150.000 |
| 6 | 39 | 60 | 220.000 |

## 2. Notes on the tables

**Tools.** No durability (decided); four tiers. Lucas 2026-12-11: every farmer starts with iron tools (wooden tools
make no sense) and climbs bronze, prata, ouro (more may follow); the tier numbers in code are 0 = ferro, 1 = bronze,
2 = prata, 3 = ouro. Players read tier 1 as "cobre", the name of the ore and bar it is made of (Lucas
2026-12-26); `bronze` stays as its id in code, saves and art. Which bars each tier's forge recipe takes is still open (the costs above are the old ladder's). The blacksmith sells for coins
only; with your own forge you pay a third of the coins and bring iron bars and charcoal, which makes the forge (and
trade with serra and mata players) worth it. A tier never cuts a work's energy (owner 2026-12-17, #401: the old
×0.85, ×0.7, ×0.55 cut is dropped); it opens content: the bronze axe fells big trees and the bronze pickaxe breaks big
rocks, the prata pickaxe reaches quartz and the deep layer.

**Work areas of the hoe and the can (#401, owner 2026-12-17 "Gostei, pode aprovar").** Each tier of the hoe and the
can opens a bigger work area, picked on the tool chip. A bigger area costs more energy per tap but less per plot than
tapping them one by one, so the better tool pays off by reach (code: `WORK_AREA_ENERGY` in
`packages/shared/src/constants/tools.ts`, rules in `farming/workArea.ts`). The area follows the tier, not the Nível.

| Tool | Area | Tier | Plots | Energy per tap | Per plot | Saved vs one by one |
|---|---|---|---|---|---|---|
| Enxada | 1 plot | ferro | 1 | 2 | 2 | |
| Enxada | 3 in a line | bronze | 3 | 5 | 1.67 | 17% |
| Enxada | 5 in a cross | prata | 5 | 7 | 1.4 | 30% |
| Enxada | 3×3 | ouro | 9 | 11 | 1.22 | 39% |
| Enxada | 5×5 | diamante | 25 | 18 | 0.72 | 64% |
| Regador | 1 plot | ferro | 1 | 1 | 1 | |
| Regador | 3 in a line | bronze | 3 | 2 | 0.67 | 33% |
| Regador | 5 in a cross | prata | 5 | 3 | 0.6 | 40% |
| Regador | 3×3 | ouro | 9 | 5 | 0.56 | 44% |
| Regador | 5×5 | diamante | 25 | 8 | 0.32 | 68% |

A tap costs min(table, one plot's cost × plots worked); skipped plots are not paid; an area that works no plot costs
nothing; when the bar can't pay the whole area nothing is worked. The can spends one charge per plot, centre out.

**Dona Cida's forge in the game (#170, levels moved 2026-12-17 in #407).** The tables above are the old sim ladder; the
game sells each tier at her forge at these Níveis, réis and bars (code: `FORGE_UPGRADES` in
`packages/shared/src/constants/tools.ts`, which every screen, letter and the mine's pickaxe levels read). Prata and
ouro moved up so the forge keeps selling past Nível 28 and the gold tiers fill Níveis 35 to 43; prices did not change.

| Tool | Bronze | Prata | Ouro |
|---|---|---|---|
| Regador | 6, 1.000, 3 cobre | 16, 10.000, 6 prata | 35, 80.000, 10 ouro |
| Enxada | 8, 1.500, 3 cobre | 19, 14.000, 6 prata | 37, 90.000, 10 ouro |
| Picareta | 10, 2.500, 3 cobre | 22, 17.000, 6 prata | 41, 100.000, 10 ouro |
| Machado | 11, 3.000, 3 cobre | 25, 20.000, 6 prata | 43, 110.000, 10 ouro |

**Diamond tools (Lucas 2026-12-27: "5 diamantes cada (20 no total)").** The fourth tier takes 5 diamonds each and no
bars, so the mine's last floors feed it: floors 26 to 30 give about 1 diamond a day, a tool every 5 or 6 visits. The
diamonds still sell at the same price. Ana's rod has no diamond tier.

| Tool | Nível | Réis | What it brings |
|---|---|---|---|
| Regador | 45 | 200.000 | 5×5, 160 charges |
| Enxada | 47 | 220.000 | 5×5 |
| Picareta | 50 | 250.000 | one hit less on every rock of the mine, never the last one |
| Machado | 52 | 280.000 | a big tree in 2 blows |

**A better axe fells sooner (same day).** Prata and ouro used to add nothing over the bronze axe. Each tier above the
weakest that cuts a tree, a stump or a fallen trunk now saves one blow, never the last one (`blowsToCut` in
`packages/shared/src/wilds/wildSheets.ts`): a big tree takes 5, 4, 3 or 2 blows from bronze to diamante.

**Beds and naps (Lucas 2026-12-06: "you can sleep during the day to refill, that is the idea").** Lying in bed at
any hour (night, a daytime nap, or logged out in bed) brings energy back at **1 per minute × the bed** (mat 1.1,
wooden 1.3, wool 1.6, jacarandá 2.0). For a nap to be worth lying down, sleeping must be clearly faster than
standing: with 1/min awake, a mat nap gains 10 % and costs the time you are not playing. **Decided (Lucas,
2026-12-06): awake regen 0.5 per minute** (half the earlier 1/min), asleep 1/min × bed, so a nap is 2.2× (mat) to 4× (best bed) faster than
waiting awake. Energy costs stay as decided (2/1/2). See section 3 for what it changes.

**Animals.** Shelters are repairs with three sizes (4, 8, 12 animals; ×1, ×2, ×4 the price, 6 and 12 levels later).
With good care one young per species per week fills the shelter for free, so buying animals is the start, not a
treadmill. Bought feed takes 30 % of the produce; pasture and home-made hay cost only work (design 6h). Bees need no
feed and boost nearby fruit trees and sunflowers. Neglect only stops production (decided). Payback 6–17 days.
The dog is a free pup from Tio Cedinho (doghouse repair; Lucas 2026-12-18: the first repair is the doghouse itself, no fence); its training (alert 1–5, petiscos) is a sink that also protects
against theft. The horse is the dearest utility (2 DAY with stable), worth it for players with far friends.

**Fruit trees.** The first fruit is guaranteed. After each harvest, the next interval triples outside the season.
Fair purchases pay back in 30–34 days on average. A repaired nursery converts a single fruit into one sapling in
six hours. The orchard needs free grass and five cells of clearance between fruit tree centres along either axis.

**Workshops.** Building materials (planks, charcoal, bars, bricks, tiles, lime, glass) sell for little (×1.3 their
inputs): they exist for repairs, tools and trade, not for money. The monjolo (#269) has one job, no extra slots. Its fubá sells for 780 réis (×1.3 the two corn), inheriting their stars. The other food workshops are modelled at ×1.4
(café torrado, rapadura, farinha, queijo, doce de leite); their capacity is limited by slots, and slots are a
growing sink (0.4, 0.8, 1.6 DAY).

**Food (decided, Lucas 2026-12-06: dishes give buffs for fishing, woodcutting, mining and the like; recipes exist
from the start; one Nível since #404).** From day 2 energy is not scarce, so dishes are for their **buffs**, and
energy is a side gain. Raw produce restores a little. Every recipe shows in the kitchen from day 1 with the Nível it
opens at (its reference Nível: the old cooking level × 3, never before its ingredients can be had), so players see
what they are working towards. Cooking a dish gives Nível XP: the side work XP of 0.2 × the energy it restores
(`levels.md`); its stars follow the garden's rule with care 1 (defaults of #404). Buff kinds: fishing, woodcutting, mining, farming, XP, sleep (adds to the bed), walking, luck (quality),
visit (reputation); one buff of each kind at a time, a stronger one replaces a weaker one, timers run in real time.
Ingredients gate the dishes too: rapadura needs the engenho, queijo the cow and kitchen, so the best dishes come
late and cross biomes (fish from rio, cassava from campo). A dish sells for ×1.3 its ingredients, so cooking pays
through the buff, not the shop. "Satisfied" cap: at most 100 energy from food every 3 h (decided cap, number
proposed); buffs are not capped by it. The sim does not model buffs yet.

**Tio Cedinho's repairs.** Coins and materials as in crops-balance.md section 6 (1.5 DAY each); proposed timers from instant
(fence) to 24 h (house). Mutirão: each friend's hand takes 10 % off, one hand per friend per day, at most half.

**Fair.** Six new items a day. It sells what a player lacks at a premium (×2.5–3 the sale value, 40 of each material
a day), so friends stay the cheaper source; its "Procura-se" buys 2–3 products of the day at ×1.5–2, up to 20 units
(money in, capped).

**Decoration** is pure looks in families (0.1 to 1.5 DAY at the player's level when bought): the biggest open sink in
design 6f, and the place for seasonal items.

**Village donations (the endless sink).** Each region rebuilds the village together (coreto, praça, capela, escola,
...). Each work has stages that ask the region for coins and goods (crops, planks, tiles), so donations also absorb
produce. A player's coin donations fill their **Livro de Ouro**: tier n costs 5,000 × 1.6^n réis and gives reputation,
a plaque, a title and an exclusive decoration every 3 tiers. The geometric tiers mean that a player who donates 10×
more is only about 5 tiers ahead.

## 3. Simulation

`pnpm exec tsx tools/crops/spending-sim.ts [days] [biome]` runs `economy-sim.ts`'s two players (non-stop 7:00–23:00; casual,
four 10-minute visits) with everything above for sale. The player buys the next unlocked thing as soon as they can
while keeping half a day of income for seeds and saving for the next repair; animals and trees add income each
morning; food workshops sell their crop for more within their slots. The economy sim gained small hooks for this
(`cost`, `sale_value`, `regen_rate`, `can_cut_big`, `end_of_day`, `player_class`) and the regen and nap model
(0.5/min awake, 1/min × bed in bed, 10-minute naps when out of energy with work waiting).

Mata farm, finite sinks only (no donations); the non-stop player naps 10 minutes in bed whenever work waits and the
bar is empty. Pocket = réis in hand at day end, also in days of the player's own income.

| Day | Level (non-stop / casual) | Earned that day | Spent on items (total) | Pocket | Pocket in days of income | Animals | Trees |
|---|---|---|---|---|---|---|---|
| 1 | 8 / 3 | 12,140 / 291 | 4,050 / 0 | 1,737 / 301 | 0.1 / 1.0 | 0 / 0 | 0 / 0 |
| 3 | 14 / 7 | 26,888 / 945 | 34,720 / 1,670 | 37,718 / 1,032 | 1.4 / 1.1 | 8 / 2 | 1 / 0 |
| 7 | 21 / 13 | 70,287 / 5,583 | 290,970 / 10,870 | 38,689 / 4,781 | 0.6 / 0.9 | 17 / 4 | 2 / 0 |
| 14 | 29 / 23 | 146,421 / 52,866 | 1,072,470 / 122,220 | 108,474 / 28,028 | 0.7 / 0.5 | 40 / 8 | 4 / 3 |
| 30 | 40 / 35 | 178,322 / 142,263 | 2,221,370 / 1,256,220 | 623,011 / 202,356 | 3.5 / 1.4 | 48 / 20 | 4 / 4 |
| 60 | 55 / 45 | 192,466 / 171,258 | 3,764,870 / 3,779,370 | 3,931,523 / 1,314,940 | 20.4 / 7.7 | 60 / 60 | 4 / 4 |

This spending scenario buys one of each species at the fair and counts common harvests from January 2027.
The [orchard study](frutiferas.md) separately simulates propagation, harvest quality and denser plantings.
With donations enabled the day 30 tiers are 8 and 0, and the day 60 tiers are 13 and 12.

**Earlier reference for naps (awake 0.5/min, asleep 1/min × bed).** Non-stop player, mata. "Out of energy" = awake minutes with work
waiting (a dry or empty plot, a tree or rock ready) and no energy.

| Day | With naps: level, earned, minutes napping | No naps: level, earned, minutes out of energy | Today (1/min awake, no naps) |
|---|---|---|---|
| 1 | 8, 11,050, 770 | 6, 4,278, 955 | 8, 12,205, 727 out of energy |
| 3 | 13, 25,132, 230 | 12, 17,085, 16 | 14, 28,099 |
| 7 | 20, 61,159, 170 | 19, 56,468, 285 | 20, 66,109 |
| 14 | 27, 140,803, 70 | 26, 118,873, 153 | 28, 145,766 |

Best bed from day 1 instead of the mat: naps on day 1 drop from 770 to 370 minutes, day 7 from 220 to 120.

- **Napping is the smart play, and the bed sets how much of the day it takes.** A player who naps keeps today's
  pace; one who never lies down loses about a quarter of day 1–3 income and a level. A better bed halves the time in
  bed, so the bed is a time saver, felt most by heavy players.
- **The casual player does not notice:** offline in bed they refill at the bed's rate and never run out (0 minutes).
- **Day 1 is energy-bound either way:** a new farm has 30+ trees and rocks ready, so the non-stop player always has
  work waiting; that is true today too (727 minutes out of energy).

In the updated Mata scenario, both players hold less than two days of income through the reported
day 14 milestone. On day 30 the non-stop player holds 3.5 days and the casual player 1.4 days. The longest
gap between purchases for the casual player during the first month is three days.

`pnpm exec tsx tools/crops/spending-sim.ts --check` asserts: level ratio at most 2× on days 3, 7, 14, 30; pocket at most 3,
4 and 8 days of income on days 7, 14 and 30 for both players; the casual never waits more than 4 days for something
new in the first 30 days; the casual still unlocks the last crop between days 20 and 45. Run it after any change to
crops or prices, with the other `--check`s.

**What it does not prove yet:** players are perfect shoppers; it ignores trade between players, stealing, quality
stars, decoration and food buffs; the workshop chains for parts (bars, tiles, glass) are only priced, not simulated
(repairs still use wood, stone and coins). The DAY table comes from the casual's measured income; re-measure it if the
crop ladder changes a lot.

**Wet soil rule (#302, 2026-12-17).** A watering now lasts 24 h at least and the weather stretches it up to 36 h (the crop's water need only scales the stretch), where the sims drew 6–36 h times the crop's water factor before. The crop ladder sim (`sim.ts`) gives the very same days and shares as before (the players water every visit, so the longer wet time changes nothing they do), and `economy-sim.ts` (mata) moves the pocket by at most 1.5 % on days 14 to 60 (day 30: 2.54 M to 2.55 M non-stop, 0.92 M casual unchanged; day 60: 6.47 M to 6.48 M), levels by the same 1 to 2 on a few days of the non-stop player: no crop's income moves more than 5 %. `spending-sim.ts --check` still passes.

## 4. Next

Put these numbers in `packages/shared` as item data next to the crop table, with a Vitest test for the rules that
`spending-sim.ts --check` asserts (prices rise with level, earners pay back within their window). Model food buffs
in the sim once fishing, cutting and mining get their own sims.
