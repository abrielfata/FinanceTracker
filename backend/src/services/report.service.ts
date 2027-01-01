import { db } from '../db';
import { transaksi, budget, tagihan, tagihanBulan, users } from '../db/schema';
import { and, desc, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import {
  clampDay,
  formatDateParts,
  getSiklusRange,
  getWIBParts,
  parseDateParts,
  subtractMonthsClamped,
} from '../utils/date';
import { getSpendingSubquery } from './budget.service';
import { ensureTagihanBulanForMonth } from './tagihan.service';
import { sendEmailViaBrevo } from './email.service';
import { generateMonthlyReportPdf } from './pdf.service';

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatRupiah = (amount: number): string => {
  const num = Number(amount) || 0;
  const prefix = num < 0 ? '-Rp ' : 'Rp ';
  return prefix + Math.abs(Math.round(num)).toLocaleString('id-ID');
};

const formatDateShort = (dateStr: string): string => {
  const { year, month, day } = parseDateParts(dateStr);
  return `${day} ${BULAN_PENDEK[month - 1]} ${year}`;
};

const formatRangeLabel = (startDate: string, endDate: string): string => {
  const s = parseDateParts(startDate);
  const e = parseDateParts(endDate);
  if (s.year === e.year) {
    return `${s.day} ${BULAN_PENDEK[s.month - 1]} – ${e.day} ${BULAN_PENDEK[e.month - 1]} ${e.year}`;
  }
  return `${formatDateShort(startDate)} – ${formatDateShort(endDate)}`;
};

export interface CycleReportData {
  periodKey: string; // 'YYYY-MM'
  rangeLabel: string;
  startDate: string;
  endDate: string;
  saldoAwal: number;
  pemasukan: number;
  pengeluaran: number;
  sisaAkhir: number;
  savingRate: number;
  topCategories: Array<{ kategori: string; total: number; persen: number }>;
  budgetTotal: number;
  budgetAman: number;
  budgetOver: number;
  tagihanTotal: number;
  tagihanLunas: number;
}

/**
 * Computes the most recently completed financial cycle relative to today (WIB).
 */
export const getLastCompletedCycle = (siklusTgl: number, ref = getWIBParts()) => {
  const prevMonthRef = subtractMonthsClamped(ref.year, ref.month, ref.day, 1);
  const range = getSiklusRange(siklusTgl, prevMonthRef);
  const periodKey = `${range.tahun}-${String(range.bulan).padStart(2, '0')}`;
  return { ...range, periodKey };
};

export const buildCycleReportData = async (
  userId: string,
  siklusTgl: number,
  ref = getWIBParts()
): Promise<CycleReportData> => {
  const cycle = getLastCompletedCycle(siklusTgl, ref);
  const { start: startDate, end: endDate, bulan, tahun, periodKey } = cycle;

  const endParts = parseDateParts(endDate);
  const prevEndParts = subtractMonthsClamped(endParts.year, endParts.month, endParts.day, 1);
  const endDateLalu = formatDateParts(prevEndParts.year, prevEndParts.month, prevEndParts.day);

  await ensureTagihanBulanForMonth(userId, bulan, tahun);

  const [
    [summary],
    [kumulatifLalu],
    [kumulatifSekarang],
    rawTopCategories,
    rawBudgets,
    rawTagihan,
  ] = await Promise.all([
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
    db
      .select({
        pemasukan: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pemasukan' THEN nominal ELSE 0 END), 0)`,
        pengeluaran: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pengeluaran' THEN nominal ELSE 0 END), 0)`,
      })
      .from(transaksi)
      .where(and(eq(transaksi.userId, userId), isNull(transaksi.deletedAt), lte(transaksi.tanggal, endDateLalu))),
    db
      .select({
        pemasukan: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pemasukan' THEN nominal ELSE 0 END), 0)`,
        pengeluaran: sql<number>`COALESCE(SUM(CASE WHEN jenis = 'pengeluaran' THEN nominal ELSE 0 END), 0)`,
      })
      .from(transaksi)
      .where(and(eq(transaksi.userId, userId), isNull(transaksi.deletedAt), lte(transaksi.tanggal, endDate))),
    db
      .select({
        kategori: transaksi.kategori,
        total: sql<number>`COALESCE(SUM(${transaksi.nominal}), 0)`,
      })
      .from(transaksi)
      .where(
        and(
          eq(transaksi.userId, userId),
          isNull(transaksi.deletedAt),
          eq(transaksi.jenis, 'pengeluaran'),
          gte(transaksi.tanggal, startDate),
          lte(transaksi.tanggal, endDate)
        )
      )
      .groupBy(transaksi.kategori)
      .orderBy(desc(sql`SUM(${transaksi.nominal})`))
      .limit(3),
    db
      .select({
        nominal: budget.nominal,
        terpakai: getSpendingSubquery(userId, startDate, endDate),
      })
      .from(budget)
      .where(and(eq(budget.userId, userId), eq(budget.bulan, bulan), eq(budget.tahun, tahun))),
    db
      .select({
        id: tagihan.id,
        status: tagihanBulan.status,
      })
      .from(tagihan)
      .leftJoin(
        tagihanBulan,
        and(
          eq(tagihanBulan.tagihanId, tagihan.id),
          eq(tagihanBulan.bulan, bulan),
          eq(tagihanBulan.tahun, tahun)
        )
      )
      .where(and(eq(tagihan.userId, userId), isNull(tagihan.deletedAt))),
  ]);

  const pemasukan = Number(summary?.pemasukan || 0);
  const pengeluaran = Number(summary?.pengeluaran || 0);
  const saldoAwal = Number(kumulatifLalu?.pemasukan || 0) - Number(kumulatifLalu?.pengeluaran || 0);
  const sisaAkhir = Number(kumulatifSekarang?.pemasukan || 0) - Number(kumulatifSekarang?.pengeluaran || 0);
  const savingRate = pemasukan > 0 ? Math.round(((pemasukan - pengeluaran) / pemasukan) * 100) : 0;

  const topCategories = rawTopCategories.map((c) => {
    const total = Number(c.total || 0);
    return {
      kategori: c.kategori,
      total,
      persen: pengeluaran > 0 ? Math.round((total / pengeluaran) * 100) : 0,
    };
  });

  const budgetTotal = rawBudgets.length;
  const budgetOver = rawBudgets.filter((b) => Number(b.terpakai || 0) > Number(b.nominal || 0)).length;
  const budgetAman = budgetTotal - budgetOver;

  const tagihanTotal = rawTagihan.length;
  const tagihanLunas = rawTagihan.filter((t) => t.status === 'lunas').length;

  return {
    periodKey,
    rangeLabel: formatRangeLabel(startDate, endDate),
    startDate,
    endDate,
    saldoAwal,
    pemasukan,
    pengeluaran,
    sisaAkhir,
    savingRate,
    topCategories,
    budgetTotal,
    budgetAman,
    budgetOver,
    tagihanTotal,
    tagihanLunas,
  };
};

export const renderMonthlyReportEmail = (nama: string, report: CycleReportData): string => {
  const safeName = escapeHtml(nama.split(' ')[0] || nama);
  const appUrl = (process.env.FRONTEND_URL || 'https://fitrack-app-henna.vercel.app')
    .split(',')[0]
    .trim()
    .replace(/\/$/, '');

  const barColors = ['#003527', '#2D6A56', '#6B9A8A'];
  const savingBadgeBg = report.savingRate >= 0 ? '#D1FAE5' : '#FEE2E2';
  const savingBadgeText = report.savingRate >= 0 ? '#065F46' : '#991B1B';
  const savingBadgeLabel = report.savingRate >= 0 ? `Hemat ${report.savingRate}%` : `Defisit ${Math.abs(report.savingRate)}%`;

  const topCategoriesHtml =
    report.topCategories.length === 0
      ? `<p style="margin:0 0 8px;font-size:13px;color:#59625D;">Belum ada pengeluaran tercatat pada siklus ini.</p>`
      : report.topCategories
          .map(
            (cat, idx) => `
        <div style="margin-bottom:12px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:6px;">
            <tr>
              <td style="font-size:13px;font-weight:600;color:#151C27;">${idx + 1}. ${escapeHtml(cat.kategori)}</td>
              <td align="right" style="font-size:13px;font-weight:700;color:#404944;font-variant-numeric:tabular-nums;white-space:nowrap;">${formatRupiah(cat.total)} &middot; ${cat.persen}%</td>
            </tr>
          </table>
          <div style="height:8px;background:#ECEEE9;border-radius:999px;overflow:hidden;">
            <div style="height:8px;width:${Math.min(100, Math.max(2, cat.persen))}%;background:${barColors[idx] || '#6B9A8A'};border-radius:999px;"></div>
          </div>
        </div>`
          )
          .join('');

  const budgetSub =
    report.budgetTotal === 0
      ? 'Belum ada budget diatur'
      : report.budgetOver > 0
      ? `${report.budgetOver} kategori melebihi limit`
      : 'Semua budget terkendali';

  const tagihanSub =
    report.tagihanTotal === 0
      ? 'Tidak ada tagihan rutin'
      : report.tagihanLunas === report.tagihanTotal
      ? 'Tidak ada yang tertunda'
      : `${report.tagihanTotal - report.tagihanLunas} tagihan belum lunas`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Rapor Siklus FiTrack</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#F7F6F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#151C27;">
  <div style="max-width:560px;margin:0 auto;">
    <div style="background:#FFFFFF;border:1px solid #E5E7EB;border-radius:24px;overflow:hidden;">
      <!-- Header -->
      <div style="background-color:#003527;background-image:linear-gradient(135deg,#003527 0%,#064E3B 100%);color:#FFFFFF;padding:28px 24px 24px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:18px;">
          <tr>
            <td style="font-family:Georgia,serif;font-size:20px;font-weight:700;color:#FFFFFF;">FiTrack</td>
            <td align="right">
              <span style="display:inline-block;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.22);color:#E7F6F0;font-size:11px;font-weight:600;padding:5px 11px;border-radius:999px;white-space:nowrap;">${escapeHtml(report.rangeLabel)}</span>
            </td>
          </tr>
        </table>
        <h1 style="font-family:Georgia,serif;font-size:24px;font-weight:700;margin:0 0 6px;line-height:1.25;color:#FFFFFF;">Halo, ${safeName}</h1>
        <p style="font-size:13px;color:rgba(255,255,255,0.84);margin:0;">Siklus keuangan bulan ini sudah selesai. Ini ringkasan rapor lengkapmu.</p>
      </div>

      <!-- Content -->
      <div style="padding:24px;">
        <!-- Hero Balance -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F4F7F5;border:1px solid #D9E5DF;border-radius:18px;margin-bottom:16px;">
          <tr>
            <td style="padding:18px 20px;vertical-align:middle;">
              <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#404944;margin:0 0 4px;">Sisa Akhir Siklus (Diteruskan)</p>
              <p style="font-family:Georgia,serif;font-size:26px;font-weight:700;color:#003527;margin:0;font-variant-numeric:tabular-nums;">${formatRupiah(report.sisaAkhir)}</p>
            </td>
            <td align="right" style="padding:18px 20px;vertical-align:middle;white-space:nowrap;">
              <span style="display:inline-block;background:${savingBadgeBg};color:${savingBadgeText};font-size:12px;font-weight:700;padding:6px 12px;border-radius:999px;font-variant-numeric:tabular-nums;">${savingBadgeLabel}</span>
            </td>
          </tr>
        </table>

        <!-- 3 Stats -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:6px 0;margin:0 -6px 20px;">
          <tr>
            <td width="33.33%" style="background:#FAFAFA;border:1px solid #E5E7EB;border-radius:14px;padding:12px;vertical-align:top;">
              <p style="font-size:11px;color:#59625D;margin:0 0 4px;">Saldo Awal</p>
              <p style="font-size:14px;font-weight:700;color:#B45309;margin:0;font-variant-numeric:tabular-nums;">${formatRupiah(report.saldoAwal)}</p>
            </td>
            <td width="33.33%" style="background:#FAFAFA;border:1px solid #E5E7EB;border-radius:14px;padding:12px;vertical-align:top;">
              <p style="font-size:11px;color:#59625D;margin:0 0 4px;">Pemasukan</p>
              <p style="font-size:14px;font-weight:700;color:#059669;margin:0;font-variant-numeric:tabular-nums;">${formatRupiah(report.pemasukan)}</p>
            </td>
            <td width="33.33%" style="background:#FAFAFA;border:1px solid #E5E7EB;border-radius:14px;padding:12px;vertical-align:top;">
              <p style="font-size:11px;color:#59625D;margin:0 0 4px;">Pengeluaran</p>
              <p style="font-size:14px;font-weight:700;color:#E11D48;margin:0;font-variant-numeric:tabular-nums;">${formatRupiah(report.pengeluaran)}</p>
            </td>
          </tr>
        </table>

        <!-- Top 3 -->
        <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#003527;margin:20px 0 12px;padding-top:16px;border-top:1px solid #E5E7EB;">Top 3 Kategori Pengeluaran</p>
        ${topCategoriesHtml}

        <!-- Budget & Tagihan -->
        <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#003527;margin:20px 0 12px;padding-top:16px;border-top:1px solid #E5E7EB;">Evaluasi Budget &amp; Tagihan</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:6px 0;margin:0 -6px;">
          <tr>
            <td width="50%" style="border:1px solid #E5E7EB;border-radius:14px;padding:14px;vertical-align:top;background:#FFFFFF;">
              <p style="font-size:11px;font-weight:600;color:#59625D;margin:0 0 6px;">Budget Bulanan</p>
              <p style="font-size:16px;font-weight:700;color:#151C27;margin:0 0 2px;font-variant-numeric:tabular-nums;">${report.budgetTotal === 0 ? '-' : `${report.budgetAman} / ${report.budgetTotal} Aman`}</p>
              <p style="font-size:12px;color:#59625D;margin:0;">${budgetSub}</p>
            </td>
            <td width="50%" style="border:1px solid #E5E7EB;border-radius:14px;padding:14px;vertical-align:top;background:#FFFFFF;">
              <p style="font-size:11px;font-weight:600;color:#59625D;margin:0 0 6px;">Tagihan Rutin</p>
              <p style="font-size:16px;font-weight:700;color:#151C27;margin:0 0 2px;font-variant-numeric:tabular-nums;">${report.tagihanTotal === 0 ? '-' : `${report.tagihanLunas} / ${report.tagihanTotal} Lunas`}</p>
              <p style="font-size:12px;color:#59625D;margin:0;">${tagihanSub}</p>
            </td>
          </tr>
        </table>

        <!-- CTA -->
        <div style="text-align:center;margin-top:26px;">
          <a href="${appUrl}" style="display:inline-block;background:#1F2937;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:13px 28px;border-radius:14px;">Buka Dashboard FiTrack</a>
        </div>
      </div>
    </div>

    <div style="text-align:center;padding:16px 20px 4px;font-size:11px;color:#6B7280;line-height:1.6;">
      Email ini dikirim otomatis oleh <strong>FiTrack</strong> setiap pergantian siklus keuanganmu.<br />
      Ingin berhenti menerima rapor bulanan? Matikan di menu <a href="${appUrl}/pengaturan" style="color:#003527;text-decoration:underline;">Pengaturan Akun</a>.
    </div>
  </div>
</body>
</html>`;
};

export const renderMonthlyReportCoverEmail = (nama: string, report: CycleReportData): string => {
  const safeName = escapeHtml(nama.split(' ')[0] || nama);
  const appUrl = (process.env.FRONTEND_URL || 'https://fitrack-app-henna.vercel.app')
    .split(',')[0]
    .trim()
    .replace(/\/$/, '');

  return `<!DOCTYPE html>
<html lang="id">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:24px 12px;background-color:#F7F6F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#151C27;">
  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:20px;overflow:hidden;">
    <div style="background:#003527;color:#FFFFFF;padding:22px 24px;">
      <p style="margin:0 0 4px;font-family:Georgia,serif;font-size:18px;font-weight:700;">FiTrack</p>
      <p style="margin:0;font-size:13px;color:#CFE6DC;">Rapor Siklus Keuangan · ${escapeHtml(report.rangeLabel)}</p>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 10px;font-size:15px;font-weight:700;">Halo, ${safeName}</p>
      <p style="margin:0 0 18px;font-size:13px;line-height:1.6;color:#404944;">
        Siklus keuangan periode <strong>${escapeHtml(report.rangeLabel)}</strong> sudah selesai. Rapor lengkapmu sudah kami lampirkan dalam file <strong>PDF</strong> di email ini agar mudah disimpan dan dibaca.
      </p>
      <a href="${appUrl}" style="display:inline-block;background:#1F2937;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;padding:11px 22px;border-radius:12px;">Buka Dashboard FiTrack</a>
    </div>
    <div style="padding:14px 24px;border-top:1px solid #E5E7EB;font-size:11px;color:#6B7280;">
      Ingin berhenti menerima rapor bulanan? Matikan di menu <a href="${appUrl}/pengaturan" style="color:#003527;">Pengaturan Akun</a>.
    </div>
  </div>
</body>
</html>`;
};

export const sendUserCycleReport = async (
  user: { id: string; nama: string; email: string; siklusTgl: number },
  options: { markSent?: boolean; ref?: ReturnType<typeof getWIBParts> } = {}
): Promise<CycleReportData> => {
  const report = await buildCycleReportData(user.id, user.siklusTgl, options.ref);
  const pdfBuffer = await generateMonthlyReportPdf(user.nama, report);
  const htmlContent = renderMonthlyReportCoverEmail(user.nama, report);
  const subject = `Rapor Siklus Keuanganmu (PDF) · ${report.rangeLabel}`;

  await sendEmailViaBrevo({
    to: user.email,
    toName: user.nama,
    subject,
    htmlContent,
    attachments: [
      {
        name: `Rapor-FiTrack-${report.periodKey}.pdf`,
        content: pdfBuffer.toString('base64'),
      },
    ],
  });

  if (options.markSent) {
    await db
      .update(users)
      .set({ lastReportPeriod: report.periodKey })
      .where(eq(users.id, user.id));
  }

  return report;
};

export const runMonthlyReportsCron = async () => {
  const today = getWIBParts();
  const enabledUsers = await db
    .select({
      id: users.id,
      nama: users.nama,
      email: users.email,
      siklusTgl: users.siklusTgl,
      lastReportPeriod: users.lastReportPeriod,
    })
    .from(users)
    .where(eq(users.reportEmailEnabled, true));

  let checked = 0;
  let sent = 0;
  let skipped = 0;
  const errors: Array<{ userId: string; error: string }> = [];

  for (const user of enabledUsers) {
    checked++;
    const effectiveStartDay = clampDay(today.year, today.month, user.siklusTgl);
    if (today.day !== effectiveStartDay) {
      skipped++;
      continue;
    }

    const cycle = getLastCompletedCycle(user.siklusTgl, today);
    if (user.lastReportPeriod === cycle.periodKey) {
      skipped++;
      continue;
    }

    try {
      await sendUserCycleReport(user, { markSent: true, ref: today });
      sent++;
    } catch (err: any) {
      errors.push({ userId: user.id, error: err?.message || 'Gagal mengirim email' });
    }
  }

  return {
    dateWIB: today.dateStr,
    checked,
    sent,
    skipped,
    failed: errors.length,
    errors,
  };
};
