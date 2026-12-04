import { db } from '../db';
import { tagihan, tagihanBulan, budget, users } from '../db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import { getSpendingSubquery, autoCopyPreviousBudget } from './budget.service';
import { ensureTagihanBulanForMonth } from './tagihan.service';
import { clampDay, diffCalendarDays, getSiklusRange, getWIBParts } from '../utils/date';

export interface NotificationItem {
  id: string;
  type: 'warning' | 'error';
  title: string;
  message: string;
  link: string;
}

export const getDynamicNotifications = async (userId: string): Promise<NotificationItem[]> => {
  const notifications: NotificationItem[] = [];
  const wibNow = getWIBParts();

  // Get user's salary cycle date
  const [u] = await db.select({ siklusTgl: users.siklusTgl }).from(users).where(eq(users.id, userId)).limit(1);
  const siklusTgl = u?.siklusTgl || 26;
  const cycle = getSiklusRange(siklusTgl, wibNow);

  // 1. Tagihan Alerts: check current calendar month (for overdue & imminent due dates)
  await ensureTagihanBulanForMonth(userId, wibNow.month, wibNow.year);

  const checkTagihanForMonth = async (bulan: number, tahun: number, includeOverdue: boolean) => {
    const rows = await db
      .select({
        id: tagihan.id,
        nama: tagihan.nama,
        tanggalJatuhTempo: tagihan.tanggalJatuhTempo,
        isBerulang: tagihan.isBerulang,
        status: tagihanBulan.status,
        tagihanBulanId: tagihanBulan.id,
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
      .where(and(eq(tagihan.userId, userId), isNull(tagihan.deletedAt)));

    for (const t of rows) {
      if (t.isBerulang === false && t.tagihanBulanId === null) continue;
      if (t.status === 'lunas') continue;

      const dueDay = clampDay(tahun, bulan, t.tanggalJatuhTempo);
      const diffDays = diffCalendarDays({ year: tahun, month: bulan, day: dueDay }, wibNow);

      if (includeOverdue && diffDays < 0) {
        notifications.push({
          id: `tagihan-error-${t.id}-${bulan}-${tahun}`,
          type: 'error',
          title: 'Tagihan Terlambat',
          message: `Tagihan ${t.nama} sudah lewat jatuh tempo ${Math.abs(diffDays)} hari!`,
          link: '/tagihan',
        });
      } else if (diffDays >= 0 && diffDays <= 3) {
        notifications.push({
          id: `tagihan-warning-${t.id}-${bulan}-${tahun}`,
          type: 'warning',
          title: 'Tagihan Segera Jatuh Tempo',
          message: `Tagihan ${t.nama} jatuh tempo ${diffDays === 0 ? 'hari ini' : `dalam ${diffDays} hari`}.`,
          link: '/tagihan',
        });
      }
    }
  };

  await checkTagihanForMonth(wibNow.month, wibNow.year, true);

  // Also alert for next calendar month bills due in <= 3 days at end-of-month boundary
  const nextMonth = wibNow.month === 12 ? 1 : wibNow.month + 1;
  const nextYear = wibNow.month === 12 ? wibNow.year + 1 : wibNow.year;
  if (wibNow.day >= 27) {
    await ensureTagihanBulanForMonth(userId, nextMonth, nextYear);
    await checkTagihanForMonth(nextMonth, nextYear, false);
  }

  // 2. Budget Alerts
  await autoCopyPreviousBudget(userId, cycle.bulan, cycle.tahun);

  const budgetList = await db
    .select({
      id: budget.id,
      kategori: budget.kategori,
      nominal: budget.nominal,
      terpakai: getSpendingSubquery(userId, cycle.start, cycle.end),
    })
    .from(budget)
    .where(
      and(
        eq(budget.userId, userId),
        eq(budget.bulan, cycle.bulan),
        eq(budget.tahun, cycle.tahun)
      )
    );

  for (const b of budgetList) {
    if (b.nominal > 0) {
      const terpakaiNum = Number(b.terpakai) || 0;
      const persen = (terpakaiNum / b.nominal) * 100;
      if (persen >= 100) {
        notifications.push({
          id: `budget-error-${b.id}`,
          type: 'error',
          title: 'Budget Melebihi Batas',
          message: `Pengeluaran ${b.kategori} melebihi budget (${Math.round(persen)}%).`,
          link: '/budget',
        });
      } else if (persen >= 80) {
        notifications.push({
          id: `budget-warning-${b.id}`,
          type: 'warning',
          title: 'Budget Hampir Habis',
          message: `Pengeluaran ${b.kategori} sudah mencapai ${Math.round(persen)}%.`,
          link: '/budget',
        });
      }
    }
  }

  return notifications;
};
