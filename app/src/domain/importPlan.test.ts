import { describe, expect, it } from 'vitest';
import { fingerprint } from './bankImport';
import { buildImportPlan } from './importPlan';
import type { BankMovement } from './santanderStatement';
import type { MonthClosing, Transaction } from './types';

const move = (date: string, concept: string, amountCents: number, balanceCents: number): BankMovement => ({ date, concept, amountCents, balanceCents });

const SHOP = move('2026-08-02', 'COMPRA TIENDA', -2000, 22000);
const PAY = move('2026-08-03', 'TRANSFERENCIA DE EMPRESA SL, .', 150000, 172000);
const OWN = move('2026-08-04', 'TRANSFERENCIA INMEDIATA A FAVOR DE Ana Garcia Lopez CONCEPTO ahorro', -100000, 72000);
const HOLDER = 'GARCIA LOPEZ ANA';
const EMPTY = { transactions: [] as Transaction[], closings: [] as MonthClosing[] };

describe('buildImportPlan', () => {
  it('proposes a kind for every new movement and reports the opening balance', () => {
    const plan = buildImportPlan([[SHOP, PAY, OWN]], HOLDER, EMPTY);
    expect(plan.create.map((item) => item.kind)).toEqual(['EXPENSE', 'INCOME', 'TO_SAVINGS']);
    expect(plan.openingCents).toBe(24000);
    expect(plan.firstImport).toBe(true);
  });

  it('skips what is already stored and says how many', () => {
    const stored: Transaction = {
      id: 'old',
      type: 'EXPENSE',
      date: SHOP.date,
      amountCents: 2000,
      source: { bank: 'santander', fingerprint: fingerprint(SHOP), concept: SHOP.concept },
    };
    const plan = buildImportPlan([[SHOP, PAY]], HOLDER, { ...EMPTY, transactions: [stored] });
    expect(plan.create.map((item) => item.movement)).toEqual([PAY]);
    expect(plan.duplicates).toEqual([SHOP]);
    expect(plan.firstImport).toBe(false);
  });

  it('joins overlapping files without repeating movements', () => {
    const plan = buildImportPlan([[SHOP, PAY], [PAY, OWN]], HOLDER, EMPTY);
    expect(plan.create.map((item) => item.movement)).toEqual([SHOP, PAY, OWN]);
    expect(plan.chainBreaks).toEqual([]);
  });

  it('proposes merging a manual expense with its bank movement instead of creating a second one', () => {
    const manual: Transaction = { id: 'm1', type: 'EXPENSE', date: '2026-08-02', amountCents: 2000, categoryId: 'cat-ocio' };
    const plan = buildImportPlan([[SHOP, PAY]], HOLDER, { ...EMPTY, transactions: [manual] });
    expect(plan.merge).toEqual([{ movement: SHOP, transactionId: 'm1' }]);
    expect(plan.create.map((item) => item.movement)).toEqual([PAY]);
  });

  it('lists manual movements in the range that have no bank pair', () => {
    const lone: Transaction = { id: 'm2', type: 'EXPENSE', date: '2026-08-03', amountCents: 555 };
    const plan = buildImportPlan([[SHOP, PAY]], HOLDER, { ...EMPTY, transactions: [lone] });
    expect(plan.unmatchedManual.map((tx) => tx.id)).toEqual(['m2']);
  });

  it('warns where the balance chain breaks, for example when a month is missing between two files', () => {
    const later = move('2026-10-01', 'COMPRA TIENDA', -100, 5000);
    const plan = buildImportPlan([[SHOP, PAY], [later]], HOLDER, EMPTY);
    expect(plan.chainBreaks).toEqual([2]);
    expect(plan.chainBreakDates).toEqual(['2026-10-01']);
  });

  it('blocks months that are already closed', () => {
    const closed: MonthClosing = { month: '2026-08', action: 'CARRY', carryOutCents: 0 };
    const plan = buildImportPlan([[SHOP, PAY]], HOLDER, { ...EMPTY, closings: [closed] });
    expect(plan.blockedMonths).toEqual(['2026-08']);
  });

  it('reports the last balance of the bank so the app can compare it with its own', () => {
    expect(buildImportPlan([[SHOP, PAY, OWN]], HOLDER, EMPTY).lastBalanceCents).toBe(72000);
  });

  it('is empty when there is nothing to import', () => {
    const plan = buildImportPlan([[]], HOLDER, EMPTY);
    expect(plan.create).toEqual([]);
    expect(plan.lastBalanceCents).toBeUndefined();
  });
});
