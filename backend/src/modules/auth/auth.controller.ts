import { CookieOptions, NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import {
  getCurrentUser,
  loginUser,
  refreshUserSession,
  registerUser,
} from './auth.service';

const baseCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/',
};

function setAuthCookies(res: Response, tokens: { accessToken: string; refreshToken: string }) {
  res.cookie('calsay_access', tokens.accessToken, {
    ...baseCookieOptions,
    maxAge: 15 * 60 * 1000,
  });
  res.cookie('calsay_refresh', tokens.refreshToken, {
    ...baseCookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookies(res: Response) {
  res.clearCookie('calsay_access', baseCookieOptions);
  res.clearCookie('calsay_refresh', baseCookieOptions);
}

export async function registerController(req: Request, res: Response, next: NextFunction) {
  try {
    const { user, tokens } = await registerUser(req.body);
    setAuthCookies(res, tokens);
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function loginController(req: Request, res: Response, next: NextFunction) {
  try {
    const { user, tokens } = await loginUser(req.body);
    setAuthCookies(res, tokens);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function refreshController(req: Request, res: Response, next: NextFunction) {
  try {
    const refreshToken = req.cookies?.calsay_refresh as string | undefined;
    const { user, tokens } = await refreshUserSession(refreshToken);
    setAuthCookies(res, tokens);
    res.status(200).json({ user });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
}

export function logoutController(_req: Request, res: Response) {
  clearAuthCookies(res);
  res.status(200).json({ message: 'Çıkış yapıldı.' });
}

export async function meController(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await getCurrentUser(req.user!.id);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}
