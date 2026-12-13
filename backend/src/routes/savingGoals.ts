import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { SavingGoalService } from '../services/savingGoal.service';
import { nonNegativeNominalSchema, positiveNominalSchema, uuidSchema } from '../utils/validation';

const router = Router();
router.use(authMiddleware);

const targetBulanSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Format target bulan harus YYYY-MM')
  .optional()
  .or(z.literal(''));

const goalSchema = z.object({
  nama: z.string().trim().min(1, 'Nama target tabungan wajib diisi').max(120, 'Nama maksimal 120 karakter'),
  targetNominal: positiveNominalSchema,
  terkumpulNominal: nonNegativeNominalSchema.optional().default(0),
  targetBulan: targetBulanSchema,
  kategori: z.string().trim().min(1).optional().default('Tabungan'),
  warna: z.string().trim().optional().default('#2B6CB0'),
  ikon: z.string().trim().optional().default('savings'),
  catatan: z.string().max(500).optional(),
});

const updateGoalSchema = goalSchema.partial();

const depositSchema = z.object({
  nominal: z.coerce
    .number({ message: 'Nominal setoran harus berupa angka' })
    .positive('Nominal setoran harus lebih besar dari 0')
    .max(9_000_000_000_000_000, 'Nominal melebihi batas maksimum'),
  catatTransaksi: z.boolean().optional().default(false),
  isBudgeted: z.boolean().optional().default(false),
});

const withdrawSchema = z.object({
  nominal: z.coerce
    .number({ message: 'Nominal penarikan harus berupa angka' })
    .positive('Nominal penarikan harus lebih besar dari 0')
    .max(9_000_000_000_000_000, 'Nominal melebihi batas maksimum'),
  catatTransaksi: z.boolean().optional().default(false),
});

// GET /api/saving-goals
router.get('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const goals = await SavingGoalService.getAll(req.user!.id);
    res.json({ data: goals });
  } catch (err) {
    next(err);
  }
});

// GET /api/saving-goals/:id
router.get('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ message: idParsed.error.errors[0].message });
    return;
  }

  try {
    const goal = await SavingGoalService.getById(req.user!.id, idParsed.data);
    res.json({ data: goal });
  } catch (err) {
    next(err);
  }
});

// POST /api/saving-goals
router.post('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const parsed = goalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const cleanData = {
      ...parsed.data,
      targetBulan: parsed.data.targetBulan || undefined,
    };
    const goal = await SavingGoalService.create(req.user!.id, cleanData);
    res.status(201).json({ message: 'Target tabungan berhasil dibuat', data: goal });
  } catch (err) {
    next(err);
  }
});

// PUT /api/saving-goals/:id
router.put('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ message: idParsed.error.errors[0].message });
    return;
  }

  const parsed = updateGoalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const cleanData = {
      ...parsed.data,
      ...(parsed.data.targetBulan !== undefined && { targetBulan: parsed.data.targetBulan || null }),
    };
    const goal = await SavingGoalService.update(req.user!.id, idParsed.data, cleanData);
    res.json({ message: 'Target tabungan berhasil diperbarui', data: goal });
  } catch (err) {
    next(err);
  }
});

// POST /api/saving-goals/:id/deposit
router.post('/:id/deposit', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ message: idParsed.error.errors[0].message });
    return;
  }

  const parsed = depositSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const goal = await SavingGoalService.addDeposit(req.user!.id, idParsed.data, parsed.data.nominal, {
      catatTransaksi: parsed.data.catatTransaksi,
      isBudgeted: parsed.data.isBudgeted,
    });
    res.json({ message: 'Setoran tabungan berhasil dicatat', data: goal });
  } catch (err) {
    next(err);
  }
});

// POST /api/saving-goals/:id/withdraw
router.post('/:id/withdraw', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ message: idParsed.error.errors[0].message });
    return;
  }

  const parsed = withdrawSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const goal = await SavingGoalService.withdraw(req.user!.id, idParsed.data, parsed.data.nominal, {
      catatTransaksi: parsed.data.catatTransaksi,
    });
    res.json({ message: 'Penarikan tabungan berhasil dicatat', data: goal });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/saving-goals/:id
router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ message: idParsed.error.errors[0].message });
    return;
  }

  try {
    await SavingGoalService.delete(req.user!.id, idParsed.data);
    res.json({ message: 'Target tabungan berhasil dihapus' });
  } catch (err) {
    next(err);
  }
});

export default router;
