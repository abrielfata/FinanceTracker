import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { runMonthlyReportsCron } from '../services/report.service';

const router = Router();

const isValidCronSecret = (provided: string | undefined, expected: string | undefined): boolean => {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

router.post('/monthly-report', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const expectedSecret = process.env.CRON_SECRET;
  if (!expectedSecret) {
    res.status(503).json({ message: 'CRON_SECRET belum dikonfigurasi di server' });
    return;
  }

  const providedSecret = req.header('x-cron-secret');
  if (!isValidCronSecret(providedSecret, expectedSecret)) {
    res.status(401).json({ message: 'Unauthorized cron request' });
    return;
  }

  try {
    const result = await runMonthlyReportsCron();
    res.json({ message: 'Cron rapor bulanan selesai dijalankan', ...result });
  } catch (error) {
    next(error);
  }
});

export default router;
