# Roadmap (F0 to F6+)

Milestones and open issues tracked on GitHub. Work one issue at a time and close it from the PR.

## F0 · Tidy up

Clean repository and two visible farm bugs fixed before going live.

- #116 Add the F0 to F6 roadmap as docs/plan/roadmap.md
- #117 Hide a broken rock's gravel when its cell is tilled
- #118 Refusal sound for the hoe on tilled soil, and stop offering it there
- #119 Watering one plot must not make its neighbours look wet
- #120 Remove RESIZE listeners on SHUTDOWN in the scenes and the bag
- #121 Safety net: try/catch in update and message handlers, and send only on a connected room

## F1 · Live

The family opens the game on their phones, signs in with Google and never loses progress.

- #122 Deploy the game on the homelab with Dokploy and Cloudflare Tunnel
- #123 Daily Postgres backup off the machine
- #124 Google sign-in on the real domain
- #125 Measure game loading on 4G
- #126 Ship music in one format only
- #127 Finish PR #115: dress the village NPCs one at a time and free them on leaving
- #128 Join a room with a timeout and react to a room that drops
- #129 Pause work and walking while 'Reconectando...' shows
- #130 Trim and pack the character sheets
- #131 Bake NPCs and remote figures with idle and walk only, cropped in y too
- #132 Reference-count baked looks and free the unused ones

## F2 · Day one works alone

A family member starts with no help, plants, sells, replants and comes back the next day, by day or by night.

- #133 Start a new farm with 50 réis
- #134 Tia Lurdinha's stall: sell now at half price, buy seeds by day
- #135 Tia Lurdinha's seed crate at the farm gate
- #136 Art: Tia Lurdinha's seed crate
- #137 Tio Cedinho's tour for the first day
- #138 Fenced garden that grows: server rule
- #139 Gate sign: pay once to open the bigger garden, with the fence-moving animation
- #140 'Horta maior' tag at level up and the garden size on the medal
- #141 Set the fence step prices and bring the economy sim up to the decided rules
- #142 Rested XP, beta version
- #143 Show rested XP on the Nível ring and 'x2' on harvests
- #144 Smooth XP curve from Nível 20 up
- #145 Rebalance the late crops, strawberry to coffee
- #146 Wild things get their own position in the doc (WildState.at, doc v5)
- #147 Rocks come back in a drawn place
- #148 Weeds come back in a drawn place, after 1 day
- #149 A tree seed when felling a tree and pulling its stump
- #150 Plant a tree on grass and watch the sapling grow
- #151 Art: tree seed icon and the two young stages of a planted tree
- #152 Art: three soil tones, dry, drying and wet
- #153 Use the three soil tones in the game
- #154 Outline the plots that take water while the can is in hand
- #155 Dev-only server hooks to move the clock and seed a test player
- #156 Measure FPS on real phones
- #157 Call setDepth only when the depth changes
- #158 Remove per-frame allocations
- #159 Recover from a lost WebGL context
- #160 Split the large ground and pieces textures

## F3 · The family together

Family members find and visit each other and have somewhere to spend second-week money (tools, chapel, the mine).

- #161 Split FarmScene into components, down to about 450 lines
- #162 Answer the client that sent the command and ignore replaced seats
- #163 Accept only a gapless seq and answer malformed commands
- #164 Protocol version: reload the page when the server changes
- #165 Friend request by player name
- #166 Friends list in the Nível menu
- #167 Visits only between friends
- #168 Arrive at a friend's farm through the gate with the loading hen
- #169 Notice when a friend is on your farm
- #170 Better tools at Dona Cida's forge
- #171 Order board at the forge door for night players
- #172 Art: metal bar icons
- #173 Dona Cida smelts ore into bars
- #174 Chapel donation box
- #175 Golden Book tiers with the donor's name
- #176 Village goals: chapel, bell tower and bandstand
- #177 Art: the chapel's bell tower
- #178 Record the numbers of A Lavra
- #179 Mine room: one room per floor that takes commands
- #180 Mine floor map with stone ground and the bank under it
- #181 Mine rocks and ore
- #182 A rock the pickaxe can't break says which pickaxe is missing
- #183 The passage rock opens the stair for the whole floor
- #184 Mine mouth in the village hills and the cart shortcut
- #185 Art: dark stone mine ground with its bank
- #186 Art: the stair down and the hole it leaves
- #187 Art: the passage rock, whole and broken
- #188 Art: copper, silver and gold glints on rocks, and the ore icons
- #189 Art: mine mouth with timbering and the Pátio da Lavra
- #190 Art: the mine cart

## F4 · Theft, dog and order board

Spice between friends and one goal per session, without speeding up the curve.

- #191 Crop theft between friends
- #192 Guard dog
- #193 Art: the guard dog and its doghouse
- #194 Order board, minimal version
- #195 Simple item gift between friends
- #196 Extra reward for wood, stone, ore or fish orders

## F5 · Listen and adjust

The family plays and the numbers are reviewed against what really happens.

- #197 Review the numbers after the beta's first week

## F6+ · After the beta

Kept for after the beta. Each epic is broken into issues before work starts.

- #198 Useful village
- #199 Living world: weather, forest, fishing and ores
- #200 Meta and launch
- #201 Furniture, better beds and wardrobe
- #202 Home forge
- #203 Alchemy
- #204 Enclosures after the garden: chicken coop, silo, barn and animals
- #205 Tio Cedinho's repairs and decoration
- #206 Full rested XP: the firefly jar
- #208 Trade between players and family professions (the stall at each gate of the trail: #756)
- #209 Edit mode: move things around on your own farm
- #210 Going inside buildings: house, coop and other interiors

## Backlog

Items without a milestone or GitHub issue.

- Transparency circle, tree transparency, tool tilt, squash, 2x fruit, critic ideas, dialogue on iPhone SE, lantern at 19h and silhouette, swap mailbox and shipping box, NPC voices, weather visual effects, colour by biome and season, other ores, shared atlas, Google button and PWA.
- PR #108 (overhead axe swing): parked in the backlog to refine later (decided 2026-12-12).
- Suggested for the backlog (movable): from the code review, A5, M1, M2, M3, M5, M6, M10, M11 and the five low-priority items; from the memory plan, steps 5 to 8 (mirror left and right, pack the ground, repack the pieces atlas and normal map, streaming music and mono ambience).

## Ideas

Ideas that came up and are not yet part of the plan. They stay out of any milestone until decided.

- Separate maps for wood and ore (2026-12-13): trees and ore come back slowly so the player feels deforestation. Connects with F6+ Living world (weather, regrowing forest) and sections 6a and 6c of `docs/design/game-design.md`.
