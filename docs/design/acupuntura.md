# Wilso's acupuncture (#880)

Once a Brasília day, at any hour, Wilso sells a session at his clinic in Vila do Sino: **20 energy** for **60 % of
what that energy earns in the field** with the newest seed of the player's Nível. Rules in
`packages/shared/src/brejo/acupuncture.ts`.

## Why 20 energy, and why the price follows the Nível

Energy is worth more réis at every Nível, because the newest seed earns more per energy. So the price has to follow it:

| Price | What goes wrong |
| --- | --- |
| One price for everyone (500 réis) | 71 % of a casual day at Nível 4, nearly free at Nível 36: late game gets 12,000 réis of energy for 500 |
| A share of the day's income | The day grows by better beds, bigger bars and more plots too: the price climbs from 18 % to 79 % of what the energy earns, and late game stops buying |
| **A share of what the energy earns** | The same good deal at every Nível, never a way to print money |

`newestSeedReisPerEnergy(level)` is the measure, the one side work already uses, so a new crop on the ladder moves the
price by itself. Prices are rounded to 5, 10 or 100 réis.

## The numbers

"Earns" is 20 energy put into the newest seed, "left" is what stays after paying Wilso. The shares are of the casual
day's income (`dayIncomeAt`).

| Nível | Price | Earns | Left | Price, share of the day | Left, share of the day |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 15 | 27 | 12 | 7.5 % | 5.8 % |
| 2 | 70 | 120 | 50 | 35 % | 25 % |
| 4 | 120 | 200 | 80 | 17.1 % | 11.4 % |
| 7 | 340 | 567 | 227 | 21.3 % | 14.2 % |
| 10 | 640 | 1,067 | 427 | 14.2 % | 9.5 % |
| 13 | 1,500 | 2,533 | 1,033 | 12.5 % | 8.6 % |
| 16 | 2,200 | 3,667 | 1,467 | 11.0 % | 7.3 % |
| 20 | 3,700 | 6,133 | 2,433 | 8.6 % | 5.7 % |
| 25 | 6,600 | 10,933 | 4,333 | 6.6 % | 4.3 % |
| 30 | 7,100 | 11,800 | 4,700 | 5.9 % | 3.9 % |
| 36 and up | 7,600 | 12,733 | 5,133 | 3.8 % | 2.6 % |

So it helps most while a player has few plots and little energy, and is a small extra late (Lucas: never overpowered,
least of all in the late game).

Played by the economy simulation (`tools/crops/economy-sim.ts`, a casual player with two gardens, 14 days, 4 seeds), a
session a day adds, before its price, 14.5 % to the day at Nível 16, 9.9 % at 20, 5.1 % at 25, 5.2 % at 30, 4.2 % at
36 and 4.3 % at 50. Somebody who plays all day gains about nothing: their plots, not their energy, are the limit.

## Trade-offs

- **Fishing or mining with it loses réis.** Both earn about a third of the field per energy, or less. It is for who still has plots
  to plant, and the wiki says so.
- **Food is often the cheaper way late.** What goes in a dish would sell for 80 to 400 réis per energy it gives, and a
  session costs 370 from Nível 30 on. Cooking gives XP too, but takes planning: the session is for who has nothing
  cooked.
- **Stars, better tools and crops with a role** raise what the energy really earns, so a careful late player keeps more
  than the table says. The daily limit holds it: at Nível 36, 20 energy is 15 % of the bar.
- **No reputation discount.** Reputation changes the prices of shop goods; this is a service, as the forge is.

## Rules that keep it honest

- The room settles everything at once: price, energy and the day's turn (`takeAcupuncture`). The scene only shows it, so
  closing the game halfway loses nothing, and asking again after a lost answer is never charged twice.
- It is refused when the 20 does not fit whole in the bar (nobody pays for lost energy), when réis are short, and when the
  day's session is taken. The next one opens at 00:00 Brasília.
- The farmer has to stand by the stretcher, and a rescue from the Brejo not paid yet comes first.
