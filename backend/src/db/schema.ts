import {
  pgTable,
  uuid,
  text,
  bigint,
  boolean,
  integer,
  date,
  timestamp,
  unique,
  check,
  index,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// ─── Users ───────────────────────────────────────────────────────────────────
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  nama: text('nama').notNull(),
  email: text('email').unique().notNull(),
  passwordHash: text('password_hash'),
  googleId: text('google_id').unique(),
  avatarUrl: text('avatar_url'),
  siklusTgl: integer('siklus_tgl').notNull().default(26), // 1-31
  reportEmailEnabled: boolean('report_email_enabled').notNull().default(true),
  lastReportPeriod: text('last_report_period'), // Format: 'YYYY-MM'
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

// ─── Tagihan (Template tagihan rutin) ────────────────────────────────────────
export const tagihan = pgTable(
  'tagihan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    nama: text('nama').notNull(),
    nominal: bigint('nominal', { mode: 'number' }).notNull(),
    tanggalJatuhTempo: integer('tanggal_jatuh_tempo').notNull(), // 1-31
    kategori: text('kategori').notNull().default('Lainnya'),
    catatan: text('catatan'),
    isBerulang: boolean('is_berulang').default(true),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [index('tagihan_user_idx').on(t.userId)]
);

// ─── Tagihan Bulan (Status per bulan) ────────────────────────────────────────
export const tagihanBulan = pgTable(
  'tagihan_bulan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tagihanId: uuid('tagihan_id').references(() => tagihan.id, {
      onDelete: 'cascade',
    }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bulan: integer('bulan').notNull(), // 1-12
    tahun: integer('tahun').notNull(),
    status: text('status').notNull().default('belum_lunas'), // belum_lunas | lunas | terlambat
    tanggalBayar: timestamp('tanggal_bayar', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    unique().on(t.tagihanId, t.bulan, t.tahun),
    index('tagihan_bulan_user_period_idx').on(t.userId, t.bulan, t.tahun),
  ]
);

// ─── Transaksi ────────────────────────────────────────────────────────────────
export const transaksi = pgTable('transaksi', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  jenis: text('jenis').notNull(), // pemasukan | pengeluaran
  nominal: bigint('nominal', { mode: 'number' }).notNull(),
  kategori: text('kategori').notNull(),
  deskripsi: text('deskripsi'),
  tanggal: date('tanggal').notNull().default(sql`CURRENT_DATE`),
  tagihanBulanId: uuid('tagihan_bulan_id').references(() => tagihanBulan.id, { onDelete: 'set null' }),
  isBudgeted: boolean('is_budgeted').default(true).notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
},
(t) => [
  index('user_tanggal_idx').on(t.userId, t.tanggal),
  index('transaksi_tagihan_bulan_idx').on(t.tagihanBulanId),
]
);

// ─── Budget ───────────────────────────────────────────────────────────────────
export const budget = pgTable(
  'budget',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kategori: text('kategori').notNull(),
    nominal: bigint('nominal', { mode: 'number' }).notNull(),
    deskripsi: text('deskripsi'),
    bulan: integer('bulan').notNull(), // 1-12
    tahun: integer('tahun').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [unique().on(t.userId, t.kategori, t.bulan, t.tahun)]
);

// ─── Saving Goals (Target Tabungan) ───────────────────────────────────────────
export const savingGoals = pgTable(
  'saving_goals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    nama: text('nama').notNull(),
    targetNominal: bigint('target_nominal', { mode: 'number' }).notNull(),
    terkumpulNominal: bigint('terkumpul_nominal', { mode: 'number' }).notNull().default(0),
    targetBulan: text('target_bulan'), // Format: 'YYYY-MM'
    kategori: text('kategori').notNull().default('Tabungan'), // 'Darurat' | 'Liburan' | 'Kendaraan' | 'Gadget' | 'Investasi' | 'Lainnya'
    warna: text('warna').notNull().default('#2B6CB0'),
    ikon: text('ikon').notNull().default('savings'),
    catatan: text('catatan'),
    isCompleted: boolean('is_completed').default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [index('saving_goals_user_idx').on(t.userId)]
);

// ─── Types ────────────────────────────────────────────────────────────────────
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Tagihan = typeof tagihan.$inferSelect;
export type NewTagihan = typeof tagihan.$inferInsert;
export type TagihanBulan = typeof tagihanBulan.$inferSelect;
export type Transaksi = typeof transaksi.$inferSelect;
export type NewTransaksi = typeof transaksi.$inferInsert;
export type Budget = typeof budget.$inferSelect;
export type NewBudget = typeof budget.$inferInsert;
export type SavingGoal = typeof savingGoals.$inferSelect;
export type NewSavingGoal = typeof savingGoals.$inferInsert;
