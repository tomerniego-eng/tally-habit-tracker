import { pgTable, text, timestamp, integer, jsonb, primaryKey, uuid } from 'drizzle-orm/pg-core';

export const socialProfiles = pgTable('social_profiles', {
  id: text('id').primaryKey(),
  displayName: text('display_name').notNull(),
  friendCode: text('friend_code').notNull().unique(),
});
export const socialConnections = pgTable('social_connections', {
  pair: text('pair').primaryKey(),
  generation: uuid('generation').notNull().defaultRandom(),
  inviter: text('inviter').notNull().references(() => socialProfiles.id, { onDelete: 'cascade' }),
  invited: text('invited').notNull().references(() => socialProfiles.id, { onDelete: 'cascade' }),
  status: text('status').notNull().default('pending'),
  inviterVersion: integer('inviter_version').notNull().default(0),
  invitedVersion: integer('invited_version').notNull().default(0),
});
export const socialShares = pgTable('social_shares', {
  owner: text('owner').notNull().references(() => socialProfiles.id, { onDelete: 'cascade' }),
  peer: text('peer').notNull().references(() => socialProfiles.id, { onDelete: 'cascade' }),
  payload: jsonb('payload'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.owner, t.peer] })]);
export const socialBlocks = pgTable('social_blocks', {
  owner: text('owner').notNull().references(() => socialProfiles.id, { onDelete: 'cascade' }),
  peer: text('peer').notNull().references(() => socialProfiles.id, { onDelete: 'cascade' }),
}, t => [primaryKey({ columns: [t.owner, t.peer] })]);
export const socialCheers = pgTable('social_cheers', {
  id: text('id').primaryKey(),
  sender: text('sender').notNull().references(() => socialProfiles.id, { onDelete: 'cascade' }),
  recipient: text('recipient').notNull().references(() => socialProfiles.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
