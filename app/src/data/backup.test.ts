import { describe, expect, it } from 'vitest';
import { createInitialData } from './appData';
import { parseBackup, serializeBackup } from './backup';

const withData = () => ({
  ...createInitialData(),
  transactions: [
    {
      id: 't1',
      type: 'EXPENSE' as const,
      date: '2026-11-10',
      amountCents: 1250,
      categoryId: 'cat-comida',
    },
  ],
});

describe('backup', () => {
  it('restores exactly what was exported', () => {
    const data = withData();
    const result = parseBackup(serializeBackup(data, '2026-11-30'));
    expect(result).toEqual({ ok: true, data: { ...data, lastExportAt: '2026-11-30' } });
  });

  it('rejects malformed JSON', () => {
    expect(parseBackup('{not json')).toEqual({ ok: false, error: 'INVALID_JSON' });
  });

  it('rejects a backup from a newer app version', () => {
    const future = JSON.stringify({ ...createInitialData(), schemaVersion: 999 });
    expect(parseBackup(future)).toEqual({ ok: false, error: 'UNSUPPORTED_VERSION' });
  });

  it('rejects a backup with missing collections', () => {
    const { transactions: _removed, ...incomplete } = createInitialData();
    expect(parseBackup(JSON.stringify(incomplete))).toEqual({ ok: false, error: 'INVALID_FORMAT' });
  });

  it('rejects amounts that are not integer cents', () => {
    const broken = { ...withData(), transactions: [{ ...withData().transactions[0], amountCents: 12.5 }] };
    expect(parseBackup(JSON.stringify(broken))).toEqual({ ok: false, error: 'INVALID_FORMAT' });
  });

  it('rejects dates that are not ISO dates', () => {
    const broken = { ...withData(), transactions: [{ ...withData().transactions[0], date: '10/11/2026' }] };
    expect(parseBackup(JSON.stringify(broken))).toEqual({ ok: false, error: 'INVALID_FORMAT' });
  });

  it('restores imported movements with their origin and the outside-the-account flag', () => {
    const data = {
      ...createInitialData(),
      transactions: [
        { id: 't1', type: 'EXPENSE' as const, date: '2026-08-02', amountCents: 2000, source: { bank: 'santander' as const, fingerprint: 'f', concept: 'COMPRA' } },
        { id: 't2', type: 'EXPENSE' as const, date: '2026-08-03', amountCents: 800, outsideAccount: true },
      ],
    };
    expect(parseBackup(serializeBackup(data, '2026-12-06'))).toEqual({ ok: true, data: { ...data, lastExportAt: '2026-12-06' } });
  });

  it('rejects an origin that is not well formed', () => {
    const broken = { ...withData(), transactions: [{ ...withData().transactions[0], source: { bank: 'santander', fingerprint: 5 } }] };
    expect(parseBackup(JSON.stringify(broken))).toEqual({ ok: false, error: 'INVALID_FORMAT' });
  });

  it('rejects an outside-the-account flag that is not a boolean', () => {
    const broken = { ...withData(), transactions: [{ ...withData().transactions[0], outsideAccount: 'yes' }] };
    expect(parseBackup(JSON.stringify(broken))).toEqual({ ok: false, error: 'INVALID_FORMAT' });
  });

  it('still accepts a v0.1 backup that has neither field', () => {
    expect(parseBackup(serializeBackup(withData(), '2026-11-30')).ok).toBe(true);
  });

  it('drops the month closings, payroll template and fundsMonth of an older backup instead of failing', () => {
    const old = {
      ...withData(),
      closings: [{ month: '2026-10', action: 'CARRY', carryOutCents: 100 }],
      payrollTemplate: { lines: [], remainderDestinationId: 'spending', fundsNextMonth: true },
    };
    old.transactions = [{ ...old.transactions[0], fundsMonth: '2026-12' } as never];
    const result = parseBackup(JSON.stringify(old));
    expect(result).toEqual({ ok: true, data: withData() });
  });
});
