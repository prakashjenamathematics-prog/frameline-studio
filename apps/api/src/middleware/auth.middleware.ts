import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './error.middleware';

export interface AuthTokenPayload {
  userId: string;
  email?: string;
  phoneNumber?: string;
  role: 'creator' | 'editor' | 'admin';
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthTokenPayload;
    }
  }
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  try {
    return jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
  } catch {
    throw new AppError('Invalid or expired authentication token.', 401, 'UNAUTHORIZED');
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';

  const token =
    header && header.startsWith('Bearer ')
      ? header.slice('Bearer '.length).trim()
      : queryToken;

  if (!token) {
    next(new AppError('Authentication required. Provide Bearer token.', 401, 'UNAUTHORIZED'));
    return;
  }

  try {
    req.auth = verifyAuthToken(token);
    next();
  } catch (err) {
    next(err);
  }
}
