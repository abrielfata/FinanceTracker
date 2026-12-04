import { db } from '../db';
import { tagihan, tagihanBulan, NewTagihan, transaksi } from '../db/schema';
import { eq, and, isNull, ne, inArray } from 'drizzle-orm';
import { NotFoundError } from '../utils/errors';
import { clampDay, formatDateParts, getWIBParts } from '../utils/date';

export const ensureTagihanBulanForMonth = async (
  userId: string,
  targetBulan: number,
  targetTahun: number
) => {
  const activeTagihan = await db
    .select({
      id: tagihan.id,
      isBerulang: tagihan.isBerulang,
      createdAt: tagihan.createdAt,
    })
    .from(tagihan)
    .where(and(eq(tagihan.userId, userId), isNull(tagihan.deletedAt)));

  if (activeTagihan.length === 0) return;

  const existingEntries = await db
    .select({ tagihanId: tagihanBulan.tagihanId })
    .from(tagihanBulan)
    .where(
      and(
        eq(tagihanBulan.userId, userId),
        eq(tagihanBulan.bulan, targetBulan),
        eq(tagihanBulan.tahun, targetTahun)
      )
    );

  const existingTagihanIds = new Set(existingEntries.map((e) => e.tagihanId));

  // For non-recurring bills, check if a tagihan_bulan entry already exists in ANY month
  const nonRecurringIds = activeTagihan
    .filter((t) => t.isBerulang === false && !existingTagihanIds.has(t.id))
    .map((t) => t.id);

  let nonRecurringWithAnyEntry = new Set<string | null>();
  if (nonRecurringIds.length > 0) {
    const anyEntries = await db
      .select({ tagihanId: tagihanBulan.tagihanId })
      .from(tagihanBulan)
      .where(and(eq(tagihanBulan.userId, userId), inArray(tagihanBulan.tagihanId, nonRecurringIds)));
    nonRecurringWithAnyEntry = new Set(anyEntries.map((e) => e.tagihanId));
  }

  const toInsert: Array<{
    tagihanId: string;
    userId: string;
    bulan: number;
    tahun: number;
    status: string;
  }> = [];

  for (const t of activeTagihan) {
    if (existingTagihanIds.has(t.id)) continue;

    if (t.isBerulang === false && nonRecurringWithAnyEntry.has(t.id)) {
      continue;
    }

    const createdParts = getWIBParts(t.createdAt ? new Date(t.createdAt) : new Date());
    const isBeforeCreation =
      targetTahun < createdParts.year ||
      (targetTahun === createdParts.year && targetBulan < createdParts.month);

    if (isBeforeCreation) continue;

    if (t.isBerulang === false && (targetTahun !== createdParts.year || targetBulan !== createdParts.month)) {
      continue;
    }

    toInsert.push({
      tagihanId: t.id,
      userId,
      bulan: targetBulan,
      tahun: targetTahun,
      status: 'belum_lunas',
    });
  }

  if (toInsert.length > 0) {
    await db.insert(tagihanBulan).values(toInsert).onConflictDoNothing();
  }
};

export const getTagihanList = async (userId: string, bulan?: number, tahun?: number) => {
  const wibNow = getWIBParts();
  const targetBulan = bulan ?? wibNow.month;
  const targetTahun = tahun ?? wibNow.year;

  await ensureTagihanBulanForMonth(userId, targetBulan, targetTahun);

  const list = await db
    .select({
      id: tagihan.id,
      nama: tagihan.nama,
      nominal: tagihan.nominal,
      tanggalJatuhTempo: tagihan.tanggalJatuhTempo,
      kategori: tagihan.kategori,
      catatan: tagihan.catatan,
      isBerulang: tagihan.isBerulang,
      createdAt: tagihan.createdAt,
      statusBulanIni: tagihanBulan.status,
      tanggalBayar: tagihanBulan.tanggalBayar,
      tagihanBulanId: tagihanBulan.id,
    })
    .from(tagihan)
    .leftJoin(
      tagihanBulan,
      and(
        eq(tagihanBulan.tagihanId, tagihan.id),
        eq(tagihanBulan.bulan, targetBulan),
        eq(tagihanBulan.tahun, targetTahun)
      )
    )
    .where(and(eq(tagihan.userId, userId), isNull(tagihan.deletedAt)))
    .orderBy(tagihan.tanggalJatuhTempo);

  return list
    .filter((item) => item.isBerulang !== false || item.tagihanBulanId !== null)
    .map((item) => ({
      ...item,
      nominal: Number(item.nominal),
    }));
};

export const createTagihan = async (
  userId: string,
  data: Omit<NewTagihan, 'userId'>,
  targetPeriod?: { bulan: number; tahun: number }
) => {
  const [newTagihan] = await db
    .insert(tagihan)
    .values({ ...data, userId })
    .returning();

  const wibNow = getWIBParts();
  await db
    .insert(tagihanBulan)
    .values({
      tagihanId: newTagihan.id,
      userId,
      bulan: targetPeriod?.bulan ?? wibNow.month,
      tahun: targetPeriod?.tahun ?? wibNow.year,
      status: 'belum_lunas',
    })
    .onConflictDoNothing();

  return newTagihan;
};

export const updateTagihan = async (userId: string, tagihanId: string, data: Partial<NewTagihan>) => {
  const [updatedTagihan] = await db
    .update(tagihan)
    .set(data)
    .where(and(eq(tagihan.id, tagihanId), eq(tagihan.userId, userId), isNull(tagihan.deletedAt)))
    .returning();

  if (!updatedTagihan) {
    throw new NotFoundError('Tagihan tidak ditemukan');
  }

  return updatedTagihan;
};

export const deleteTagihan = async (userId: string, tagihanId: string) => {
  const [deletedTagihan] = await db
    .update(tagihan)
    .set({ deletedAt: new Date() })
    .where(and(eq(tagihan.id, tagihanId), eq(tagihan.userId, userId), isNull(tagihan.deletedAt)))
    .returning({ id: tagihan.id });

  if (!deletedTagihan) {
    throw new NotFoundError('Tagihan tidak ditemukan');
  }
};

export const payTagihan = async (userId: string, tagihanBulanId: string) => {
  // Atomic conditional update prevents duplicate transactions under concurrent requests
  const [data] = await db
    .update(tagihanBulan)
    .set({ status: 'lunas', tanggalBayar: new Date() })
    .where(
      and(
        eq(tagihanBulan.id, tagihanBulanId),
        eq(tagihanBulan.userId, userId),
        ne(tagihanBulan.status, 'lunas')
      )
    )
    .returning();

  if (!data) {
    const [existing] = await db
      .select()
      .from(tagihanBulan)
      .where(and(eq(tagihanBulan.id, tagihanBulanId), eq(tagihanBulan.userId, userId)))
      .limit(1);

    if (!existing) {
      throw new NotFoundError('Data tagihan bulan tidak ditemukan');
    }
    return existing;
  }

  if (!data.tagihanId) return data;

  const [baseTagihan] = await db
    .select()
    .from(tagihan)
    .where(and(eq(tagihan.id, data.tagihanId), eq(tagihan.userId, userId)))
    .limit(1);

  if (baseTagihan) {
    const wibNow = getWIBParts();
    const isCurrentMonth = data.bulan === wibNow.month && data.tahun === wibNow.year;
    const tanggalTransaksi = isCurrentMonth
      ? wibNow.dateStr
      : formatDateParts(data.tahun, data.bulan, clampDay(data.tahun, data.bulan, baseTagihan.tanggalJatuhTempo));

    await db.insert(transaksi).values({
      userId,
      jenis: 'pengeluaran',
      nominal: baseTagihan.nominal,
      kategori: baseTagihan.kategori,
      deskripsi: `Bayar Tagihan: ${baseTagihan.nama}`,
      tanggal: tanggalTransaksi,
      tagihanBulanId: data.id,
    });
  }

  return data;
};

export const cancelPayTagihan = async (userId: string, tagihanBulanId: string) => {
  const [data] = await db
    .update(tagihanBulan)
    .set({ status: 'belum_lunas', tanggalBayar: null })
    .where(and(eq(tagihanBulan.id, tagihanBulanId), eq(tagihanBulan.userId, userId)))
    .returning();

  if (!data) {
    throw new NotFoundError('Data tagihan bulan tidak ditemukan');
  }

  await db
    .update(transaksi)
    .set({ deletedAt: new Date() })
    .where(and(eq(transaksi.tagihanBulanId, data.id), eq(transaksi.userId, userId), isNull(transaksi.deletedAt)));

  return data;
};
