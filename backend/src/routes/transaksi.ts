import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import * as TransaksiService from '../services/transaksi.service';
import { dateStringSchema, positiveNominalSchema, uuidSchema } from '../utils/validation';

const router = Router();
router.use(authMiddleware);

const transaksiSchema = z.object({
  jenis: z.enum(['pemasukan', 'pengeluaran']),
  nominal: positiveNominalSchema,
  kategori: z.string().trim().min(1, 'Kategori wajib diisi'),
  deskripsi: z.string().max(500).optional(),
  tanggal: dateStringSchema,
  isBudgeted: z.boolean().default(true),
});

const listQuerySchema = z.object({
  startDate: dateStringSchema.optional(),
  endDate: dateStringSchema.optional(),
  jenis: z.enum(['pemasukan', 'pengeluaran']).optional(),
  isBudgeted: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['terbaru', 'terlama', 'terbesar', 'terkecil']).optional().default('terbaru'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10),
});

router.get('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const result = await TransaksiService.getTransaksiList(req.user!.id, parsed.data);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const parsed = transaksiSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const data = await TransaksiService.createTransaksi({
      ...parsed.data,
      nominal: Math.round(parsed.data.nominal),
      userId: req.user!.id,
    });
    res.status(201).json({ message: 'Transaksi berhasil ditambahkan', data });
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

  const parsed = transaksiSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const payload = {
      ...parsed.data,
      ...(parsed.data.nominal !== undefined && { nominal: Math.round(parsed.data.nominal) }),
    };
    const data = await TransaksiService.updateTransaksi(req.user!.id, idParsed.data, payload);
    res.json({ message: 'Transaksi berhasil diubah', data });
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
    await TransaksiService.deleteTransaksi(req.user!.id, idParsed.data);
    res.json({ message: 'Transaksi berhasil dihapus' });
  } catch (err) {
    next(err);
  }
});

export default router;
