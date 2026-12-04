import { db } from '../db';
import { transaksi, NewTransaksi } from '../db/schema';
import { eq, and, sql, isNull, gte, lte, or, ilike, asc, desc } from 'drizzle-orm';
import { NotFoundError } from '../utils/errors';

export interface TransaksiFilters {
  startDate?: string;
  endDate?: string;
  jenis?: 'pemasukan' | 'pengeluaran';
  isBudgeted?: 'true' | 'false';
  search?: string;
  sort?: 'terbaru' | 'terlama' | 'terbesar' | 'terkecil';
  page?: number;
  limit?: number;
}

export const getTransaksiList = async (userId: string, filters: TransaksiFilters) => {
  const { startDate, endDate, jenis, isBudgeted, search, sort = 'terbaru', page = 1, limit = 10 } = filters;
  const pageNum = Math.max(1, page);
  const limitNum = Math.min(100, Math.max(1, limit));
  const offset = (pageNum - 1) * limitNum;

  const conditions = [
    eq(transaksi.userId, userId),
    isNull(transaksi.deletedAt),
  ];

  if (startDate) {
    conditions.push(gte(transaksi.tanggal, startDate));
  }
  if (endDate) {
    conditions.push(lte(transaksi.tanggal, endDate));
  }

  if (jenis === 'pemasukan' || jenis === 'pengeluaran') {
    conditions.push(eq(transaksi.jenis, jenis));
  }

  if (isBudgeted === 'true' || isBudgeted === 'false') {
    conditions.push(eq(transaksi.isBudgeted, isBudgeted === 'true'));
  }

  if (search && search.trim()) {
    const pattern = `%${search.trim()}%`;
    conditions.push(or(ilike(transaksi.kategori, pattern), ilike(transaksi.deskripsi, pattern))!);
  }

  const orderByClauses = (() => {
    switch (sort) {
      case 'terlama':
        return [asc(transaksi.tanggal), asc(transaksi.createdAt)];
      case 'terbesar':
        return [desc(transaksi.nominal), desc(transaksi.tanggal), desc(transaksi.createdAt)];
      case 'terkecil':
        return [asc(transaksi.nominal), desc(transaksi.tanggal), desc(transaksi.createdAt)];
      case 'terbaru':
      default:
        return [desc(transaksi.tanggal), desc(transaksi.createdAt)];
    }
  })();

  const [rawDbData, countResult] = await Promise.all([
    db
      .select()
      .from(transaksi)
      .where(and(...conditions))
      .orderBy(...orderByClauses)
      .limit(limitNum)
      .offset(offset),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(transaksi)
      .where(and(...conditions)),
  ]);

  const data = rawDbData.map((t) => ({
    ...t,
    nominal: Number(t.nominal),
  }));

  return {
    data,
    meta: {
      total: Number(countResult[0].count),
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(Number(countResult[0].count) / limitNum),
    },
  };
};

export const createTransaksi = async (data: NewTransaksi) => {
  const [newTransaksi] = await db.insert(transaksi).values(data).returning();
  return newTransaksi;
};

export const updateTransaksi = async (userId: string, transaksiId: string, data: Partial<NewTransaksi>) => {
  const [updatedTransaksi] = await db
    .update(transaksi)
    .set(data)
    .where(and(eq(transaksi.id, transaksiId), eq(transaksi.userId, userId), isNull(transaksi.deletedAt)))
    .returning();

  if (!updatedTransaksi) {
    throw new NotFoundError('Transaksi tidak ditemukan');
  }

  return updatedTransaksi;
};

export const deleteTransaksi = async (userId: string, transaksiId: string) => {
  const [deletedTransaksi] = await db
    .update(transaksi)
    .set({ deletedAt: new Date() })
    .where(and(eq(transaksi.id, transaksiId), eq(transaksi.userId, userId), isNull(transaksi.deletedAt)))
    .returning({ id: transaksi.id });

  if (!deletedTransaksi) {
    throw new NotFoundError('Transaksi tidak ditemukan');
  }
};
