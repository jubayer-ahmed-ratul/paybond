import { Response } from 'express';

interface SuccessPayload<T> {
  success: true;
  data: T;
  message?: string;
}

interface ErrorPayload {
  success: false;
  error: {
    message: string;
    code?: string;
  };
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  message?: string,
  statusCode = 200
): void {
  const payload: SuccessPayload<T> = {
    success: true,
    data,
    ...(message && { message }),
  };
  res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  message: string,
  statusCode = 500,
  code?: string
): void {
  const payload: ErrorPayload = {
    success: false,
    error: {
      message,
      ...(code && { code }),
    },
  };
  res.status(statusCode).json(payload);
}
