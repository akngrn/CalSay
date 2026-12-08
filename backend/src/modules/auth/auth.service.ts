import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { AuthTokenPayload } from '../../middleware/authMiddleware';
import { LoginInput, RegisterInput } from './auth.schema';

const SALT_ROUNDS = 12;

export function signTokens(user: { id: string; email: string }) {
  const payload: AuthTokenPayload = { sub: user.id, email: user.email };
  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
  return { accessToken, refreshToken };
}

export async function registerUser(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError('Bu e-posta adresi ile kayıtlı bir hesap zaten mevcut.', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: input.email,
        name: input.name,
        passwordHash,
        authProvider: 'local',
        profile: {
          create: {
            activityLevel: 'moderate',
          },
        },
        goals: {
          create: {
            dailyCalories: 2000,
            proteinG: 150,
            carbsG: 200,
            fatG: 65,
            dailyWaterMl: 2500,
          },
        },
      },
      select: {
        id: true,
        email: true,
        name: true,
        authProvider: true,
        createdAt: true,
      },
    });
    return created;
  });

  const tokens = signTokens(user);
  return { user, tokens };
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!user || !user.passwordHash) {
    throw new AppError('E-posta veya şifre hatalı.', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(input.password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('E-posta veya şifre hatalı.', 401, 'INVALID_CREDENTIALS');
  }

  const tokens = signTokens({ id: user.id, email: user.email });
  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      authProvider: user.authProvider,
      createdAt: user.createdAt,
    },
    tokens,
  };
}

export async function refreshUserSession(refreshToken: string | undefined) {
  if (!refreshToken) {
    throw new AppError('Yenileme oturumu bulunamadı.', 401, 'NO_REFRESH_TOKEN');
  }

  let decoded: AuthTokenPayload;
  try {
    decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as AuthTokenPayload;
  } catch {
    throw new AppError('Oturum süresi dolmuş. Lütfen tekrar giriş yapın.', 401, 'INVALID_REFRESH_TOKEN');
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    select: { id: true, email: true, name: true, authProvider: true },
  });

  if (!user) {
    throw new AppError('Kullanıcı bulunamadı.', 401, 'USER_NOT_FOUND');
  }

  const tokens = signTokens(user);
  return { user, tokens };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      authProvider: true,
      createdAt: true,
      profile: true,
      goals: true,
    },
  });

  if (!user) {
    throw new AppError('Kullanıcı bulunamadı.', 404, 'USER_NOT_FOUND');
  }

  return user;
}
