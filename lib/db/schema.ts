import {
  bigint,
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    tgId: bigint('tg_id', { mode: 'number' }).notNull(),
    firstName: text('first_name'),
    username: text('username'),
    currency: text('currency').notNull().default('UZS'),
    timezone: text('timezone').notNull().default('Asia/Tashkent'),
    theme: text('theme').notNull().default('system'),
    quickToken: text('quick_token').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('users_tg_id_key').on(t.tgId),
    uniqueIndex('users_quick_token_key').on(t.quickToken),
  ],
)

export const accounts = pgTable(
  'accounts',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    emoji: text('emoji').notNull().default('🏠'),
    currency: text('currency').notNull().default('UZS'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('accounts_user_idx').on(t.userId)],
)

/** kind: 'expense' | 'income' */
export const categories = pgTable(
  'categories',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    emoji: text('emoji').notNull().default('🧾'),
    kind: text('kind').notNull().default('expense'),
    isSystem: boolean('is_system').notNull().default(false),
    sort: integer('sort').notNull().default(0),
    /** lowercase keywords used to auto-pick this category from free text */
    keywords: text('keywords').array().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('categories_user_idx').on(t.userId, t.kind)],
)

/** source: 'app' | 'shortcut' | 'bot' */
export const transactions = pgTable(
  'transactions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: integer('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    categoryId: integer('category_id').references(() => categories.id, {
      onDelete: 'set null',
    }),
    kind: text('kind').notNull().default('expense'),
    amount: numeric('amount', { precision: 16, scale: 2 }).notNull(),
    currency: text('currency').notNull().default('UZS'),
    note: text('note'),
    source: text('source').notNull().default('app'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('tx_user_time_idx').on(t.userId, t.occurredAt)],
)

export type User = typeof users.$inferSelect
export type Account = typeof accounts.$inferSelect
export type Category = typeof categories.$inferSelect
export type Transaction = typeof transactions.$inferSelect
