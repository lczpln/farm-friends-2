# The farmhouse's kitchen (#201, #803, #804)

The first renovation of the farmhouse: Tio Cedinho adds a kitchen beside the bedroom, with a wood stove that cooks eight dishes. Decided by Lucas on 2026-12-26 and 27. The second renovation (bedroom, wooden bed, wardrobe) is #806; the third is open and nothing in the game mentions it.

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

- One dish at a time. It cooks by the server's clock (`doc.stove`: product, stars, start and end) and waits for ever once done. Only the owner cooks and takes.
- Every dish burns one lenha, as the oven, and costs none of the farmer's energy.
- “Peixe” in a recipe is any **common** fish. A rarer one never goes in the pan.
- The cheapest units go in first, so good fish and stars are kept for last. A dish has the stars of its worst ingredient.
- A full Bolsa leaves the dish in the pan.
- Dishes of the stove and the oven share one wait of four hours between meals.
- No dish gives a buff. The first plan of 2026-12-06 had one each ([what is left of it](economy-balance.md#food)); the table Lucas approved has energy, price and XP.

| Nível | Dish | Ingredients | Minutes | Base réis | Net réis | XP at its Nível | Energy |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 15 | Sashimi | 1 peixe | 2 | 180 | 170 | 31 | +10 |
| 15 | Pamonha | 2 milhos | 10 | 1,200 | 596 | 61 | +15 |
| 19 | Peixe frito | 2 peixes, 1 fubá | 8 | 2,100 | 1,304 | 127 | +18 |
| 21 | Moqueca | 3 peixes, 1 tomate, 1 abóbora | 25 | 4,400 | 3,058 | 267 | +22 |
| 22 | Ovo cozido | 1 ovo | 5 | 1,050 | 446 | 53 | +15 |
| 23 | Cuscuz com ovo | 1 fubá, 1 ovo | 12 | 3,200 | 1,816 | 133 | +18 |
| 24 | Omelete caipira | 1 milho, 2 ovos, 1 cenoura | 20 | 5,000 | 3,461 | 240 | +20 |
| 30 | Bolo de fubá | 2 fubás, 2 ovos, 1 leite | 30 | 9,800 | 6,036 | 320 | +25 |

Net values subtract the ingredients as they would sell, with the cheapest common fish, and one lenha (4 réis). `pnpm exec tsx tools/crops/oven-sim.ts` prints them for the stove and the oven at every quality.

## Prices

Lucas: being a cook should be worth it. A dish sells for what its ingredients are worth to whoever plants at that Nível, plus the work of making it.

- The two ears of a pamonha sell for 600 réis, but at Nível 15 the plots that grew them could have held a newer seed. The price pays for that seed, or nobody would grow corn for the pan.
- The work of a dish is counted in energy spent planting the newest seed of its Nível: 1 for a sashimi, 6 for a bolo de fubá, 0.2 to 3 for the oven's (`work` in `STOVE.recipes` and `OVEN.recipes`).

The oven's prices were raised by the same rule ([its table](forno-a-lenha.md)).

## XP

Taking a dish off the fire gives `work` times the XP the newest seed of the player's Nível gives per energy (`cookingXp`). It follows the player's Nível, so a sashimi is still worth making at Nível 30. It comes with the dish, not at the start, and is never doubled: rested XP is for harvests.

## A day with both

What the best plan of a day earns with the stove and the oven, against the same day without cooking: garden, eggs, milk, monjolo, fishing for the pan, and the lenha of the farm's own trees (2.6 fall a day), one a dish. The casual player comes four times a day, the other plays all day.

| Nível | 15 | 16 | 18 | 19 | 21 | 22 | 23 | 24 | 27 | 30 | 33 | 36 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Casual, réis % | +5 | +8 | +3 | +6 | +14 | +12 | +12 | +6 | +9 | +10 | +10 | +8 |
| Casual, XP % | +4 | +4 | +4 | +4 | +9 | +8 | +8 | +6 | +7 | +7 | +8 | +6 |
| All day, réis % | +11 | +11 | +9 | +11 | +43 | +36 | +36 | +15 | +17 | +19 | +19 | +17 |
| All day, XP % | +7 | +7 | +8 | +9 | +26 | +24 | +24 | +24 | +18 | +18 | +18 | +16 |

The peak at Níveis 21 to 23 is the moqueca, the first dish well above what the garden gives then. Whoever also cuts six trees a day on the Morro reaches +66 % réis and +42 % XP at Nível 21, the most cooking can give. Lenha is what holds it back: without it the stove would run all day.
