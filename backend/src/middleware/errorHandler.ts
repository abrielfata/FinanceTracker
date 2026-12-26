import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';

export const errorHandler = (
  err: Error & { code?: string },
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      message: err.message,
      ...(err.code && { code: err.code }),
      ...(err.fields && { fields: err.fields }),
      ...(err.fieldErrors && { fieldErrors: err.fieldErrors }),
    });
    return;
  }

  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of err.errors) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    const fields = Object.keys(fieldErrors).filter((k) => k !== 'form');
    res.status(400).json({
      message: err.errors[0]?.message || 'Data tidak valid',
      code: 'VALIDATION_ERROR',
      ...(fields.length > 0 && { fields, fieldErrors }),
    });
    return;
  }

  // PostgreSQL error codes
  if (err.code === '22P02') {
    res.status(400).json({ message: 'Format parameter atau ID tidak valid' });
    return;
  }
  if (err.code === '22003') {
    res.status(400).json({ message: 'Nominal melebihi batas maksimum yang diizinkan' });
    return;
  }
  if (err.code === '22008') {
    res.status(400).json({ message: 'Format atau rentang tanggal tidak valid' });
    return;
  }
  if (err.code === '23505') {
    res.status(409).json({ message: 'Data sudah ada' });
    return;
  }

  console.error('❌ Server Error:', err);
  res.status(500).json({
    message: 'Terjadi kesalahan pada server',
    ...(process.env.NODE_ENV === 'development' && { error: err.message }),
  });
};
