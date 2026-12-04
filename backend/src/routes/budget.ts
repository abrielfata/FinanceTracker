import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import * as BudgetService from '../services/budget.service';
import { clampDay, formatDateParts, getWIBParts } from '../utils/date';
import { dateStringSchema, positiveNominalSchema, uuidSchema } from '../utils/validation';

const router = Router();
router.use(authMiddleware);

const budgetSchema = z.object({
  kategori: z.string().trim().min(1, 'Kategori wajib diisi'),
  nominal: positiveNominalSchema,
  deskripsi: z.string().max(500).optional(),
  bulan: z.number().int().min(1).max(12),
  tahun: z.number().int().min(2020).max(2100),
});

const budgetQuerySchema = z.object({
  bulan: z.coerce.number().int().min(1).max(12).optional(),
  tahun: z.coerce.number().int().min(2020).max(2100).optional(),
  startDate: dateStringSchema.optional(),
  endDate: dateStringSchema.optional(),
  skipAutoCopy: z.enum(['true', 'false', '1', '0']).optional(),
});

router.get('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const parsed = budgetQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const wibNow = getWIBParts();
    const bulanNum = parsed.data.bulan ?? wibNow.month;
    const tahunNum = parsed.data.tahun ?? wibNow.year;

    const fallbackStart = formatDateParts(tahunNum, bulanNum, 1);
    const fallbackEnd = formatDateParts(tahunNum, bulanNum, clampDay(tahunNum, bulanNum, 31));

    const finalStartDate = parsed.data.startDate || fallbackStart;
    const finalEndDate = parsed.data.endDate || fallbackEnd;
    const skipAutoCopy = parsed.data.skipAutoCopy === 'true' || parsed.data.skipAutoCopy === '1';

    const data = await BudgetService.getBudgetList(
      req.user!.id,
      bulanNum,
      tahunNum,
      finalStartDate,
      finalEndDate,
      { skipAutoCopy }
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const parsed = budgetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const data = await BudgetService.createOrUpdateBudget(req.user!.id, {
      ...parsed.data,
      nominal: Math.round(parsed.data.nominal),
    });
    res.status(201).json({ message: 'Budget berhasil disimpan', data });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ message: idParsed.error.errors[0].message });
    return;
  }

  const parsed = z
    .object({
      nominal: positiveNominalSchema.optional(),
      deskripsi: z.string().max(500).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const payload = {
      ...parsed.data,
      ...(parsed.data.nominal !== undefined && { nominal: Math.round(parsed.data.nominal) }),
    };
    const data = await BudgetService.updateBudget(req.user!.id, idParsed.data, payload);
    res.json({ message: 'Budget berhasil diubah', data });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ message: idParsed.error.errors[0].message });
    return;
  }

  try {
    await BudgetService.deleteBudget(req.user!.id, idParsed.data);
    res.json({ message: 'Budget berhasil dihapus' });
  } catch (err) {
    next(err);
  }
});

export default router;
