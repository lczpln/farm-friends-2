# Forno a lenha (#269)

At Nível 16 Tio Cedinho can repair the oven for 30,000 réis, 30 lenha, 100 pedra and six working hours. The Engenho stays at Nível 84 with “Em breve”.

## One batch

The oven holds one batch. Each batch consumes one lenha plus the food below and yields one dish after four real hours, including time offline. There is no extra XP.

| Nível | Dish | Input | Base réis | Energy |
| ---: | --- | --- | ---: | ---: |
| 16 | Broa de milho | 1 fubá | 1,000 | +10 |
| 16 | Doce de abóbora | 1 abóbora | 1,100 | +12 |
| 18 | Batata assada | 2 batatas | 960 | +9 |
| 21 | Tomate seco | 2 tomates | 1,100 | +12 |

The book uses the shop grid with fifteen slots per page, arrow keys and swipe navigation. The selected dish shows its energy and time beside its name, with food quantities below. The Assar button shows one log as the fuel cost. With no fuel it locks and reads “Falta lenha”. The book selects the lowest quality with enough units for the whole batch. It prefers a recipe with ordinary ingredients when first opened. If the chosen ingredient has stars, the confirmation names its quality. The dish inherits those stars for shipping. Energy never scales with quality. The simulation in `tools/crops/oven-sim.ts` subtracts both food and fuel at their shipping values.

Only the owner within reach can load or collect. Visitors see progress. Opening and browsing are free. The server validates the product, quality, level, repair, ingredients and oven availability before charging anything. A busy oven retains the product, quality, start and completion times until collection. An early or duplicate pickup fails. A full bag leaves the finished dish in place.

## Eating and feedback

The owner can use “Comer” in the bag on the farm and inside its buildings. The server checks energy and the shared meal deadline before taking a dish. Eating restores up to the energy cap and starts a four-hour wait for every dish. At full energy the dish stays in the bag. The stored `lastMeal` and `satisfiedUntil` survive travel and reconnects.

The last dish sits next to the theft icon below the energy bar, taking its place when hidden. The outer ring drains over the four hours. Tapping the dish shows the same anchored tag as the porch jar, with a clock and the remaining time. The next tap, the tag timeout or the meal deadline closes it. Trying to eat from the bag during this period still uses the framed refusal notice. The indicator disappears at the deadline.

Ingredients fly into the oven after acceptance. The fire, warm spill, smoke, crackle and progress bar run only during baking. A finished product bobs inside the stall’s thought balloon. A tap on the balloon walks to the oven and collects the batch. The usual oven action also allows collection. Collection uses the standard bag flight and the full-bag notice. Reduced motion keeps the flame and finished dish still.
