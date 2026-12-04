import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import * as TagihanService from '../services/tagihan.service';
import { positiveNominalSchema, uuidSchema } from '../utils/validation';

const router = Router();
router.use(authMiddleware);

const tagihanSchema = z.object({
  nama: z.string().trim().min(1, 'Nama tagihan wajib diisi').max(120, 'Nama maksimal 120 karakter'),
  nominal: positiveNominalSchema,
  tanggalJatuhTempo: z.number().int().min(1, 'Minimal tanggal 1').max(31, 'Maksimal tanggal 31'),
  kategori: z.string().trim().min(1).default('Lainnya'),
  catatan: z.string().max(500).optional(),
  isBerulang: z.boolean().default(true),
  bulan: z.number().int().min(1).max(12).optional(),
  tahun: z.number().int().min(2020).max(2100).optional(),
});

const listQuerySchema = z.object({
  bulan: z.coerce.number().int().min(1).max(12).optional(),
  tahun: z.coerce.number().int().min(2020).max(2100).optional(),
});

router.get('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const data = await TagihanService.getTagihanList(
      req.user!.id,
      parsed.data.bulan,
      parsed.data.tahun
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const parsed = tagihanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const { bulan, tahun, ...tagihanPayload } = parsed.data;
    const data = await TagihanService.createTagihan(
      req.user!.id,
      {
        ...tagihanPayload,
        nominal: Math.round(tagihanPayload.nominal),
      },
      bulan && tahun ? { bulan, tahun } : undefined
    );
    res.status(201).json({ message: 'Tagihan berhasil ditambahkan', data });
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

  const parsed = tagihanSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const payload = {
      ...parsed.data,
      ...(parsed.data.nominal !== undefined && { nominal: Math.round(parsed.data.nominal) }),
    };
    const data = await TagihanService.updateTagihan(req.user!.id, idParsed.data, payload);
    res.json({ message: 'Tagihan berhasil diubah', data });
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
    await TagihanService.deleteTagihan(req.user!.id, idParsed.data);
    res.json({ message: 'Tagihan berhasil dihapus' });
  } catch (err) {
    next(err);
  }
});

router.patch('/bulan/:id/bayar', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ message: idParsed.error.errors[0].message });
    return;
  }

  try {
    const data = await TagihanService.payTagihan(req.user!.id, idParsed.data);
    res.json({ message: 'Tagihan berhasil ditandai lunas', data });
  } catch (err) {
    next(err);
  }
});

router.patch('/bulan/:id/batal', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ message: idParsed.error.errors[0].message });
    return;
  }

  try {
    const data = await TagihanService.cancelPayTagihan(req.user!.id, idParsed.data);
    res.json({ message: 'Status tagihan berhasil dibatalkan', data });
  } catch (err) {
    next(err);
  }
});

export default router;
