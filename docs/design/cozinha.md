# The farmhouse's kitchen (#201, #803, #804)

The first renovation of the farmhouse: Tio Cedinho adds a kitchen beside the bedroom, with a wood stove that cooks 39 dishes: eight of the first day and 31 of 2026-12-29. Decided by Lucas on 2026-12-26, 27 and 29. The second renovation (bedroom, wooden bed, wardrobe) is #806; the third is open and nothing in the game mentions it.

## The renovation

- One order at the carpentry, on the tab “Casa”: Nível 15, 35,000 réis, 60 lenha, 40 pedra, six working hours. It uses the repairs' table, price, single job and clock (`REPAIR_ID.casa`), so the house's tier is `doc.repairs.casa`: 0 is the house every farm starts with, 1 has the kitchen.
- The tab shows the next room only: a model of the house with the room dropping into place, its Nível, cost, hours and the time it would be ready. With nothing left to build it shows the house as it is.
- The room goes from 6 x 6 to 10 x 6 tiles, one rectangle without a wall between bedroom and kitchen. A house may only grow to its right (+u): growing forward would move the door, and growing left or back would shift every place saved inside it (the bed, machines, decorations, the farmer). Each tier has a map of its own (`HOUSE_FILES`, written by `tools/make-farm-map.ts --house-only`).
- The bedroom, its esteira, what the owner placed and whoever is asleep stay as they are when the kitchen comes. The door and the bed work all through the job.
- The bigger room does not fit a phone's screen at the size the bedroom is shown, so in the renovated house the view keeps the farm's size and follows the farmer.
- What comes with the room is fixed: stove, sink, cupboard, rug. The decorations sold at the carpentry (checked table, clay filter, log pile) are not part of it, so nobody is given what others paid for.

## The work site

`packages/shared/src/repairs/houseWork.ts` works out where Tio works from where the house stands now, on every screen for itself. It is a picture: it blocks nothing, no rule reads it and an order is never refused for want of room.

1. A scaffold at the right wall, the longest of 3, 2 or 1 tiles that has clear ground. The house hides its left and back walls from the player, and in front it would be in the way of the door.
2. No room for one: Tio alone at a wall, keeping off the way to the door.
3. Nobody can get near the house: Tio at the gate.

While the job runs the house cannot be moved (`isUnderWork`); things round it can, and the scaffold goes to the next place that fits. It is done by the server's clock, whether the owner is asleep, away or offline.

## The stove

- One dish cooks at a time, by the server's clock, and waits for ever once done. With [a longer queue](#the-queue) the next one starts by itself. Only the owner cooks and takes.
- A dish burns the lenha its recipe says, one unless its line in the table has another `lenha` (Lucas 2026-12-29), as in the oven, and costs none of the farmer's energy. The sashimi is raw fish: `lenha: 0`, and the stove stays unlit while it is made. It is the only raw dish of the 72. Lenha was all that held it back: at its first 180 réis (work 1), whoever fished and cut sashimi all day with the energy the garden leaves over would earn up to 78 % more at Nível 15. At 60 réis and work 0.3 that is at most 24 % there, 14 % at 20 and 8 % at 40.
- “Peixe” in a recipe is any **common** fish. A rarer one never goes in the pan.
- The cheapest units go in first, so good fish and stars are kept for last. A dish has the stars of its worst ingredient. Units of different stars may go in together.
- A recipe has at most three ingredients, what the receipt of the book fits. It opens no sooner than its newest ingredient and gives back at most a fifth of the energy bar.
- A full Bolsa leaves the dish in the pan.
- Dishes of the stove and the oven fill the same belly ([satiety](#satiety)).
- No dish gives a buff. The first plan of 2026-12-06 had one each ([what is left of it](economy-balance.md#food)); the table Lucas approved has energy, price and XP.

| Nível | Dish | Ingredients | Minutes | Base réis | Net réis | Work | XP at its Nível | Energy |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 15 | Sashimi | 1 × peixe comum | 2 | 60 | 54 | 0.3 | 9 | +10 |
| 15 | Pamonha | 2 × milho | 10 | 1,200 | 596 | 2 | 61 | +15 |
| 15 | Refogado da horta | 1 × taioba, 1 × almeirão, 1 × mostarda | 5 | 600 | 463 | 1 | 31 | +10 |
| 15 | Mingau de painço | 2 × painço, 2 × milheto | 8 | 450 | 392 | 1.5 | 46 | +11 |
| 15 | Doce de melancia | 1 × melancia | 30 | 600 | 516 | 2 | 61 | +12 |
| 16 | Arroz, feijão e couve | 1 × arroz, 1 × feijão, 1 × couve | 15 | 750 | 519 | 2.5 | 77 | +15 |
| 16 | Caruru | 2 × quiabo, 2 × amendoim, 1 × pimenta | 18 | 1,200 | 816 | 2.5 | 77 | +14 |
| 17 | Maxixada | 2 × maxixe, 1 × feijão-de-corda, 1 × coentro | 15 | 650 | 571 | 2.2 | 67 | +14 |
| 17 | Jiló frito | 2 × jiló, 1 × fubá | 6 | 1,550 | 506 | 1.2 | 37 | +13 |
| 18 | Caldo verde | 2 × batata, 1 × couve | 20 | 1,700 | 941 | 3 | 127 | +16 |
| 18 | Peixe com salada | 1 × peixe comum, 1 × alface, 1 × rabanete | 7 | 500 | 473 | 1.4 | 59 | +13 |
| 19 | Peixe frito | 2 × peixe comum, 1 × fubá | 8 | 2,100 | 1,304 | 3 | 127 | +18 |
| 19 | Geleia de jabuticaba | 3 × jabuticaba | 40 | 1,400 | 916 | 3 | 127 | +13 |
| 20 | Angu com ora-pro-nóbis | 1 × fubá, 2 × ora-pro-nóbis | 15 | 3,100 | 1,636 | 3 | 127 | +17 |
| 20 | Yakisoba | 1 × trigo, 1 × brócolis, 1 × ervilha-torta | 12 | 1,650 | 1,236 | 2.4 | 102 | +17 |
| 21 | Moqueca | 3 × peixe comum, 1 × tomate, 1 × abóbora | 25 | 4,400 | 3,058 | 5 | 267 | +22 |
| 21 | Macarronada | 2 × trigo, 1 × tomate, 1 × manjericão | 20 | 2,800 | 2,062 | 3.6 | 192 | +19 |
| 22 | Ovo cozido | 1 × ovo | 5 | 1,050 | 446 | 1 | 53 | +15 |
| 22 | Sopa de ervilha | 2 × ervilha seca, 1 × batata, 1 × salsa | 35 | 3,400 | 2,231 | 4.2 | 224 | +19 |
| 23 | Cuscuz com ovo | 1 × fubá, 1 × ovo | 12 | 3,200 | 1,816 | 2.5 | 133 | +18 |
| 23 | Panqueca de espinafre | 1 × trigo, 1 × ovo, 1 × espinafre | 10 | 2,100 | 1,271 | 2 | 107 | +17 |
| 24 | Omelete caipira | 1 × milho, 2 × ovo, 1 × cenoura | 20 | 4,650 | 3,111 | 4.5 | 240 | +20 |
| 25 | Sopa de inhame | 2 × inhame, 1 × agrião | 40 | 4,200 | 2,716 | 4.8 | 256 | +20 |
| 26 | Salada de maionese | 2 × batata, 1 × cenoura, 1 × maionese | 20 | 4,600 | 2,621 | 4 | 213 | +20 |
| 29 | Peixe com manga | 2 × peixe comum, 1 × manga, 1 × coentro | 15 | 2,100 | 1,740 | 3 | 160 | +21 |
| 30 | Bolo de fubá | 2 × fubá, 2 × ovo, 1 × leite de vaca | 30 | 9,800 | 6,036 | 6 | 320 | +25 |
| 30 | Pipoca | 1 × milho-pipoca | 3 | 950 | 376 | 0.6 | 32 | +12 |
| 30 | Arroz-doce | 1 × arroz, 1 × leite de vaca | 40 | 4,400 | 3,191 | 5 | 267 | +21 |
| 31 | Baião de dois | 1 × arroz, 1 × feijão-de-corda, 1 × queijo | 30 | 5,100 | 3,263 | 5 | 267 | +25 |
| 32 | Missoshiru | 1 × soja, 1 × nabo, 1 × cebolinha | 8 | 1,850 | 1,242 | 1.6 | 85 | +17 |
| 33 | Acarajé | 2 × feijão-de-corda, 1 × cebola, 1 × pimenta | 15 | 2,950 | 2,250 | 3 | 160 | +21 |
| 38 | Tabule de sorgo | 2 × sorgo, 1 × pepino, 1 × hortelã | 20 | 3,800 | 2,976 | 4 | 213 | +21 |
| 40 | Caldo de mandioca | 2 × mandioca, 1 × cebola, 1 × coentro | 45 | 5,900 | 3,607 | 5.6 | 299 | +26 |
| 43 | Mojica de peixe | 3 × peixe comum, 1 × mandioca, 1 × tomate | 35 | 5,000 | 3,648 | 5.5 | 293 | +28 |
| 44 | Grão-de-bico refogado | 2 × grão-de-bico, 1 × espinafre, 1 × tomate | 30 | 5,100 | 3,771 | 5 | 267 | +25 |
| 47 | Creme de abóbora | 1 × abóbora, 1 × gengibre, 1 × leite de vaca | 25 | 7,400 | 4,531 | 5 | 267 | +24 |
| 53 | Arroz com lentilha | 1 × arroz, 2 × lentilha, 1 × cebola | 30 | 5,400 | 3,841 | 5.2 | 277 | +26 |
| 56 | Quinoa com legumes | 2 × quinoa, 1 × cenoura, 1 × vagem | 20 | 3,900 | 2,764 | 4 | 213 | +24 |
| 62 | Sopa de cevadinha | 2 × cevada, 1 × cenoura, 1 × repolho | 60 | 6,700 | 5,101 | 6 | 320 | +28 |
| 66 | Cozido da fazenda | 1 × cará, 1 × milho, 1 × abóbora | 45 | 7,700 | 5,806 | 6 | 320 | +30 |

Net values subtract the ingredients as they would sell, with the cheapest common fish, and one lenha (4 réis; none for the sashimi). `pnpm exec tsx tools/crops/oven-sim.ts` prints them for the stove and the oven at every quality.

## Prices

Lucas: being a cook should be worth it (2026-12-27), and a dish must make sense beside its ingredients sold one by one (2026-12-29). One rule prices all 73 dishes, the stove's and the oven's ([its table](forno-a-lenha.md)):

- **What the ingredients are worth, plus the work.** An ingredient counts for what its plot could have earned with the newest seed of that Nível, or nobody would grow corn for the pan. The work is counted in energy spent planting that seed (`work` in `STOVE.recipes` and `OVEN.recipes`: 0.2 for a tray of peanuts, 1 for a refogado da horta, 6 for a bolo de fubá), a third of a harvest's profit each, plus 4 réis for the lenha.
- **An old, cheap crop counts for at most three times its own price.** Without that cap a dish of only old crops came out at 10 to 70 times what they sell for.
- **At least 20 % over the ingredients sold apart,** with eggs, milk and cheese at three stars, as well-fed animals always give them, and the crops at none, as a dish has the stars of its worst ingredient. Without that floor cheese beside a plain tomato was worth more sold by itself.

Prices are rounded to 50 réis, to 100 from 5,000 up. The omelete caipira was the only dish of before that broke the rule and went from 5,000 to 4,650 (Lucas: “Vamos igualar pra não dar pra explorar isso”). `packages/shared/src/constants/recipe.test.ts` holds the floor for every dish: a new one that breaks it fails.

## Satiety

Lucas 2027-01-01: one dish, then four hours without eating, made the kitchen weak, whatever the dish. Now the belly goes from 0 to 100 % (`SATIETY`, `commands/meals.ts`):

- A dish fills **15 % plus 1 % for each point of its energy**: the sashimi 25 %, the moqueca 37 %, the best dishes 45 %.
- It empties evenly, 100 % in four hours, with the game closed too.
- A dish is eaten whenever it fits in what is left. At full energy it stays in the Bolsa.
- The doc keeps one number, when the belly is empty again (`satisfiedUntil`), so a save from before is read right as it is.

The fixed 15 % is what makes the better dish the better meal. By energy alone every dish would give the same for a full belly, and the sashimi, which costs next to nothing, would be the only one worth eating.

| Dish | Energy | Fills | Energy a day, four visits: before → now | All day: before → now |
| --- | ---: | ---: | ---: | ---: |
| Sashimi | 10 | 25 % | 30 → 150 | 40 → 190 |
| Pamonha | 15 | 30 % | 45 → 180 | 60 → 240 |
| Moqueca | 22 | 37 % | 66 → 176 | 88 → 286 |
| Cozido da fazenda | 30 | 45 % | 90 → 240 | 120 → 330 |

What it does to a day, for who always picks the best plan (it eats sashimi and sells the rest), against the four-hour wait: a casual player earns up to 1.5 % more réis and 1.5 to 9 % more XP; who plays all day 2 to 4 % more réis (9 % at Nível 15) and 9 to 14 % more XP (22 % at Nível 15).

## The queue

Players asked to leave several dishes at once (Lucas 2026-12-30). The stove and the yard's oven each have a queue of their own (`PlayerDoc.cooking`, shared `commands/cookingQueue.ts`):

- One dish cooks at a time. The next starts the moment the one before it is done, also with the game closed.
- Ingredients and lenha are paid as each dish goes in. A finished dish keeps its place until it is taken.
- Its steps are bought at the place itself, for réis only, and open at once (`COOKING_STEPS`, the only place the numbers live).

| Place | 3 dishes | 5 dishes |
| --- | --- | --- |
| Stove | Nível 24, 90,000 réis | Nível 29, 130,000 réis |
| Oven | Nível 27, 75,000 réis | Nível 33, 120,000 réis |

It opens at Nível 24 because at 21 to 23 the moqueca already makes cooking worth 19 % of a casual day, and a full queue there would make it 36 %. What holds a long queue back is the lenha: a casual player with the 17 a day of the farm's own trees earns 0.6 to 2.3 % more with 1, 3 and 5 places than with 1, 2 and 3, and one who plays all day under 2 %, as the fire burns the same hours.

## XP

Taking a dish off the fire gives `work` times the XP the newest seed of the player's Nível gives per energy (`cookingXp`). It follows the player's Nível, so an early dish is still worth making at Nível 30. It comes with the dish, not at the start, and is never doubled: rested XP is for harvests.

## A day with both

What the best plan of a day earns with the stove and the oven, against the same day without cooking: garden, eggs, milk, monjolo, fishing for the pan, and the lenha of the farm's own trees (2.6 fall a day), one a dish. The casual player comes four times a day, the other plays all day. The 54 dishes of 2026-12-29 were simulated against the 18 of before:

| | Before | With all 72 |
| --- | ---: | ---: |
| Casual, up to Nível 20, réis | +3 to 9 % | +3 to 12 % |
| Casual, Níveis 21 to 23, réis | +16 to 19 % | the same |
| Casual, from Nível 24, réis | +7 to 11 % | +8 to 16 % |
| Two visits a day, réis | | +3 to 18 % |
| All day, from Nível 40, réis | +11 % | +18 to 21 % |
| Casual, from Nível 40, XP | +14 to 17 % | +18 to 24 % |
| All day, from Nível 40, XP | +21 % | +27 to 30 % |

The peak at Níveis 21 to 23 is still the moqueca, the first dish well above what the garden gives then. What the new dishes change most is the way from Nível 31 on, where nothing new opened. Lenha is what holds cooking back: without it the fires would run all day.
