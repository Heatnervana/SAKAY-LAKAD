import { z } from 'zod';

import {
  apiErrorCodes,
  apiErrorSchema,
  metaSchema,
  resultSchema,
  toApiErrorCode,
  type ApiError,
  type ApiErrorCode,
  type Meta,
  type Result,
} from '@contracts/api-envelope';

type Stops = { stops: string[] };

const data: Stops = { stops: ['Example terminal', 'Example gate'] };
const meta: Meta = {
  requestId: '11111111-1111-4111-8111-111111111111',
  serverTime: '2026-12-22T00:30:00.123Z',
  replayed: false,
};
const error: ApiError = {
  code: 'VALIDATION_FAILED',
  message: 'The request is not valid.',
  fieldErrors: { 'items.0.routeId': 'format' },
};
const bare: ApiError = {
  code: 'RATE_LIMITED',
  message: 'Too many requests. Try again later.',
};
const limited: ApiError = { ...bare, retryAfterSeconds: 42 };
const success: Result<Stops> = { ok: true, data, meta };
const failure: Result<Stops> = { ok: false, error, meta };

const known = [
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
];

const result = resultSchema(z.object({ stops: z.array(z.string()) }));
const accepts = (value: unknown) => result.safeParse(value).success;
const acceptsError = (value: unknown) =>
  apiErrorSchema.safeParse(value).success;

test('D08 a success and a failure parse to the answer as written', () => {
  const parsed: Result<Stops> = result.parse(success);
  expect(parsed).toStrictEqual(success);
  expect(result.parse(failure)).toStrictEqual(failure);
  expect(result.parse({ ok: false, error: limited, meta })).toStrictEqual({
    ok: false,
    error: limited,
    meta,
  });
  expect(metaSchema.parse({ ...meta, replayed: true })).toStrictEqual({
    ...meta,
    replayed: true,
  });
});

test('D08 additive answer fields are dropped, not refused', () => {
  expect(
    result.parse({
      ok: true,
      data: { ...data, total: 2 },
      meta: { ...meta, region: 'local' },
      traceId: 'example',
    }),
  ).toStrictEqual(success);
  expect(
    result.parse({
      ok: false,
      error: { ...error, hint: 'Check the route.' },
      meta: { ...meta, region: 'local' },
      traceId: 'example',
    }),
  ).toStrictEqual(failure);
});

test('D08 an answer without its data, its error or its meta is refused', () => {
  expect(accepts({ ok: true, meta })).toBe(false);
  expect(accepts({ ok: true, error, meta })).toBe(false);
  expect(accepts({ ok: false, meta })).toBe(false);
  expect(accepts({ ok: false, data, meta })).toBe(false);
  expect(accepts({ ok: true, data })).toBe(false);
  expect(accepts({ ok: false, error })).toBe(false);
  expect(accepts({ data, meta })).toBe(false);
  expect(accepts({ ok: 'true', data, meta })).toBe(false);

  // A schema that takes any data still needs the key.
  const anything = resultSchema(z.unknown());
  expect(anything.safeParse({ ok: true, data: null, meta }).success).toBe(true);
  expect(anything.safeParse({ ok: true, meta }).success).toBe(false);
});

test('D08 malformed meta and data that fails its own schema are refused', () => {
  expect(
    accepts({ ok: true, data, meta: { ...meta, replayed: 'false' } }),
  ).toBe(false);
  expect(
    accepts({ ok: true, data, meta: { ...meta, requestId: 'request-1' } }),
  ).toBe(false);
  expect(
    accepts({
      ok: true,
      data,
      meta: { ...meta, serverTime: '2026-12-22 00:30:00' },
    }),
  ).toBe(false);
  expect(
    accepts({
      ok: true,
      data,
      meta: { requestId: meta.requestId, serverTime: meta.serverTime },
    }),
  ).toBe(false);
  expect(accepts({ ok: false, error, meta: { ...meta, replayed: 0 } })).toBe(
    false,
  );

  expect(accepts({ ok: true, data: { stops: [7] }, meta })).toBe(false);
  expect(accepts({ ok: true, data: null, meta })).toBe(false);
});

test('D08 retryAfterSeconds is absent or a whole number from 1 to 86,400', () => {
  expect(apiErrorSchema.parse(bare)).toStrictEqual(bare);
  for (const retryAfterSeconds of [1, 86_400])
    expect(apiErrorSchema.parse({ ...bare, retryAfterSeconds })).toStrictEqual({
      ...bare,
      retryAfterSeconds,
    });
  for (const retryAfterSeconds of [0, 86_401, 1.5, '60', null])
    expect(acceptsError({ ...bare, retryAfterSeconds })).toBe(false);
});

test('D08 fieldErrors is absent or maps a field to a reason', () => {
  expect(apiErrorSchema.parse(error)).toStrictEqual(error);
  expect(acceptsError({ ...error, fieldErrors: {} })).toBe(true);
  expect(acceptsError({ ...error, fieldErrors: null })).toBe(false);
  expect(acceptsError({ ...error, fieldErrors: 'format' })).toBe(false);
  expect(
    acceptsError({ ...error, fieldErrors: { 'items.0.routeId': 1 } }),
  ).toBe(false);
});

test('D08 an error needs a code and a message', () => {
  expect(acceptsError({ ...error, code: '' })).toBe(false);
  expect(acceptsError({ ...error, code: 422 })).toBe(false);
  expect(acceptsError({ message: error.message })).toBe(false);
  expect(acceptsError({ code: error.code })).toBe(false);
  expect(acceptsError({ ...error, message: '' })).toBe(true);
});

test('D08 apiErrorCodes lists the twelve codes in order', () => {
  expect(apiErrorCodes).toEqual(known);
});

test('D08 an unknown code still parses and reads as INTERNAL', () => {
  const answer = result.parse({
    ok: false,
    error: { code: 'QUOTA_PAUSED', message: 'Paused for now.' },
    meta,
  });
  if (answer.ok) throw new Error('Expected a failure.');
  expect(answer.error.code).toBe('QUOTA_PAUSED');
  expect(toApiErrorCode(answer.error.code)).toBe('INTERNAL');
  for (const code of ['', 'conflict', 'OK', 'toString'])
    expect(toApiErrorCode(code)).toBe('INTERNAL');
});

test('D08 toApiErrorCode passes each known code through', () => {
  for (const code of known) expect(toApiErrorCode(code)).toBe(code);
  const conflict: ApiErrorCode = toApiErrorCode('CONFLICT');
  expect(conflict).toBe('CONFLICT');
});
