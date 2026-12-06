import { describe, expect, it } from 'vitest';
import { destinationBalance } from '../domain/balances';
import { fingerprint } from '../domain/bankImport';
import type { BankMovement } from '../domain/santanderStatement';
import { SAVINGS_ID, SPENDING_ID, createInitialData } from './appData';
import { importBankMovements } from './mutations';

const move = (date: string, concept: string, amountCents: number, balanceCents: number): BankMovement => ({ date, concept, amountCents, balanceCents });

const SHOP = move('2026-08-02', 'COMPRA TIENDA', -2000, 22000);
const PAY = move('2026-08-03', 'TRANSFERENCIA DE EMPRESA SL, .', 150000, 172000);
const OWN = move('2026-08-04', 'TRANSFERENCIA INMEDIATA A FAVOR DE Ana Garcia Lopez CONCEPTO ahorro', -100000, 72000);

const create = [
  { movement: SHOP, kind: 'EXPENSE' as const },
  { movement: PAY, kind: 'INCOME' as const },
  { movement: OWN, kind: 'TO_SAVINGS' as const },
];

const balance = (data: ReturnType<typeof createInitialData>, id: string) =>
  destinationBalance(data.destinations.find((d) => d.id === id)!, data.transactions);

describe('importBankMovements', () => {
  it('leaves the spending balance equal to the bank balance when seeded with the opening balance', () => {
    const data = importBankMovements(createInitialData(), { create, merge: [], setOpeningCents: 24000 });
    expect(balance(data, SPENDING_ID)).toBe(72000);
    expect(balance(data, SAVINGS_ID)).toBe(100000);
  });

  it('turns each kind into the right movement and keeps the original concept and fingerprint', () => {
    const data = importBankMovements(createInitialData(), { create, merge: [], setOpeningCents: 24000 });
    expect(data.transactions.map((tx) => tx.type)).toEqual(['EXPENSE', 'INCOME', 'TRANSFER']);
    expect(data.transactions[0]).toMatchObject({
      date: '2026-08-02',
      amountCents: 2000,
      source: { bank: 'santander', fingerprint: fingerprint(SHOP), concept: 'COMPRA TIENDA' },
    });
    expect(data.transactions[2]).toMatchObject({ fromDestinationId: SPENDING_ID, toDestinationId: SAVINGS_ID, amountCents: 100000 });
  });

  it('puts an imported income entirely in the spending destination and funds the month of its date', () => {
    const data = importBankMovements(createInitialData(), { create: [create[1]], merge: [] });
    expect(data.transactions[0].allocations).toEqual([{ destinationId: SPENDING_ID, amountCents: 150000 }]);
    expect(data.transactions[0].fundsMonth).toBeUndefined();
  });

  it('moves money from savings back to spending for an incoming own transfer', () => {
    const back = move('2026-08-05', 'TRANSFERENCIA DE Ana Garcia Lopez', 5000, 77000);
    const data = importBankMovements(createInitialData(), { create: [{ movement: back, kind: 'FROM_SAVINGS' }], merge: [] });
    expect(data.transactions[0]).toMatchObject({ type: 'TRANSFER', fromDestinationId: SAVINGS_ID, toDestinationId: SPENDING_ID, amountCents: 5000 });
  });

  it('merges into a manual movement keeping its note and category and taking the bank date', () => {
    const base = createInitialData();
    const withManual = { ...base, transactions: [{ id: 'm1', type: 'EXPENSE' as const, date: '2026-08-01', amountCents: 2000, categoryId: 'cat-ocio', note: 'cine' }] };
    const data = importBankMovements(withManual, { create: [], merge: [{ movement: SHOP, transactionId: 'm1' }] });
    expect(data.transactions).toHaveLength(1);
    expect(data.transactions[0]).toMatchObject({
      id: 'm1',
      date: '2026-08-02',
      categoryId: 'cat-ocio',
      note: 'cine',
      source: { fingerprint: fingerprint(SHOP), concept: 'COMPRA TIENDA' },
    });
  });

  it('does not create a movement twice when the same batch is applied again', () => {
    const once = importBankMovements(createInitialData(), { create, merge: [] });
    const twice = importBankMovements(once, { create, merge: [] });
    expect(twice.transactions).toHaveLength(3);
  });

  it('refuses a closed month and changes nothing', () => {
    const closed = { ...createInitialData(), closings: [{ month: '2026-08', action: 'CARRY' as const, carryOutCents: 0 }] };
    expect(() => importBankMovements(closed, { create, merge: [] })).toThrow('MONTH_CLOSED');
    expect(closed.transactions).toEqual([]);
  });

  it('fails as a whole when a merge target no longer exists', () => {
    const data = createInitialData();
    expect(() => importBankMovements(data, { create, merge: [{ movement: SHOP, transactionId: 'gone' }] })).toThrow('NOT_FOUND');
  });

  it('fails as a whole when there is no savings destination for a transfer', () => {
    const noSavings = { ...createInitialData(), destinations: createInitialData().destinations.filter((d) => d.id !== SAVINGS_ID) };
    expect(() => importBankMovements(noSavings, { create: [create[2]], merge: [] })).toThrow('MISSING_DESTINATIONS');
  });
});
