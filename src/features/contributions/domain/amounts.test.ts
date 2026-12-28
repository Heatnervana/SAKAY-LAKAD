import { parsePesos, parseWhole } from './amounts';

test('a blank amount is unknown and zero is explicitly free', () => {
  expect(parsePesos('')).toEqual({ ok: true, value: null });
  expect(parsePesos('   ')).toEqual({ ok: true, value: null });
  expect(parsePesos('0')).toEqual({ ok: true, value: 0 });
  expect(parsePesos('0.00')).toEqual({ ok: true, value: 0 });
});

test('pesos become integer centavos without floating-point drift', () => {
  expect(parsePesos('120')).toEqual({ ok: true, value: 12000 });
  expect(parsePesos('120.5')).toEqual({ ok: true, value: 12050 });
  expect(parsePesos('0.07')).toEqual({ ok: true, value: 7 });
  expect(parsePesos('19.99')).toEqual({ ok: true, value: 1999 });
  expect(parsePesos('1.15')).toEqual({ ok: true, value: 115 });
  expect(parsePesos(' 0012.10 ')).toEqual({ ok: true, value: 1210 });
});

test('a half-typed decimal still reads as the amount entered so far', () => {
  expect(parsePesos('12.')).toEqual({ ok: true, value: 1200 });
  expect(parsePesos('.5')).toEqual({ ok: true, value: 50 });
});

test('excess precision is rejected instead of rounded', () => {
  expect(parsePesos('120.555')).toEqual({ ok: false, code: 'money-precision' });
  expect(parsePesos('0.001')).toEqual({ ok: false, code: 'money-precision' });
});

test('anything other than a plain peso amount is rejected', () => {
  for (const text of [
    'abc',
    '-5',
    '+5',
    '1,200',
    '₱20',
    '.',
    '1e3',
    '12 50',
    '1.2.3',
  ])
    expect(parsePesos(text)).toEqual({ ok: false, code: 'money-format' });
});

test('an amount above the snapshot limit is rejected', () => {
  expect(parsePesos('100000')).toEqual({ ok: true, value: 10_000_000 });
  expect(parsePesos('100000.01')).toEqual({ ok: false, code: 'money-range' });
  expect(parsePesos('99999999999999999999')).toEqual({
    ok: false,
    code: 'money-range',
  });
});

test('a whole-number field keeps blank as unknown and zero as zero', () => {
  expect(parseWhole('', 0, 1440)).toEqual({ ok: true, value: null });
  expect(parseWhole(' ', 0, 1440)).toEqual({ ok: true, value: null });
  expect(parseWhole('0', 0, 1440)).toEqual({ ok: true, value: 0 });
  expect(parseWhole(' 035 ', 0, 1440)).toEqual({ ok: true, value: 35 });
  expect(parseWhole('1440', 0, 1440)).toEqual({ ok: true, value: 1440 });
});

test('a whole-number field rejects fractions, signs and words', () => {
  for (const text of ['3.5', '-1', 'ten', '1e2', '1 0'])
    expect(parseWhole(text, 0, 1440)).toEqual({
      ok: false,
      code: 'number-format',
    });
});

test('a whole-number field enforces its range', () => {
  expect(parseWhole('1441', 0, 1440)).toEqual({
    ok: false,
    code: 'number-range',
  });
  expect(parseWhole('0', 1, 50_000)).toEqual({
    ok: false,
    code: 'number-range',
  });
  expect(parseWhole('99999999999999999999', 1, 50_000)).toEqual({
    ok: false,
    code: 'number-range',
  });
});
