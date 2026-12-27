/**
 * Game tables. The in-memory GameStore is the truth for game state; these tables are its storage:
 * - player_docs: one JSONB PlayerDoc per player, upserted in batches every few seconds (never on each action).
 * - world_docs: server-wide JSONB docs (village, fair, weather grid...), flushed the same way.
 * - players and farms: relational rows other code queries with SQL (profiles, admin, nearest friends). Their game
 *   columns are mirrors of the doc, refreshed by the same flush, never read back into the game.
 * - friendships, friend_invites: social graph, written when it changes (not game state).
 */
import type { CharacterLook, PlayerDoc, PushEvent, ReadMail, VersionedDoc, WeatherHour } from '@ff2/shared'
import { sql } from 'drizzle-orm'
import {
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'
import { user } from './auth'

/** A request waits for the other's answer until it is accepted (a refused one is deleted). */
export type FriendshipStatus = 'pending' | 'accepted'

const createdAt = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull()

/** A user who started playing (saved a character). One per auth user; the id is the user id. */
export const players = pgTable('players', {
  id: text('id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  /** The character's name, unique by `nameKey` (case and accents do not count). */
  name: text('name').notNull(),
  nameKey: text('name_key').notNull().unique(),
  /** Before the farm exists this is the only copy; afterwards a mirror of `doc.look`. */
  look: jsonb('look').$type<CharacterLook>().notNull(),
  /** Mirrors of the doc, for SQL reads (rankings, admin). */
  level: integer('level').notNull().default(1),
  reputation: integer('reputation').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/** The player's game state. Exists from farm creation on. */
export const playerDocs = pgTable('player_docs', {
  playerId: text('player_id')
    .primaryKey()
    .references(() => players.id, { onDelete: 'cascade' }),
  /** Copy of doc.v, to find docs that still need a migration without parsing JSON. */
  version: integer('version').notNull(),
  doc: jsonb('doc').$type<PlayerDoc>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/** One farm per player; biome and world point never change after creation. */
export const farms = pgTable(
  'farms',
  {
    ownerId: text('owner_id')
      .primaryKey()
      .references(() => players.id, { onDelete: 'cascade' }),
    /** Same as doc.farm.name (set at creation; a rename must go through an account route); unique by `nameKey` (case and accents do not count). */
    name: text('name').notNull(),
    nameKey: text('name_key').notNull().unique(),
    biome: text('biome').notNull(),
    worldX: doublePrecision('world_x').notNull(),
    worldY: doublePrecision('world_y').notNull(),
    createdAt: createdAt(),
  },
  (table) => [index('farms_biome_idx').on(table.biome), index('farms_world_idx').on(table.worldX, table.worldY)],
)

/**
 * Friendship (F3, Lucas 2026-12-09): one player asks another by name and it holds only once the other accepts. A pair
 * is stored once with the smaller id first, whoever asked (`requester_id`); a refused request is deleted, so they can
 * ask again. Look up a player's friends on both columns.
 */
export const friendships = pgTable(
  'friendships',
  {
    playerA: text('player_a')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    playerB: text('player_b')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    /** Who asked: player_a or player_b. */
    requesterId: text('requester_id').notNull(),
    status: text('status').$type<FriendshipStatus>().notNull(),
    createdAt: createdAt(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.playerA, table.playerB] }),
    index('friendships_player_b_idx').on(table.playerB),
    check('friendships_ordered_pair', sql`${table.playerA} < ${table.playerB}`),
    check('friendships_requester_in_pair', sql`${table.requesterId} IN (${table.playerA}, ${table.playerB})`),
    check('friendships_status', sql`${table.status} IN ('pending', 'accepted')`),
  ],
)

/** Shareable invite links (WhatsApp); opening one makes the two players friends. */
export const friendInvites = pgTable(
  'friend_invites',
  {
    code: text('code').primaryKey(),
    inviterId: text('inviter_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('friend_invites_inviter_idx').on(table.inviterId)],
)

/** Server-wide state documents by key (village restoration, the day's fair, weather grid), each versioned. */
export const worldDocs = pgTable('world_docs', {
  key: text('key').primaryKey(),
  version: integer('version').notNull(),
  doc: jsonb('doc').$type<VersionedDoc>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/**
 * The sky's history (#300): one row per game hour holding every cell's readings as flat arrays (not 640 rows an hour),
 * kept 60 days. Written when an hour is stepped; read by the soil and the crops to settle farms nobody opened.
 */
export const weatherHours = pgTable('weather_hours', {
  hour: integer('hour').primaryKey(),
  data: jsonb('data').$type<WeatherHour>().notNull(),
})

/** The browsers a player lets notify them (Web Push), one row per device; whoever signed in there last has it. */
export const pushDevices = pgTable(
  'push_devices',
  {
    endpoint: text('endpoint').primaryKey(),
    playerId: text('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    /** The news this device does not want. */
    muted: text('muted').array().$type<PushEvent[]>().notNull().default([]),
    /** When the game last opened there with notifications on. */
    seenAt: timestamp('seen_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('push_devices_player_idx').on(table.playerId)],
)

/** Archived only in the same transaction that removes it from the player's inbox. */
export const readMail = pgTable(
  'read_mail',
  {
    playerId: text('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    id: text('id').notNull(),
    kind: text('kind').$type<ReadMail['kind']>().notNull(),
    entry: jsonb('entry').$type<Record<string, unknown>>().notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull(),
    readAt: timestamp('read_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.playerId, t.id] }),
    index('read_mail_page').on(t.playerId, t.readAt.desc(), t.id.desc()),
  ],
)
