import { db } from '../db';
import { transaksi, tagihan, tagihanBulan, budget, users, savingGoals } from '../db/schema';
import { eq, and, sql, isNull, gte, lte, or, ne, desc, asc } from 'drizzle-orm';
import { getSpendingSubquery, autoCopyPreviousBudget } from './budget.service';
import { ensureTagihanBulanForMonth } from './tagihan.service';
import {
  clampDay,
  diffCalendarDays,
  formatDateParts,
  getSiklusRange,
  getWIBParts,
  parseDateParts,
  subtractMonthsClamped,
} from '../utils/date';

export const getDashboardSummary = async (
  userId: string,
  bulanNum: number,
  tahunNum: number,
  startDate: string,
  endDate: string
) => {
  // Auto carry forward budget for active/future cycle if not set
  await autoCopyPreviousBudget(userId, bulanNum, tahunNum);

  // Previous period end date clamped safely (avoids Mar 31 -> Mar 3 overflow)
  const endParts = parseDateParts(endDate);
  const prevEndParts = subtractMonthsClamped(endParts.year, endParts.month, endParts.day, 1);
  const endDateLalu = formatDateParts(prevEndParts.year, prevEndParts.month, prevEndParts.day);

  // Ensure tagihan_bulan entries exist for the target bulanNum / tahunNum
  await ensureTagihanBulanForMonth(userId, bulanNum, tahunNum);

  const wibNow = getWIBParts();

  const [
    [summary],
    [summaryKumulatif],
    rawTagihanTerdekat,
    rawBudgetSummary,
    [summaryKumulatifLalu],
    rawSavingGoals,
  ] = await Promise.all([
    // 1. Total pemasukan & pengeluaran siklus ini
    db
      .select({
        pemasukan: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pemasukan' THEN nominal ELSE 0 END), 0)`,
        pengeluaran: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pengeluaran' THEN nominal ELSE 0 END), 0)`,
      })
      .from(transaksi)
      .where(
        and(
          eq(transaksi.userId, userId),
          isNull(transaksi.deletedAt),
          gte(transaksi.tanggal, startDate),
          lte(transaksi.tanggal, endDate)
        )
      ),

    // 1b. Total kumulatif s/d akhir siklus ini (Total Saldo Sebenarnya)
    db
      .select({
        pemasukanKumulatif: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pemasukan' THEN nominal ELSE 0 END), 0)`,
        pengeluaranKumulatif: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pengeluaran' THEN nominal ELSE 0 END), 0)`,
      })
      .from(transaksi)
      .where(
        and(
          eq(transaksi.userId, userId),
          isNull(transaksi.deletedAt),
          lte(transaksi.tanggal, endDate)
        )
      ),

    // 2. Tagihan belum lunas untuk bulan target (diurutkan berdasarkan jarak hari ke hari ini)
    db
      .select({
        id: tagihan.id,
        nama: tagihan.nama,
        nominal: tagihan.nominal,
        tanggalJatuhTempo: tagihan.tanggalJatuhTempo,
        kategori: tagihan.kategori,
        isBerulang: tagihan.isBerulang,
        status: tagihanBulan.status,
        tagihanBulanId: tagihanBulan.id,
      })
      .from(tagihan)
      .leftJoin(
        tagihanBulan,
        and(
          eq(tagihanBulan.tagihanId, tagihan.id),
          eq(tagihanBulan.bulan, bulanNum),
          eq(tagihanBulan.tahun, tahunNum)
        )
      )
      .where(
        and(
          eq(tagihan.userId, userId),
          isNull(tagihan.deletedAt),
          or(isNull(tagihanBulan.status), ne(tagihanBulan.status, 'lunas'))
        )
      ),

    // 3. Budget summary dengan spending (menggunakan date range di subquery)
    db
      .select({
        id: budget.id,
        kategori: budget.kategori,
        nominal: budget.nominal,
        deskripsi: budget.deskripsi,
        terpakai: getSpendingSubquery(userId, startDate, endDate),
      })
      .from(budget)
      .where(
        and(
          eq(budget.userId, userId),
          eq(budget.bulan, bulanNum),
          eq(budget.tahun, tahunNum)
        )
      ),

    // 4. Saldo kumulatif s/d akhir siklus lalu
    db
      .select({
        pemasukanKumulatifLalu: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pemasukan' THEN nominal ELSE 0 END), 0)`,
        pengeluaranKumulatifLalu: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pengeluaran' THEN nominal ELSE 0 END), 0)`,
      })
      .from(transaksi)
      .where(
        and(
          eq(transaksi.userId, userId),
          isNull(transaksi.deletedAt),
          lte(transaksi.tanggal, endDateLalu)
        )
      ),

    // 5. Ringkasan Target Tabungan
    db
      .select({
        id: savingGoals.id,
        nama: savingGoals.nama,
        targetNominal: savingGoals.targetNominal,
        terkumpulNominal: savingGoals.terkumpulNominal,
        targetBulan: savingGoals.targetBulan,
        kategori: savingGoals.kategori,
        warna: savingGoals.warna,
        ikon: savingGoals.ikon,
        isCompleted: savingGoals.isCompleted,
      })
      .from(savingGoals)
      .where(eq(savingGoals.userId, userId))
      .orderBy(asc(savingGoals.isCompleted), desc(savingGoals.createdAt)),
  ]);

  const pemasukan = Number(summary?.pemasukan) || 0;
  const pengeluaran = Number(summary?.pengeluaran) || 0;

  const pemasukanKumulatif = Number(summaryKumulatif?.pemasukanKumulatif) || 0;
  const pengeluaranKumulatif = Number(summaryKumulatif?.pengeluaranKumulatif) || 0;
  const saldo = pemasukanKumulatif - pengeluaranKumulatif;

  const pemasukanKumulatifLalu = Number(summaryKumulatifLalu?.pemasukanKumulatifLalu) || 0;
  const pengeluaranKumulatifLalu = Number(summaryKumulatifLalu?.pengeluaranKumulatifLalu) || 0;
  const saldoLalu = pemasukanKumulatifLalu - pengeluaranKumulatifLalu;

  let persenSaldo = 0;
  if (saldoLalu > 0) {
    persenSaldo = ((saldo - saldoLalu) / saldoLalu) * 100;
  } else if (saldoLalu < 0) {
    persenSaldo = ((saldo - saldoLalu) / Math.abs(saldoLalu)) * 100;
  } else if (saldo > 0) {
    persenSaldo = 100;
  } else if (saldo < 0) {
    persenSaldo = -100;
  }

  const tagihanTerdekat = rawTagihanTerdekat
    .filter((t) => t.isBerulang !== false || t.tagihanBulanId !== null)
    .map((t) => {
      const dueDay = clampDay(tahunNum, bulanNum, t.tanggalJatuhTempo);
      const diffDays = diffCalendarDays({ year: tahunNum, month: bulanNum, day: dueDay }, wibNow);
      return {
        id: t.id,
        nama: t.nama,
        nominal: Number(t.nominal),
        tanggalJatuhTempo: t.tanggalJatuhTempo,
        kategori: t.kategori,
        status: t.status || 'belum_lunas',
        tagihanBulanId: t.tagihanBulanId,
        _diffDays: diffDays,
      };
    })
    .sort((a, b) => a._diffDays - b._diffDays)
    .slice(0, 5)
    .map(({ _diffDays, ...rest }) => rest);

  const budgetSummary = rawBudgetSummary.map((b) => ({
    ...b,
    nominal: Number(b.nominal),
    terpakai: Number(b.terpakai) || 0,
  }));

  const normalizedGoals = rawSavingGoals.map((g) => ({
    ...g,
    targetNominal: Number(g.targetNominal),
    terkumpulNominal: Number(g.terkumpulNominal),
    isCompleted: Boolean(g.isCompleted),
  }));

  const savingGoalsSummary = {
    totalTerkumpul: normalizedGoals.reduce((sum, g) => sum + g.terkumpulNominal, 0),
    totalTarget: normalizedGoals.reduce((sum, g) => sum + g.targetNominal, 0),
    activeCount: normalizedGoals.filter((g) => !g.isCompleted).length,
    completedCount: normalizedGoals.filter((g) => g.isCompleted).length,
    topGoals: normalizedGoals.slice(0, 12),
  };

  return {
    bulan: bulanNum,
    tahun: tahunNum,
    startDate,
    endDate,
    saldo,
    pemasukan,
    pengeluaran,
    persenSaldo: Math.round(persenSaldo * 10) / 10,
    sisaSiklusLalu: saldoLalu,
    tagihanTerdekat,
    budgetSummary,
    savingGoalsSummary,
  };
};

export const getTrendSummary = async (userId: string, filterStartDate?: string, filterEndDate?: string) => {
  let baseStartParts;
  let baseEndParts;

  if (filterStartDate && filterEndDate) {
    baseStartParts = parseDateParts(filterStartDate);
    baseEndParts = parseDateParts(filterEndDate);
  } else {
    const [u] = await db.select({ siklusTgl: users.siklusTgl }).from(users).where(eq(users.id, userId)).limit(1);
    const cycle = getSiklusRange(u?.siklusTgl || 26, getWIBParts());
    baseStartParts = parseDateParts(cycle.start);
    baseEndParts = parseDateParts(cycle.end);
  }

  // Generate 6 periods relative to base dates using clamped month subtraction
  const periods = [];
  for (let i = 0; i < 6; i++) {
    const s = subtractMonthsClamped(baseStartParts.year, baseStartParts.month, baseStartParts.day, i);
    const e = subtractMonthsClamped(baseEndParts.year, baseEndParts.month, baseEndParts.day, i);
    periods.unshift({
      start: formatDateParts(s.year, s.month, s.day),
      end: formatDateParts(e.year, e.month, e.day),
      labelMonth: e.month,
      labelYear: e.year,
    });
  }

  const promises = periods.map(async (p) => {
    const [result] = await db
      .select({
        pemasukan: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pemasukan' THEN nominal ELSE 0 END), 0)`,
        pengeluaran: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pengeluaran' THEN nominal ELSE 0 END), 0)`,
      })
      .from(transaksi)
      .where(
        and(
          eq(transaksi.userId, userId),
          isNull(transaksi.deletedAt),
          gte(transaksi.tanggal, p.start),
          lte(transaksi.tanggal, p.end)
        )
      );

    return {
      bulan: p.labelMonth,
      tahun: p.labelYear,
      pemasukan: Number(result?.pemasukan || 0),
      pengeluaran: Number(result?.pengeluaran || 0),
    };
  });

  return Promise.all(promises);
};

export const getAllExportData = async (userId: string) => {
  const [transaksiData, tagihanData, budgetData, savingGoalsData] = await Promise.all([
    db
      .select({
        id: transaksi.id,
        jenis: transaksi.jenis,
        nominal: transaksi.nominal,
        kategori: transaksi.kategori,
        deskripsi: transaksi.deskripsi,
        tanggal: transaksi.tanggal,
      })
      .from(transaksi)
      .where(and(eq(transaksi.userId, userId), isNull(transaksi.deletedAt)))
      .orderBy(sql`${transaksi.tanggal} DESC`),

    db
      .select({
        id: tagihan.id,
        nama: tagihan.nama,
        nominal: tagihan.nominal,
        tanggalJatuhTempo: tagihan.tanggalJatuhTempo,
        kategori: tagihan.kategori,
        isBerulang: tagihan.isBerulang,
        catatan: tagihan.catatan,
      })
      .from(tagihan)
      .where(and(eq(tagihan.userId, userId), isNull(tagihan.deletedAt)))
      .orderBy(tagihan.tanggalJatuhTempo),

    db
      .select({
        id: budget.id,
        bulan: budget.bulan,
        tahun: budget.tahun,
        kategori: budget.kategori,
        nominal: budget.nominal,
      })
      .from(budget)
      .where(eq(budget.userId, userId))
      .orderBy(sql`${budget.tahun} DESC, ${budget.bulan} DESC`),

    db
      .select({
        id: savingGoals.id,
        nama: savingGoals.nama,
        kategori: savingGoals.kategori,
        targetNominal: savingGoals.targetNominal,
        terkumpulNominal: savingGoals.terkumpulNominal,
        targetBulan: savingGoals.targetBulan,
        isCompleted: savingGoals.isCompleted,
        catatan: savingGoals.catatan,
      })
      .from(savingGoals)
      .where(eq(savingGoals.userId, userId))
      .orderBy(desc(savingGoals.createdAt)),
  ]);

  return {
    transaksi: transaksiData,
    tagihan: tagihanData,
    budget: budgetData,
    savingGoals: savingGoalsData,
  };
};
