import { describe, expect, it } from 'vitest';
import { SAVINGS_ID, SPENDING_ID, createInitialData } from './appData';
import {
  addDestination,
  addExpense,
  addIncome,
  archiveDestination,
  deleteRecurring,
  deleteTransaction,
  generateRecurring,
  updateRecurring,
  setStartingSavings,
} from './mutations';
import { destinationBalance } from '../domain/balances';

const seed = () =>
  addIncome(createInitialData(), {
    date: '2026-10-28',
    allocations: [{ destinationId: SPENDING_ID, amountCents: 100000 }],
  });

describe('old months', () => {
  it('can be edited and deleted like any other, since there is no month closing', () => {
    const data = addExpense(seed(), { date: '2026-10-10', amountCents: 500, categoryId: 'cat-casa' });
    const expenseId = data.transactions.find((tx) => tx.type === 'EXPENSE')!.id;
    expect(deleteTransaction(data, expenseId).transactions).toHaveLength(1);
    expect(addExpense(data, { date: '2026-09-20', amountCents: 100, categoryId: 'cat-casa' }).transactions).toHaveLength(3);
  });
});

describe('recurring expenses', () => {
  const withRent = () => ({
    ...createInitialData(),
    recurring: [
      {
        id: 'rent',
        name: 'Rent',
        amountCents: 60000,
        categoryId: 'cat-casa',
        dayOfMonth: 5,
        active: true,
        startMonth: '2026-10',
      },
    ],
  });

  it('creates the missing expenses once, even when run twice', () => {
    const once = generateRecurring(withRent(), '2026-12-10');
    const twice = generateRecurring(once, '2026-12-10');
    expect(twice.transactions.map((tx) => tx.date)).toEqual(['2026-10-05', '2026-11-05', '2026-12-05']);
  });

  it('does not bring back a generated expense the user deleted', () => {
    const generated = generateRecurring(withRent(), '2026-12-10');
    const november = generated.transactions.find((tx) => tx.date === '2026-11-05')!;
    const deleted = deleteTransaction(generated, november.id);
    const reloaded = generateRecurring(deleted, '2026-12-10');
    expect(reloaded.transactions.map((tx) => tx.date)).toEqual(['2026-10-05', '2026-12-05']);
  });

  it('forgets the deleted occurrences of a recurring expense once the expense itself is deleted', () => {
    const generated = generateRecurring(withRent(), '2026-12-10');
    const skipped = deleteTransaction(generated, generated.transactions.find((tx) => tx.date === '2026-11-05')!.id);
    expect(skipped.skippedRecurring).toEqual(['rent|2026-11']);
    const afterDelete = generateRecurring(deleteRecurring(skipped, 'rent'), '2026-12-10');
    expect(afterDelete.skippedRecurring ?? []).toEqual([]);
  });

  it('forgets skipped months before the new start month when an expense is paused and reactivated', () => {
    const generated = generateRecurring(withRent(), '2026-12-10');
    const skipped = deleteTransaction(generated, generated.transactions.find((tx) => tx.date === '2026-10-05')!.id);
    const paused = updateRecurring(skipped, 'rent', { active: false }, '2026-12-10');
    const reactivated = updateRecurring(paused, 'rent', { active: true }, '2026-12-10');
    expect(generateRecurring(reactivated, '2026-12-10').skippedRecurring ?? []).toEqual([]);
  });

  it('keeps a skip that can still matter, so the deleted month does not come back', () => {
    const generated = generateRecurring(withRent(), '2026-12-10');
    const skipped = deleteTransaction(generated, generated.transactions.find((tx) => tx.date === '2026-11-05')!.id);
    const again = generateRecurring(skipped, '2026-12-10');
    expect(again.skippedRecurring).toEqual(['rent|2026-11']);
    expect(again.transactions.map((tx) => tx.date)).toEqual(['2026-10-05', '2026-12-05']);
  });

  it('still generates the next month after deleting one occurrence', () => {
    const generated = generateRecurring(withRent(), '2026-11-10');
    const october = generated.transactions.find((tx) => tx.date === '2026-10-05')!;
    const later = generateRecurring(deleteTransaction(generated, october.id), '2026-12-10');
    expect(later.transactions.map((tx) => tx.date)).toEqual(['2026-11-05', '2026-12-05']);
  });
});

describe('destinations', () => {
  it('rejects a second spending destination', () => {
    expect(() => addDestination(createInitialData(), { name: 'Other', kind: 'SPENDING' })).toThrow();
  });

  it('rejects archiving a destination with balance', () => {
    const data = addIncome(createInitialData(), {
      date: '2026-11-03',
      allocations: [{ destinationId: SAVINGS_ID, amountCents: 5000 }],
      });
    expect(() => archiveDestination(data, SAVINGS_ID)).toThrow();
  });
});

describe('starting savings', () => {
  const savings = (data: ReturnType<typeof createInitialData>) => data.destinations.find((d) => d.id === SAVINGS_ID)!;

  it('sets the savings the user already had, and the balance includes it', () => {
    const data = setStartingSavings(createInitialData(), 250000);
    expect(destinationBalance(savings(data), data.transactions)).toBe(250000);
  });

  it('adds up with what is saved later and can be changed or cleared', () => {
    const base = setStartingSavings(createInitialData(), 100000);
    const withPayroll = addIncome(base, {
      date: '2026-10-28',
      allocations: [{ destinationId: SAVINGS_ID, amountCents: 30000 }, { destinationId: SPENDING_ID, amountCents: 150000 }],
      });
    expect(destinationBalance(savings(withPayroll), withPayroll.transactions)).toBe(130000);
    expect(destinationBalance(savings(setStartingSavings(withPayroll, 0)), withPayroll.transactions)).toBe(30000);
  });

  it('refuses a negative amount', () => {
    expect(() => setStartingSavings(createInitialData(), -1)).toThrow('NEGATIVE_AMOUNT');
  });
});
