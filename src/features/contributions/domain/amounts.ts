export type Parsed<Code extends string> =
  { ok: true; value: number | null } | { ok: false; code: Code };

// The snapshot contract caps one charge at ₱100,000.
const maxCentavos = 10_000_000;

// Typed pesos become integer centavos. Blank means unknown, never zero, and
// extra decimal places are refused rather than rounded.
export function parsePesos(
  text: string,
): Parsed<'money-format' | 'money-precision' | 'money-range'> {
  const input = text.trim();
  if (input === '') return { ok: true, value: null };
  const match = /^(\d*)(?:\.(\d*))?$/.exec(input);
  if (!match || !/\d/.test(input)) return { ok: false, code: 'money-format' };
  const whole = match[1].replace(/^0+/, '');
  const fraction = match[2] ?? '';
  if (fraction.length > 2) return { ok: false, code: 'money-precision' };
  if (whole.length > 6) return { ok: false, code: 'money-range' };
  const centavos = Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0'));
  return centavos > maxCentavos
    ? { ok: false, code: 'money-range' }
    : { ok: true, value: centavos };
}

// Minutes and meters are whole numbers. Blank means unknown.
export function parseWhole(
  text: string,
  min: number,
  max: number,
): Parsed<'number-format' | 'number-range'> {
  const input = text.trim();
  if (input === '') return { ok: true, value: null };
  if (!/^\d+$/.test(input)) return { ok: false, code: 'number-format' };
  const digits = input.replace(/^0+/, '');
  const value = digits.length > 9 ? Infinity : Number(digits || '0');
  return value < min || value > max
    ? { ok: false, code: 'number-range' }
    : { ok: true, value };
}
