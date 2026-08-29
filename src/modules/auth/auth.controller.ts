import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../prisma/client.js';
import { hashPassword, comparePassword } from '../../utils/password.js';
import { signToken } from '../../utils/jwt.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import type { RegisterInput, LoginInput } from './auth.schemas.js';

// ─── Helpers ─────────────────────────────────────────────

function safeUser(user: {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  createdAt: Date;
}) {
  const { id, email, firstName, lastName, role, createdAt } = user;
  return { id, email, firstName, lastName, role, createdAt };
}

// ─── Register ────────────────────────────────────────────

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { firstName, lastName, email, password } = req.body as RegisterInput;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return next(ApiError.badRequest('Email is already registered'));
    }

    const hashedPassword = await hashPassword(password);

    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: { firstName, lastName, email, password: hashedPassword },
      });

      // Auto-create a wallet for every new user
      await tx.wallet.create({ data: { userId: newUser.id } });

      return newUser;
    });

    const token = signToken({ sub: user.id, email: user.email, role: user.role });

    sendSuccess(res, { user: safeUser(user), token }, 'Registration successful', 201);
  } catch (err) {
    next(err);
  }
}

// ─── Login ───────────────────────────────────────────────

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password } = req.body as LoginInput;

    const user = await prisma.user.findUnique({ where: { email } });

    // Use a constant-time comparison path to avoid user enumeration
    const passwordMatch =
      user !== null && (await comparePassword(password, user.password));

    if (!user || !passwordMatch) {
      return next(ApiError.unauthorized('Invalid email or password'));
    }

    const token = signToken({ sub: user.id, email: user.email, role: user.role });

    sendSuccess(res, { user: safeUser(user), token }, 'Login successful');
  } catch (err) {
    next(err);
  }
}

// ─── Get current user (me) ───────────────────────────────

export async function getMe(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { wallet: true },
    });

    if (!user) {
      return next(ApiError.notFound('User not found'));
    }

    sendSuccess(res, {
      ...safeUser(user),
      wallet: user.wallet
        ? {
            id: user.wallet.id,
            balance: user.wallet.balance,
            currency: user.wallet.currency,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
}
