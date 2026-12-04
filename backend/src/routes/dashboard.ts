import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import * as DashboardService from '../services/dashboard.service';
import { clampDay, formatDateParts, getWIBParts, parseDateParts } from '../utils/date';
import { dateStringSchema } from '../utils/validation';

const router = Router();
router.use(authMiddleware);

const summaryQuerySchema = z.object({
  bulan: z.coerce.number().int().min(1).max(12).optional(),
  tahun: z.coerce.number().int().min(2020).max(2100).optional(),
  startDate: dateStringSchema.optional(),
  endDate: dateStringSchema.optional(),
});

const trendQuerySchema = z.object({
  startDate: dateStringSchema.optional(),
  endDate: dateStringSchema.optional(),
});

// GET /api/dashboard/summary?bulan=9&tahun=2024
router.get('/summary', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const parsed = summaryQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const { bulan, tahun, startDate, endDate } = parsed.data;
    const wibNow = getWIBParts();

    let bulanNum: number;
    let tahunNum: number;

    if (bulan && tahun) {
      bulanNum = bulan;
      tahunNum = tahun;
    } else if (endDate) {
      const endParts = parseDateParts(endDate);
      bulanNum = endParts.month;
      tahunNum = endParts.year;
    } else {
      bulanNum = wibNow.month;
      tahunNum = wibNow.year;
    }

    const fallbackStart = formatDateParts(tahunNum, bulanNum, 1);
    const fallbackEnd = formatDateParts(tahunNum, bulanNum, clampDay(tahunNum, bulanNum, 31));

    const finalStartDate = startDate || fallbackStart;
    const finalEndDate = endDate || fallbackEnd;

    const data = await DashboardService.getDashboardSummary(
      req.user!.id,
      bulanNum,
      tahunNum,
      finalStartDate,
      finalEndDate
    );
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/trend
router.get('/trend', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const parsed = trendQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.errors[0].message });
    return;
  }

  try {
    const data = await DashboardService.getTrendSummary(
      req.user!.id,
      parsed.data.startDate,
      parsed.data.endDate
    );
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/export
router.get('/export', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const data = await DashboardService.getAllExportData(req.user!.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
