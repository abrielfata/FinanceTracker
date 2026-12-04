import { Router, Response, NextFunction } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { db } from '../db';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { NotFoundError } from '../utils/errors';

const router = Router();

const updateProfileSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter'),
  siklusTgl: z.number().int().min(1, 'Tanggal minimal 1').max(31, 'Tanggal maksimal 31'),
});

router.put('/profile', authMiddleware, async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const { nama, siklusTgl } = parsed.data;

    const [updatedUser] = await db
      .update(users)
      .set({ nama, siklusTgl })
      .where(eq(users.id, req.user!.id))
      .returning({
        id: users.id,
        nama: users.nama,
        email: users.email,
        siklusTgl: users.siklusTgl,
      });

    if (!updatedUser) {
      throw new NotFoundError('Pengguna tidak ditemukan');
    }

    res.json({
      message: 'Profil berhasil diperbarui',
      user: updatedUser,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
