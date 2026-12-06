import { describe, expect, it } from 'vitest';
import { matchManual } from './bankMatching';
import type { BankMovement } from './santanderStatement';
import type { Transaction } from './types';

const bank = (date: string, amountCents: number): BankMovement => ({
  date,
  concept: 'CONCEPTO',
  amountCents,
  balanceCents: 0,
});

const manual = (id: string, type: 'EXPENSE' | 'INCOME', date: string, amountCents: number, extra: Partial<Transaction> = {}): Transaction => ({
  id,
  type,
  date,
  amountCents,
  ...extra,
});

describe('matchManual', () => {
  it('pairs a manual expense with a bank charge of the same amount on the same day', () => {
    const result = matchManual([bank('2026-12-03', -1250)], [manual('m1', 'EXPENSE', '2026-12-03', 1250)]);
    expect(result.pairs).toEqual([{ movement: bank('2026-12-03', -1250), transactionId: 'm1' }]);
    expect(result.unmatchedManual).toEqual([]);
  });

  it('pairs a manual income with a positive bank movement', () => {
    const result = matchManual([bank('2026-12-03', 5000)], [manual('m1', 'INCOME', '2026-12-03', 5000)]);
    expect(result.pairs.map((pair) => pair.transactionId)).toEqual(['m1']);
  });

  it('accepts a bank date a few days off but not a week off', () => {
    const near = matchManual([bank('2026-12-05', -1250)], [manual('m1', 'EXPENSE', '2026-12-03', 1250)]);
    expect(near.pairs).toHaveLength(1);
    const far = matchManual([bank('2026-12-10', -1250)], [manual('m1', 'EXPENSE', '2026-12-03', 1250)]);
    expect(far.pairs).toHaveLength(0);
  });

  it('never pairs an expense with a positive movement or a different amount', () => {
    expect(matchManual([bank('2026-12-03', 1250)], [manual('m1', 'EXPENSE', '2026-12-03', 1250)]).pairs).toHaveLength(0);
    expect(matchManual([bank('2026-12-03', -1300)], [manual('m1', 'EXPENSE', '2026-12-03', 1250)]).pairs).toHaveLength(0);
  });

  it('uses each manual movement only once', () => {
    const result = matchManual(
      [bank('2026-12-03', -1250), bank('2026-12-04', -1250)],
      [manual('m1', 'EXPENSE', '2026-12-03', 1250)],
    );
    expect(result.pairs).toHaveLength(1);
    expect(result.unmatchedMovements).toEqual([bank('2026-12-04', -1250)]);
  });

  it('prefers the manual movement closest in date', () => {
    const result = matchManual(
      [bank('2026-12-05', -1250)],
      [manual('far', 'EXPENSE', '2026-12-03', 1250), manual('near', 'EXPENSE', '2026-12-05', 1250)],
    );
    expect(result.pairs.map((pair) => pair.transactionId)).toEqual(['near']);
  });

  it('ignores cash, movements already imported and movements outside the account', () => {
    const result = matchManual(
      [bank('2026-12-03', -800)],
      [
        manual('cash', 'EXPENSE', '2026-12-03', 800, { outsideAccount: true }),
        manual('done', 'EXPENSE', '2026-12-03', 800, { source: { bank: 'santander', fingerprint: 'x', concept: 'X' } }),
      ],
    );
    expect(result.pairs).toHaveLength(0);
    expect(result.unmatchedManual).toEqual([]);
  });

  it('lists manual movements in the imported range that have no bank pair', () => {
    const result = matchManual(
      [bank('2026-12-01', -100), bank('2026-12-31', -200)],
      [manual('inside', 'EXPENSE', '2026-12-15', 500), manual('outside', 'EXPENSE', '2026-11-10', 500)],
    );
    expect(result.unmatchedManual.map((tx) => tx.id)).toEqual(['inside']);
  });
});
