import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { db } from '../db';
import { users } from '../db/schema';
import { eq, or, sql } from 'drizzle-orm';
import { ConflictError, NotFoundError, UnauthorizedError, AppError } from '../utils/errors';

const googleClient = new OAuth2Client();

export const generateTokens = (userId: string, email: string) => {
  const accessExpiresIn = (process.env.JWT_ACCESS_EXPIRES_IN || '15m') as SignOptions['expiresIn'];
  const refreshExpiresIn = (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as SignOptions['expiresIn'];

  const accessToken = jwt.sign(
    { id: userId, email },
    process.env.JWT_ACCESS_SECRET!,
    { expiresIn: accessExpiresIn }
  );
  const refreshToken = jwt.sign(
    { id: userId, email },
    process.env.JWT_REFRESH_SECRET!,
    { expiresIn: refreshExpiresIn }
  );
  return { accessToken, refreshToken };
};

export const registerUser = async (data: { nama: string; email: string; passwordHash: string }) => {
  const { nama, email, passwordHash: password } = data;
  const cleanEmail = email.trim().toLowerCase();

  const existing = await db
    .select()
    .from(users)
    .where(sql`LOWER(${users.email}) = ${cleanEmail}`)
    .limit(1);

  if (existing.length > 0) {
    throw new ConflictError('Email sudah terdaftar');
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const [newUser] = await db
    .insert(users)
    .values({ nama: nama.trim(), email: cleanEmail, passwordHash: hashedPassword })
    .returning({
      id: users.id,
      email: users.email,
      nama: users.nama,
      siklusTgl: users.siklusTgl,
      reportEmailEnabled: users.reportEmailEnabled,
    });

  const tokens = generateTokens(newUser.id, newUser.email);

  return { newUser, tokens };
};

export const loginUser = async (email: string, passwordString: string) => {
  const cleanEmail = email.trim().toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(sql`LOWER(${users.email}) = ${cleanEmail}`)
    .limit(1);

  if (!user) {
    throw new UnauthorizedError('Email atau password salah', {
      code: 'INVALID_CREDENTIALS',
      fields: ['email', 'password'],
    });
  }

  if (!user.passwordHash) {
    throw new UnauthorizedError('Akun ini terdaftar dengan Google. Silakan masuk menggunakan tombol Google.', {
      code: 'USE_GOOGLE_LOGIN',
      fields: ['email'],
    });
  }

  const passwordMatch = await bcrypt.compare(passwordString, user.passwordHash);
  if (!passwordMatch) {
    throw new UnauthorizedError('Email atau password salah', {
      code: 'INVALID_CREDENTIALS',
      fields: ['email', 'password'],
    });
  }

  const tokens = generateTokens(user.id, user.email);

  return {
    user: {
      id: user.id,
      nama: user.nama,
      email: user.email,
      siklusTgl: user.siklusTgl,
      avatarUrl: user.avatarUrl,
      reportEmailEnabled: user.reportEmailEnabled,
    },
    tokens,
  };
};

export const loginWithGoogle = async (credential: string) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new AppError('Login Google belum dikonfigurasi di server.', 503);
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new UnauthorizedError('Token Google tidak valid atau sudah kedaluwarsa');
  }

  if (!payload?.sub || !payload.email || !payload.email_verified) {
    throw new UnauthorizedError('Email Google belum terverifikasi');
  }

  const googleId = payload.sub;
  const cleanEmail = payload.email.trim().toLowerCase();
  const displayName = (payload.name || cleanEmail.split('@')[0] || 'Pengguna FiTrack').trim();
  const avatarUrl = payload.picture || null;

  let [user] = await db
    .select()
    .from(users)
    .where(or(eq(users.googleId, googleId), sql`LOWER(${users.email}) = ${cleanEmail}`))
    .limit(1);

  if (!user) {
    [user] = await db
      .insert(users)
      .values({
        nama: displayName,
        email: cleanEmail,
        passwordHash: null,
        googleId,
        avatarUrl,
      })
      .returning();
  } else if (!user.googleId || (avatarUrl && !user.avatarUrl)) {
    [user] = await db
      .update(users)
      .set({
        googleId: user.googleId || googleId,
        avatarUrl: user.avatarUrl || avatarUrl,
      })
      .where(eq(users.id, user.id))
      .returning();
  }

  const tokens = generateTokens(user.id, user.email);

  return {
    user: {
      id: user.id,
      nama: user.nama,
      email: user.email,
      siklusTgl: user.siklusTgl,
      avatarUrl: user.avatarUrl,
      reportEmailEnabled: user.reportEmailEnabled,
    },
    tokens,
  };
};

export const getMe = async (userId: string) => {
  const [user] = await db
    .select({
      id: users.id,
      nama: users.nama,
      email: users.email,
      siklusTgl: users.siklusTgl,
      avatarUrl: users.avatarUrl,
      reportEmailEnabled: users.reportEmailEnabled,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new NotFoundError('Pengguna tidak ditemukan');
  }

  return user;
};

export const refreshAccessToken = async (refreshToken: string) => {
  let decoded: { id: string; email: string };
  try {
    decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET!) as {
      id: string;
      email: string;
    };
  } catch {
    throw new UnauthorizedError('Refresh token tidak valid');
  }

  const [user] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.id, decoded.id))
    .limit(1);

  if (!user) {
    throw new UnauthorizedError('Pengguna tidak ditemukan atau sudah tidak aktif');
  }

  return generateTokens(user.id, user.email);
};

export const updateProfile = async (userId: string, nama: string) => {
  const [updatedUser] = await db
    .update(users)
    .set({ nama: nama.trim() })
    .where(eq(users.id, userId))
    .returning({ id: users.id, nama: users.nama, email: users.email, siklusTgl: users.siklusTgl });

  if (!updatedUser) {
    throw new NotFoundError('Pengguna tidak ditemukan');
  }

  return updatedUser;
};

export const updatePassword = async (userId: string, oldPasswordString: string, newPasswordString: string) => {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new NotFoundError('Pengguna tidak ditemukan');
  }

  if (!user.passwordHash) {
    throw new AppError('Akun ini masuk menggunakan Google dan belum memiliki password lokal.', 400);
  }

  const passwordMatch = await bcrypt.compare(oldPasswordString, user.passwordHash);
  if (!passwordMatch) {
    throw new UnauthorizedError('Password lama salah');
  }

  const hashedPassword = await bcrypt.hash(newPasswordString, 10);
  await db
    .update(users)
    .set({ passwordHash: hashedPassword })
    .where(eq(users.id, userId));
};
