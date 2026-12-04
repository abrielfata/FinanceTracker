import { z } from 'zod';

export const MAX_NOMINAL = 9_000_000_000_000_000;

export const isValidCalendarDate = (val: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

export const uuidSchema = z.string().uuid('ID tidak valid');

export const dateStringSchema = z
  .string()
  .refine(isValidCalendarDate, 'Format atau tanggal kalender tidak valid (YYYY-MM-DD)');

export const positiveNominalSchema = z
  .number({ message: 'Nominal wajib berupa angka' })
  .positive('Nominal harus lebih dari 0')
  .max(MAX_NOMINAL, 'Nominal melebihi batas maksimum');

export const nonNegativeNominalSchema = z
  .number({ message: 'Nominal wajib berupa angka' })
  .nonnegative('Nominal tidak boleh negatif')
  .max(MAX_NOMINAL, 'Nominal melebihi batas maksimum');
