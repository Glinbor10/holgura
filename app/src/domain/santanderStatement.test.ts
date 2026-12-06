import { describe, expect, it } from 'vitest';
import { findChainBreaks, parseSantanderAmount, parseSantanderDate, parseSantanderStatement } from './santanderStatement';

const HEADER = ['Fecha operación', 'Fecha valor', 'Concepto', 'Importe', 'Saldo', 'Divisa'];

/** Invented rows in the real layout: preamble, header, then newest first. */
const sheet = (movements: string[][]): string[][] => [
  ['', '', 'Cuenta', 'Fecha', '', ''],
  ['', '', 'ES00 0000 0000 0000 0000 0000', '06/12/2026 | 12:52:09', '', ''],
  ['', '', 'Titular', 'Saldo', '', ''],
  ['', '', 'GARCIA LOPEZ ANA', '17,11€ EUR', '', ''],
  [],
  ['Movimientos'],
  [],
  HEADER,
  ...movements,
];

const FILE = sheet([
  ['03/08/2026', '03/08/2026', 'TRANSFERENCIA DE EMPRESA SL, .', '1.500,00€', '1.700,00€', 'EUR'],
  ['02/08/2026', '02/08/2026', 'COMPRA TIENDA, TARJETA 0000', '-20,00€', '200,00€', 'EUR'],
  ['02/08/2026', '02/08/2026', 'COMPRA TIENDA, TARJETA 0000', '-20,00€', '220,00€', 'EUR'],
  ['01/08/2026', '01/08/2026', 'BIZUM DE AMIGO CONCEPTO cena', '40,00€', '240,00€', 'EUR'],
]);

describe('parseSantanderAmount', () => {
  it('parses Spanish formatted amounts into signed cents', () => {
    expect(parseSantanderAmount('4,00€')).toBe(400);
    expect(parseSantanderAmount('-1.000,00€')).toBe(-100000);
    expect(parseSantanderAmount('1.512,87€')).toBe(151287);
    expect(parseSantanderAmount('-0,60€')).toBe(-60);
  });

  it('rejects text that is not an amount', () => {
    expect(parseSantanderAmount('')).toBeNull();
    expect(parseSantanderAmount('abc')).toBeNull();
    expect(parseSantanderAmount('1,5,0€')).toBeNull();
  });
});

describe('parseSantanderDate', () => {
  it('turns dd/mm/yyyy into an ISO date', () => {
    expect(parseSantanderDate('31/08/2026')).toBe('2026-08-31');
    expect(parseSantanderDate('01/12/2026')).toBe('2026-12-01');
  });

  it('rejects other shapes and impossible dates', () => {
    expect(parseSantanderDate('2026-08-31')).toBeNull();
    expect(parseSantanderDate('31/13/2026')).toBeNull();
    expect(parseSantanderDate('31/02/2026')).toBeNull();
  });
});

describe('parseSantanderStatement', () => {
  it('returns movements oldest first, with the original concept and operation date', () => {
    const result = parseSantanderStatement(FILE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.movements.map((m) => m.date)).toEqual(['2026-08-01', '2026-08-02', '2026-08-02', '2026-08-03']);
    expect(result.movements[0]).toMatchObject({
      concept: 'BIZUM DE AMIGO CONCEPTO cena',
      amountCents: 4000,
      balanceCents: 24000,
    });
  });

  it('keeps two identical charges on the same day as two movements, in bank order', () => {
    const result = parseSantanderStatement(FILE);
    if (!result.ok) throw new Error('expected ok');
    const sameDay = result.movements.filter((m) => m.date === '2026-08-02');
    expect(sameDay.map((m) => m.balanceCents)).toEqual([22000, 20000]);
  });

  it('computes the balance before the oldest movement', () => {
    const result = parseSantanderStatement(FILE);
    if (!result.ok) throw new Error('expected ok');
    expect(result.openingCents).toBe(20000);
  });

  it('reports a consistent balance chain', () => {
    const result = parseSantanderStatement(FILE);
    if (!result.ok) throw new Error('expected ok');
    expect(result.chainBreaks).toEqual([]);
  });

  it('flags where the balance chain breaks when a movement is missing', () => {
    const missing = sheet([
      ['03/08/2026', '03/08/2026', 'TRANSFERENCIA DE EMPRESA SL, .', '1.500,00€', '1.700,00€', 'EUR'],
      ['01/08/2026', '01/08/2026', 'BIZUM DE AMIGO CONCEPTO cena', '40,00€', '240,00€', 'EUR'],
    ]);
    const result = parseSantanderStatement(missing);
    if (!result.ok) throw new Error('expected ok');
    expect(result.chainBreaks).toEqual([1]);
  });

  it('reads the account holder from the preamble', () => {
    const result = parseSantanderStatement(FILE);
    if (!result.ok) throw new Error('expected ok');
    expect(result.holder).toBe('GARCIA LOPEZ ANA');
  });

  it('has no holder when the preamble does not name one', () => {
    const result = parseSantanderStatement([HEADER, ['03/08/2026', '03/08/2026', 'X', '1,00€', '1,00€', 'EUR']]);
    if (!result.ok) throw new Error('expected ok');
    expect(result.holder).toBeUndefined();
  });

  it('rejects a sheet without the Santander header', () => {
    const result = parseSantanderStatement([['Fecha', 'Importe'], ['01/08/2026', '1,00€']]);
    expect(result).toEqual({ ok: false, error: 'NOT_SANTANDER' });
  });

  it('rejects the whole file when a row has an unreadable amount', () => {
    const broken = sheet([['03/08/2026', '03/08/2026', 'X', 'no es un importe', '1,00€', 'EUR']]);
    expect(parseSantanderStatement(broken)).toEqual({ ok: false, error: 'INVALID_ROW' });
  });

  it('rejects a currency other than EUR', () => {
    const usd = sheet([['03/08/2026', '03/08/2026', 'X', '1,00€', '1,00€', 'USD']]);
    expect(parseSantanderStatement(usd)).toEqual({ ok: false, error: 'INVALID_ROW' });
  });
});

describe('findChainBreaks', () => {
  const move = (amountCents: number, balanceCents: number) => ({ date: '2026-08-01', concept: 'X', amountCents, balanceCents });

  it('finds no break when every balance follows from the previous one', () => {
    expect(findChainBreaks([move(100, 1100), move(-50, 1050), move(10, 1060)])).toEqual([]);
  });

  it('points at the movement whose balance does not follow', () => {
    expect(findChainBreaks([move(100, 1100), move(-50, 900), move(10, 910)])).toEqual([1]);
  });

  it('has nothing to compare with fewer than two movements', () => {
    expect(findChainBreaks([])).toEqual([]);
    expect(findChainBreaks([move(100, 1100)])).toEqual([]);
  });
});
