# Vila do Sino (M4 village): layout and rules

Status: decided by the owner on 2026-12-07 (thread "Desenhar o layout da vila"), with the visual/game-feel critic's
review. Numbers marked *to balance* go to the balance sims before they are final. Design context: `game-design.md`
(story, NPCs, economy 6f), `economy-balance.md` (prices).

## 1. Layout: the slope (ladeira)

Chosen from four options (central plaza, slope, crossroads, riverside). The village is one street that climbs the
portrait screen, so the camera mostly moves up and down, never sideways.

![Village map sketch](village/b2-mapa.png)
![The three portrait phone frames: arrival, climbing, top](village/b2-telas-celular.png)

The sketches show positions only, not art. The real map is a Tiled `.tmj` with atelier pieces.

- **Size:** about 33x33 tiles, about 2 phone screens tall. Smaller than the farm (36x36).
- **Bottom (arrival):** the road from the farms enters at the bottom. Tio Cedinho's carpentry on the left and Dona Cida's
  forge on the right, both inside the portrait column.
- **Middle: the fair square (largo)**, visible on the arrival screen. Tia Lurdinha's venda with the fair stall at
  its door, the mural, a bench and a fountain, about 1 tile apart, off the walking line, room for about 10 players.
- **Climbing:** Ana's house beside the street.
- **Top: the chapel square.** The chapel (ruin) with a tall bell tower, the bandstand (coreto, ruin) and Tio
  Cedinho's house.
- **Exits:** farms (bottom), forest/mata (right, from the fair square), river (top left). The lane at the top right ends in a rest corner (bench, lamp, flowers); the mine it led to moved to the Morro (Lucas 2026-12-26).
- **Walk from the gate** (3.2 tiles/s): venda 6 s, fair 7 s, Ana 7 s, Tio Cedinho 11 s, chapel 12 s.
- **First visit:** the bell tower is not on the arrival screen, so the camera pans up to it once and comes back.
- **Entry beat** *(proposed)*: every entry shows the village name card for 1.5 s; on the first visit Tio Cedinho
  meets you at the gate with one line. The village is called **Vila do Sino** (Lucas, 2026-12-07), after the chapel bell.
- **Daily loop low, story high** *(proposed)*: the venda, the fair and the mural stay within about 7 s of the gate;
  the climb is for story beats (Tio Cedinho, the chapel). If the daily coffee with Tio Cedinho becomes a must-do,
  move it lower or keep it optional.

Layout rules (critic, apply to every village map and building):
- No door, NPC post or tappable object sits screen-above a building that would hide it. Doors are on the faces
  turned to the camera; each NPC stands in front of their door.
- At least 1 tile between tappable things, so a tap never opens the wrong bubble.
- Keep NPCs and tappables inside the portrait column, not at its edges (notch, thumb).
- The arrival screen shows only village (ground continues below the gate, no black void).

## 2. One village for everyone

- One village for the whole server. The Colyseus village room has a player cap; when it is full, an identical
  instance opens ("vila 2"), and a player joins the instance where their friends are. Instances share the fair
  stock and the restoration progress.
- Restoring the bandstand and the chapel (the Festa da Colheita story) is server-wide.
- In the village, players walk through each other, so nobody blocks the street or a door.
- In M4 the farm gate leads straight to the village. The road map with friends as neighbours comes in M5.

## 3. Hours: open 5h to 19h (Brasília)

- NPCs stay until 19h (Lucas, 2026-12-07; was 17h), so players who work 8h-17h can visit after work.
- NPCs have a simple routine: they arrive at 5h when the bell rings, stay at their post, take a walk around the
  fair square, and at 19h walk home holding a lantern, saying "até amanhã". Then their window lights up with a
  2-frame silhouette moving behind it.
- A walking NPC is easy to tap *(proposed)*: it stops and turns to the player when tapped or when a player is
  within 2 tiles, and only walks the square when nobody is close.
- At night the village stays open but empty: shutters closed, lanterns lit, a "volta às 5h" sign. A tap on a closed
  door or a sleeping NPC always answers ("zzz... volta às 5h" and a soft sound), never nothing.
- Night has a social purpose: players meet without NPC noise. The mural can be read and written at night; a bench
  or small bonfire by the fountain, fireflies. Cost: lantern glow sprites, one ambient loop, a small firefly sheet.

## 4. NPCs in the village

| NPC | Post | In M4 |
|---|---|---|
| Tia Lurdinha | Venda + fair stall at its door; Tio Cedinho's house at night | Tio Cedinho's wife and Patricia's mother. Sells fixed basics and the daily fair; "Procura-se" requests. Good food, vitamins and herbs are her answer to everything, never spells |
| Patricia | The animals' stall; her parents' house at night | Their daughter. Sells hens, cows and goats |
| Dona Cida | Forge (bottom right) | The blacksmith: daughter who took over her father's forge; crafts tools to order |
| Ana | Her house (climbing) | Tio Cedinho’s niece and the player’s cousin. She talks about fishing and her cats Pancho, Pantufa and Pandora. Her prize fish grows with each retelling. |
| Tio Cedinho | Carpentry (bottom left) by day; his house (top) at night | Tia Lurdinha's husband. Story, daily coffee, orders, and big repairs with a real-time timer. Chucro and hardworking, retired but never still; coffee by day, his own craft beer once the work is done |
| Danilo | Not in the village | Collects the shipping box at midnight and delivers letters on the same round |

## 5. Buying and selling

- **Players never sell to NPCs.** All selling goes through the farm's shipping box, paid at midnight (Danilo).
  This replaces "the shop always buys everything" in `game-design.md` 6f.
- **Venda (inside, always the same, unlimited):** common seeds (moved from the bag's provisional seed tab), hay,
  pest spray, the soil probe. Fixed prices.
- **Fair (stall at the venda's door, 6 items a day):** rare ★★ seeds, saplings before the nursery, repair parts,
  wood and stone, good bait, the decoration of the week; priced as in `economy-balance.md`.
  - Stock is limited per server (all instances); first come buys.
  - Per-player cap of 1-2 of each item.
  - Two waves: 5h and noon. The noon wave restocks the same 6 items *(proposed)*, so the preview stays true.
  - Batch size scales with the players who came the day before (*to balance*).
  - An empty stall still gives something: "esgotado, volta ao meio-dia" with a countdown, plus a preview of
    tomorrow's items. On the last unit only: "Fulano levou o último" (never a list of buyers).

## 6. "Procura-se": Tia Lurdinha's requests (missions)

A mission, not a second shop. They pay coins.
- 2-3 personal requests a day, each claimable once per player. Pay about 1.5x the shipping-box value, never more on
  bulk; requests stay under about 25% of a day's income (*to balance* in the sims).
- Variety, not volume: "5 tomates ★★ e 3 cenouras", not "20 tomates". Rewards care and quality.
- Delivery is the moment: hand it over at her counter, she answers with a line written for that item, the coins
  fly, the card stamps "entregue".
- No deadline stress: an unmet request just vanishes at 19h, no penalty.
- Seen before the trip *(proposed)*: at 5h today's requests show on the farm (a HUD note or a mailbox letter), so
  the player plans the visit instead of discovering them at the counter.
- One shared server request with a progress bar on the mural, paid in reputation, a village cosmetic or a
  restoration step (e.g. "a feira ganha toldo novo"), never coins.
- The mural is in M4; space in the fair square is kept for player stalls (later milestone).

## 7. Dona Cida's forge: tools are crafted to order

Tools in 4 tiers, no durability (`economy-balance.md`).
- Order at her anvil: coins + materials, with an order panel that shows have/need icons before paying.
- The first order shows the full ritual (sparks, hammer rhythm, quench, steam); later orders have a skip tap. The
  live show is at most 5 s; the rest runs in real time, offline too, like crops. On return the tool waits glowing on
  the anvil.
- Pick-up is the biggest feedback for an item (a level-up stays the biggest moment of the game): the character holds the tool overhead (reveal pose), it shines,
  then flies to the bag.
- Optional tap-along with the hammer beats: no fail state, shaves at most about 20% of the time.
- Pending orders hang on a rack outside the forge with the owner's name.
- Later, a player's own forge pays a third of the coins plus iron bars and charcoal (unchanged).

## 8. Letters

Unlock letters arrive in the farm mailbox (decided before); Danilo delivers them on his midnight round. No post
office in the village.

## 9. Ruins

The bandstand and the chapel appear as ruins from M4, with a "reforma em breve" sign, waiting for the server-wide
restoration.
