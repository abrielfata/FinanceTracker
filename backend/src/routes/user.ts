import { Router, Response, NextFunction } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { db } from '../db';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { NotFoundError } from '../utils/errors';
import { buildCycleReportData, sendUserCycleReport } from '../services/report.service';
import { generateMonthlyReportPdf } from '../services/pdf.service';

const router = Router();

const updateProfileSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter'),
  siklusTgl: z.number().int().min(1, 'Tanggal minimal 1').max(31, 'Tanggal maksimal 31'),
  reportEmailEnabled: z.boolean().optional(),
});

router.put('/profile', authMiddleware, async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const { nama, siklusTgl, reportEmailEnabled } = parsed.data;

    const [updatedUser] = await db
      .update(users)
      .set({
        nama,
        siklusTgl,
        ...(reportEmailEnabled !== undefined ? { reportEmailEnabled } : {}),
      })
      .where(eq(users.id, req.user!.id))
      .returning({
        id: users.id,
        nama: users.nama,
        email: users.email,
        siklusTgl: users.siklusTgl,
        reportEmailEnabled: users.reportEmailEnabled,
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

router.post('/report/send-test', authMiddleware, async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const [user] = await db
      .select({
        id: users.id,
        nama: users.nama,
        email: users.email,
        siklusTgl: users.siklusTgl,
      })
      .from(users)
      .where(eq(users.id, req.user!.id))
      .limit(1);

    if (!user) {
      throw new NotFoundError('Pengguna tidak ditemukan');
    }

    const report = await sendUserCycleReport(user, { markSent: false });
    res.json({
      message: `Rapor PDF periode ${report.rangeLabel} berhasil dikirim ke ${user.email}`,
      periodKey: report.periodKey,
      rangeLabel: report.rangeLabel,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/report/preview-pdf', authMiddleware, async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const [user] = await db
      .select({
        id: users.id,
        nama: users.nama,
        siklusTgl: users.siklusTgl,
      })
      .from(users)
      .where(eq(users.id, req.user!.id))
      .limit(1);

    if (!user) {
      throw new NotFoundError('Pengguna tidak ditemukan');
    }

    const report = await buildCycleReportData(user.id, user.siklusTgl);
    const pdfBuffer = await generateMonthlyReportPdf(user.nama, report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Rapor-FiTrack-${report.periodKey}.pdf"`);
    res.send(pdfBuffer);
  } catch (error) {
    next(error);
  }
});

export default router;
