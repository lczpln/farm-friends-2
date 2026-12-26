# The stall at every farm gate (#756): decisions and handoff

Mockups and decisions for player stalls on the shared trail. No game code yet. The issue body of #756 is the source of
truth; this file sums it up as of 2026-12-25 for whoever builds it next. Text on the boards is Portuguese, as in the game.

## What is decided (owner, 2026-12-25)

**Direction**
- One stall per farm, on the trail (#686), on the grass left of the gate path. The owner puts items from the Bolsa on it;
  anyone else walking the trail taps it, sees what is for sale and buys.
- The owner sets each price inside a band around the item's reference price (below).
- Locked tools never go on it (#208): regador, enxada, picareta, machado, foice, vara de bambu. Only the vara de bronze
  and the vara de prata can be sold. In the Bolsa tab a locked tool shows grey with the padlock.

**Collecting at the stall (game feel over a receipt like Danilo's)**
- A sale does not pay the owner's réis. The slot gets a state "sold, waiting to be collected" and shows a coin.
- The owner taps the stall: tapping a sold slot collects only that one (coin sound, coins fly to the réis). With nothing
  selected, the receipt sums every sale and the plank is "Coletar tudo" (all coins fly together). No round key.
- The owner can take back what has not sold (board 5; which variant is still open).

**Balance**
- Price band 1× to 2× the reference price. Floor 1× so the stall is never a hidden gift around the gift quota (#645);
  ceiling 2× stays under the fair's 3×.
- Reference price: Danilo's `sellPrice` × the quality multiplier (`priceAtQuality`), as the shipping box.
- 4 slots in the beta, one stack of one item each. Later: one paid slot at a time through Tio Cedinho.
- Buyer cap: 20 units a day in all, 10 from one stall, shaped like the theft limits (`constants/theft.ts`, #651).
- Seller cap: the day's profit above Danilo's price is at most half of `CASUAL_INCOME_PER_DAY` at the seller's Nível.
- No buying from one's own stall. Stolen loot needs no rule (unmarked once the thief leaves the farm, #610).

**Look (from the boards)**
- 1-A: the market stall, as its own smaller piece (not Tia Lurdinha's `banca-feira` itself).
- 3-A: the buyer's sheet is the shops' sheet; the price shows only in the receipt; below it, how much the buyer may
  still buy today ("Hoje: 2 de 10 nesta banca").
- 4-A: the owner's sheet "Sua banca" + Bolsa tab, as above.

## Still open
- Board 2a, what a buyer sees: D goods on the counter, E awning rolled/unrolled, F flag on the post, G bell, H pennants.
- Board 2b, what the owner sees: Z coins in the sold slot, W coin jar, V coin pip on the home pin, U coin pip on the
  porteira's travel bubble. Recommended owner-only (theft exists; public coins invite "can I take it?").
- Board 2c, the sale notice: N1 toast with the buyer's head, N2 only a "tlim" and the pip, N3 a paper on login like
  Danilo's receipt, N4 nothing.
- Board 5, taking an item back: A like the Baú's Retirar, B one tap takes all, C A plus an editable price ("Mudar preço").
- Buying while the owner is offline; only friends or anyone on the trail; slot growth through Tio Cedinho.

The mockups' recommendations (not decided): 2a D + E, 2b Z + V/U owner-only, 2c N1 while playing + N3 on login, 5 C.

## Boards
| File | Shows | Chosen |
| --- | --- | --- |
| `1-banca-na-trilha.png` | stall look A/B/C at the gate | A |
| `2a-quem-compra-ve.png` | buyer signs D, E, F, G, H | open |
| `2b-dono-ve.png` | owner signs Z, W (owner vs others), V, U | open |
| `2c-aviso.png` | sale notice N1 to N4 | open |
| `3-quem-compra.png` | buyer sheet A (price in receipt), B (tags) | A |
| `4-dono.png` | owner sheet A (Coletar tudo), B (one coin + round key), C (add from Bolsa) | A (C's add flow stands) |
| `5-retirar.png` | taking back A, B, C; Bolsa cheia; slot sold in part | open |

The first round's board 2 (`2-sinais.png`) was replaced by 2a/2b/2c; the first comment on #756 links its commit.
They are composites of real DPR-2 phone screenshots (dev-login e2e build, temporary local hacks to stand a piece by
each gate) with the game's atlas icons, bitmap fonts and paper scenes. The stall additions are mockup pixels, not art.

## Implementation notes
- **Shared rules** (`packages/shared`): a `stall/` module and `constants/stall.ts` (band, slots, buyer and seller caps,
  as named constants), versioned `PlayerDoc` field for the owner's slots (item stack, unit price, sold quantity and
  réis waiting) and the buyer's day counters; price clamp from `priceAtQuality(itemInfo(id).sellPrice, quality)`; reuse
  the locked-tool check of the shipping box / Tia Lurdinha (`checkSell`) and `fitsInBag`; day turns as the theft and
  gift quotas do (Brasília day). Vitest for every rule (band, caps, collect once, withdraw).
- **Server**: the stall lives on the trail, so `TrailRoom` (`apps/server/src/rooms/`) takes the commands (add, price,
  withdraw, buy, collect), checks the farmer stands by the stall (as the Baú's `guardarNoBau`/`pegarDoBau`), and
  changes both docs in one step in the `GameStore`. Safety: the buy is atomic (stock, price and caps re-read at the
  moment of the buy; a stale or double buy is refused), uncollected réis live in the owner's doc on the server and
  survive reconnects, a slot can never be collected twice, and a buy is refused once the item was withdrawn ("Esse
  item saiu da banca"). Room state carries what others may see (slots for sale), never the owner's waiting money unless
  the owner-only signs are chosen to show it only to the owner.
- **Map**: `buildTrailMap` (`trail/trailMap.ts`, `TRAIL_LAYOUT`) places the stall piece per gate, left of the gate path;
  the own gate's FAZENDA sign sits there today and must move. Raised gates (`trail/GateRaising`) need their stall too.
- **Client**: one show for every trade (CLAUDE.md "Trades"): the buyer's and owner's sheets are `BagView.shop` views in
  `ui/bag/BagSheet` with `farm/shopFeedback`, `ShopExchange`, `bag.awaitTrade()`/`tradeRefused()`; the Bolsa tab and
  withdraw reuse the Baú transfer flow (`farm/FarmChest`, quantity starting at the max); money shows through
  `hud.showChange` / the trade row; `trail/HomePin` and the action bubbles' counts for the far-away signs if chosen;
  `ui/kit/Toast` for N1; Danilo's `DaniloReceipt` look for N3.
- **Art and audio**: the stall is a new piece through asset-atelier (`MLAB`, `pnpm art:export`), at density 2, judged
  beside the house (`tools/bench-casa.ts`); never hand-edit exported files. New sounds through chirp in `audio/` and
  `docs/audio/sound-map.md`.
- **Wiki**: the PR that adds the stall updates `/wiki` (numbers from shared, texts in `apps/site/src/wiki/texts.ts` /
  `guideTexts.ts`, search words) in the same PR.
- **Plan**: #208 (trade) is in `docs/plan/roadmap.md`; the stall is its place in the world and belongs beside it there.
  Break #756 into issues (shared rule, server, stall art, owner UI, buyer UI) before building, per its acceptance
  criteria.
