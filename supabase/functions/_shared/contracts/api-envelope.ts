import { z } from 'zod';

import { utcMoment, uuid } from './primitives';

export const apiErrorCodes = [
  'BAD_REQUEST',
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'KEY_REUSE',
  'REQUEST_EXPIRED',
  'TOO_LARGE',
  'RATE_LIMITED',
  'UNAVAILABLE',
  'INTERNAL',
] as const;

export type ApiErrorCode = (typeof apiErrorCodes)[number];

// A newer server may send a code this build does not know. It reads as
// INTERNAL: never as success, and never as a code that is safe to retry.
export const toApiErrorCode = (code: string): ApiErrorCode =>
  apiErrorCodes.find((known) => known === code) ?? 'INTERNAL';

export const metaSchema = z.object({
  requestId: uuid,
  serverTime: utcMoment,
  replayed: z.boolean(),
});

// The server strips nulls, so an unset field is absent and never null. The
// code stays a string so that an unknown one still parses.
export const apiErrorSchema = z.object({
  code: z.string().min(1),
  message: z.string(),
  fieldErrors: z.record(z.string(), z.string()).optional(),
  retryAfterSeconds: z.number().int().min(1).max(86_400).optional(),
});

// Answers accept additive fields: an unknown key is dropped, not refused.
export const resultSchema = <T extends z.ZodType>(data: T) =>
  z.discriminatedUnion('ok', [
    z.object({ ok: z.literal(true), data, meta: metaSchema }),
    z.object({ ok: z.literal(false), error: apiErrorSchema, meta: metaSchema }),
  ]);

export type Meta = z.infer<typeof metaSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
export type Result<T> =
  | { ok: true; data: T; meta: Meta }
  | { ok: false; error: ApiError; meta: Meta };
