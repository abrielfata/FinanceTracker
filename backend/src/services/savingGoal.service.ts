import { db } from '../db';
import { savingGoals, transaksi, type NewSavingGoal } from '../db/schema';
import { eq, and, desc, sql, gte } from 'drizzle-orm';
import { NotFoundError, ValidationError } from '../utils/errors';
import { getTodayWIBString } from '../utils/date';

export class SavingGoalService {
  static async getAll(userId: string) {
    return db
      .select()
      .from(savingGoals)
      .where(eq(savingGoals.userId, userId))
      .orderBy(desc(savingGoals.createdAt));
  }

  static async getById(userId: string, id: string) {
    const [goal] = await db
      .select()
      .from(savingGoals)
      .where(and(eq(savingGoals.id, id), eq(savingGoals.userId, userId)))
      .limit(1);

    if (!goal) throw new NotFoundError('Target tabungan tidak ditemukan');
    return goal;
  }

  static async create(userId: string, data: Omit<NewSavingGoal, 'id' | 'userId' | 'createdAt'>) {
    if (!data.nama?.trim()) throw new ValidationError('Nama target tabungan wajib diisi');
    const target = Math.round(Number(data.targetNominal));
    const terkumpul = Math.round(Number(data.terkumpulNominal) || 0);
    if (!Number.isFinite(target) || target <= 0) {
      throw new ValidationError('Target nominal harus lebih besar dari 0');
    }
    if (!Number.isFinite(terkumpul) || terkumpul < 0) {
      throw new ValidationError('Saldo awal tidak boleh negatif');
    }

    const [created] = await db
      .insert(savingGoals)
      .values({
        nama: data.nama.trim(),
        targetNominal: target,
        terkumpulNominal: terkumpul,
        targetBulan: data.targetBulan ?? null,
        kategori: data.kategori || 'Tabungan',
        warna: data.warna || '#2B6CB0',
        ikon: data.ikon || 'savings',
        catatan: data.catatan ?? null,
        userId,
        isCompleted: terkumpul >= target,
      })
      .returning();

    return created;
  }

  static async update(
    userId: string,
    id: string,
    data: Partial<Omit<NewSavingGoal, 'id' | 'userId' | 'createdAt'>>
  ) {
    const existing = await this.getById(userId, id);

    const targetNominal =
      data.targetNominal !== undefined ? Math.round(Number(data.targetNominal)) : existing.targetNominal;
    const terkumpulNominal =
      data.terkumpulNominal !== undefined ? Math.round(Number(data.terkumpulNominal)) : existing.terkumpulNominal;

    if (!Number.isFinite(targetNominal) || targetNominal <= 0) {
      throw new ValidationError('Target nominal harus lebih besar dari 0');
    }
    if (!Number.isFinite(terkumpulNominal) || terkumpulNominal < 0) {
      throw new ValidationError('Nominal terkumpul tidak boleh negatif');
    }

    const [updated] = await db
      .update(savingGoals)
      .set({
        ...(data.nama !== undefined && { nama: data.nama.trim() }),
        ...(data.targetBulan !== undefined && { targetBulan: data.targetBulan }),
        ...(data.kategori !== undefined && { kategori: data.kategori }),
        ...(data.warna !== undefined && { warna: data.warna }),
        ...(data.ikon !== undefined && { ikon: data.ikon }),
        ...(data.catatan !== undefined && { catatan: data.catatan }),
        targetNominal,
        terkumpulNominal,
        isCompleted: terkumpulNominal >= targetNominal,
      })
      .where(and(eq(savingGoals.id, id), eq(savingGoals.userId, userId)))
      .returning();

    return updated;
  }

  static async addDeposit(
    userId: string,
    id: string,
    amount: number,
    options?: { catatTransaksi?: boolean; isBudgeted?: boolean }
  ) {
    const safeAmount = Math.round(Number(amount));
    if (!Number.isFinite(safeAmount) || safeAmount <= 0) {
      throw new ValidationError('Nominal setoran harus lebih dari 0');
    }

    const [updated] = await db
      .update(savingGoals)
      .set({
        terkumpulNominal: sql`${savingGoals.terkumpulNominal} + CAST(${safeAmount} AS BIGINT)`,
        isCompleted: sql`(${savingGoals.terkumpulNominal} + CAST(${safeAmount} AS BIGINT)) >= ${savingGoals.targetNominal}`,
      })
      .where(and(eq(savingGoals.id, id), eq(savingGoals.userId, userId)))
      .returning();

    if (!updated) throw new NotFoundError('Target tabungan tidak ditemukan');

    if (options?.catatTransaksi) {
      await db.insert(transaksi).values({
        userId,
        jenis: 'pengeluaran',
        nominal: safeAmount,
        kategori: 'Tabungan',
        deskripsi: `Setor Tabungan: ${updated.nama}`,
        tanggal: getTodayWIBString(),
        isBudgeted: options.isBudgeted ?? false,
      });
    }

    return updated;
  }

  static async withdraw(
    userId: string,
    id: string,
    amount: number,
    options?: { catatTransaksi?: boolean }
  ) {
    const safeAmount = Math.round(Number(amount));
    if (!Number.isFinite(safeAmount) || safeAmount <= 0) {
      throw new ValidationError('Nominal penarikan harus lebih dari 0');
    }

    const [updated] = await db
      .update(savingGoals)
      .set({
        terkumpulNominal: sql`${savingGoals.terkumpulNominal} - CAST(${safeAmount} AS BIGINT)`,
        isCompleted: sql`(${savingGoals.terkumpulNominal} - CAST(${safeAmount} AS BIGINT)) >= ${savingGoals.targetNominal}`,
      })
      .where(
        and(
          eq(savingGoals.id, id),
          eq(savingGoals.userId, userId),
          gte(savingGoals.terkumpulNominal, safeAmount)
        )
      )
      .returning();

    if (!updated) {
      // Distinguish between missing goal vs insufficient balance
      await this.getById(userId, id);
      throw new ValidationError('Nominal penarikan melebihi saldo tabungan yang terkumpul');
    }

    if (options?.catatTransaksi) {
      await db.insert(transaksi).values({
        userId,
        jenis: 'pemasukan',
        nominal: safeAmount,
        kategori: 'Lainnya',
        deskripsi: `Tarik Tabungan: ${updated.nama}`,
        tanggal: getTodayWIBString(),
        isBudgeted: false,
      });
    }

    return updated;
  }

  static async delete(userId: string, id: string) {
    await this.getById(userId, id);
    await db
      .delete(savingGoals)
      .where(and(eq(savingGoals.id, id), eq(savingGoals.userId, userId)));
    return { success: true };
  }
}
