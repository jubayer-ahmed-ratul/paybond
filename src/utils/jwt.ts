import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Role } from '../generated/prisma/enums.js';

export interface JwtPayload {
  sub: string;   // user id
  email: string;
  role: Role;
}

/**
 * Signs a JWT for the given user.
 */
export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

/**
 * Verifies and decodes a JWT.
 * Throws JsonWebTokenError / TokenExpiredError on failure.
 */
export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
}
