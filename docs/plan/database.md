# Database and login (M3 groundwork)

Written ahead of M3 (2026-12-06) and merged with it. Code: `apps/server` (Node + TypeScript, Fastify for HTTP), the player document in
`packages/shared/src/player`, versioning in `packages/shared/src/docs`.

## Rule: memory is the truth

- The `GameStore` (`apps/server/src/store/GameStore.ts`) holds every player's `PlayerDoc` and the server-wide world
  docs in memory. Shared actions (`packages/shared`, synchronous: validate -> decide -> apply) change docs in place
  and mark them dirty. Colyseus rooms (M3) are views: they read and change docs only through the store.
- A flush loop writes the dirty docs to Postgres every 5 s (`FLUSH_INTERVAL_MS`) in one transaction, and once more on
  shutdown (SIGTERM/SIGINT). No action writes through to the database. A failed flush keeps the docs dirty.
- Postgres only loads everything at boot and stores batches. One process holds the store (scaling = sharding later).

## Tables

| Table | What | Written |
|---|---|---|
| `user`, `session`, `account`, `verification` | Better Auth core tables (Google accounts, sessions) | by Better Auth |
| `players` | One row per user who saved a character: `name` + unique `name_key`, `look` (before the farm exists the only copy), mirrors `level`, `reputation` | at character creation; mirrors on every flush |
| `player_docs` | `doc` JSONB = the whole `PlayerDoc`, `version` = `doc.v` | at farm creation; then by the flush |
| `farms` | One per player: `name` + unique `name_key`, `biome`, `world_x`, `world_y` (fixed in-game world point), indexed for nearest-neighbour queries | at farm creation |
| `friendships` | Mutual pair stored once, `player_a < player_b` | when friends are made (M5) |
| `friend_invites` | Invite link codes with expiry | when a link is made (M5) |
| `push_devices` | Phones and browsers that take a player's notifications: `endpoint` (key), `player_id`, `p256dh`, `auth`, `muted` (the events that device does not want), `seen_at`; 10 per player | when a player turns them on, and at each launch |
| `world_docs` | Server-wide JSONB docs by key (village restoration, the day's fair, weather grid), versioned | by the flush |

Mirror columns are copies for SQL reads (rankings, admin, profiles); the game never reads them back.

**Unique names (Lucas, 2026-12-07):** the character name and the farm name are each unique among players, ignoring
case and accents ("Sítio do Zé" = "SITIO DO ZE"). `nameKey` (shared, `account/names.ts`) makes the key stored in the
unique `name_key` columns; a taken name is refused with 409 `nome-em-uso`. Names are never mirrored by the flush: a
rename must be an account route that hits the constraint, so a collision can never fail a flush.

Schema changes: edit `apps/server/src/db/schema/`, run `pnpm --filter @ff2/server db:generate`, commit the new SQL
in `apps/server/drizzle/`. Never edit a migration that shipped. The server applies pending migrations at boot; tests
apply them to an in-memory Postgres (PGlite), so every test checks the migrations too.

## The player document (`PlayerDoc`, version 1)

Decided content: farm (name, biome drawn once, world point), look (paperdoll body, tone, wear), location, farm level
(Nível) and rested XP (the one level, no crafts since #404), wallet in réis, energy (current, max,
`updatedAt`, sleep in bed with tier), the food cap (`satisfiedUntil`), reputation (-100..100, starts 0), inventory
stacks with quality, tools (tiers, watering-can charges), shipping, farm tiles the player worked (tilled, wet until, crop with wet-time growth: dry pauses),
cleared map pieces, repairs (done / Tio Cedinho working until), steal ledger (newbie protection 3 days, per-victim wait,
daily counts for the thief and the victim), story chapter and seen beats, mailbox letters.

Provisional (design still open, may change through a migration): soil gauges per tile, the shape of rested XP,
repair ids, cleared pieces (until clearables regrow), the steal numbers (only the ledger shape is fixed). Not in v1
yet, each added by a migration when its milestone lands: animals and dog (M5/M7), trees on the farm (M6), fishing
records and baits (fishing balance still open), workshops, market stalls and request board (M7), Livro de Ouro.

### Versioning

Every stored doc has `v`. `upgradePlayerDoc` (shared, pure) upgrades an old doc step by step on load (the server's
store; the game is online only, the browser saves nothing). To change the doc: bump `PLAYER_DOC_VERSION`, add the step in
`PLAYER_DOC_MIGRATIONS`, add a test with a stored doc of the old version. A doc newer than the server is refused at
boot instead of being saved back without its new fields. World docs register one upgrader per key; an unknown key
stops the boot.

## Login

- Better Auth, **Google only** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), no email/password. Routes under
  `/api/auth` (client: `createAuthClient` from `better-auth/client`, `signIn.social({ provider: 'google' })`).
- Sign in with Apple when the game ships to iOS: one more entry in `socialProviders`, no table change.
- HTTP is Fastify (decided 2026-12-07); Better Auth runs as a Fastify route, and Colyseus (M3) attaches to the same
  Node server and port.
- **Dev login** `POST /api/auth/dev/sign-in { name? }`: a local user and session without Google. Only when
  `FF2_DEV_LOGIN=1` and `NODE_ENV` is not production. Production refuses to start with `FF2_DEV_LOGIN` set, and the
  production bundle (`pnpm --filter @ff2/server build`) replaces `NODE_ENV` at build time so the plugin is not in it.
  Tests: `config/env.test.ts`, `build.test.ts` (bundle has no dev login), `http/server.test.ts` (404 without the env).

## Onboarding routes

| Route | Does |
|---|---|
| `GET /api/profile` | `{ character, characterName, farm }`, each null until made |
| `PUT /api/profile/character { name, look }` | saves the name (`validateCharacterName`, unique) and a starter look (`isStarterLook`), 204; after the farm exists the look goes to the doc. 409 `nome-em-uso` |
| `POST /api/farm { name }` | 201 `{ name, biome }`: validates the name (unique, 409 `nome-em-uso`), rolls the biome on the server, places the farm in its biome's region, creates the doc. 409 if a farm exists or no character yet, 400 bad name |

Farm placement is provisional: one 40 km square region per biome around the village (`account/worldPlacement.ts`)
until the world map exists.

## One deploy (Lucas, 2026-12-07)

Fastify serves everything from one process and one port: the API (`/api`), the Colyseus rooms (M3, same server),
the landing site at `/` and the game at `/jogar/` (`GAME_PATH`). `pnpm build:deploy` builds the game with
`vite build --mode deploy` (base `/jogar/`), the site,
and the server bundle; `pnpm start` runs it. Both Vite builds put their hashed files in `_build/`
(`HASHED_ASSETS_DIR`), served with a one-year immutable cache; everything else (index.html, exported art, maps,
sounds) is `no-cache` and revalidated by ETag. Paths the server reads are in `apps/server/src/paths.ts` (the only
module that may use `import.meta.url`, so the bundle resolves them the same). Checked 2026-12-07: production bundle
on a real Postgres 16, site at `/`, game at `/jogar/` loads to the login screen with only the Google button.

## Run it

```sh
docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=ff2 postgres:17
DATABASE_URL=postgres://postgres:ff2@localhost:5432/postgres FF2_DEV_LOGIN=1 pnpm server
pnpm dev   # the client talks to the server through Vite's /api proxy (there is no play without it)
```

Checked end to end on 2026-12-07 (dev login -> name + look -> farm -> reload goes straight to the farm).
