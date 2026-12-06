import { describe, expect, it } from 'vitest';
import { dailyPace, daysLeftInMonth, spendingByCategory, spentInMonth } from './pace';
import { expense, income } from './testFixtures';

describe('spentInMonth', () => {
  it('sums the expenses of the month and ignores other months and incomes', () => {
    const txs = [
      expense('2026-11-01', 500),
      expense('2026-11-30', 1000),
      expense('2026-10-31', 999),
      income('2026-11-05', [{ destinationId: 'spending', amountCents: 5000 }]),
    ];
    expect(spentInMonth('2026-11', txs)).toBe(1500);
  });

  it('does not count what was paid outside the account (cash)', () => {
    const cash = { ...expense('2026-11-04', 800), outsideAccount: true };
    expect(spentInMonth('2026-11', [expense('2026-11-01', 500), cash])).toBe(500);
  });
});

describe('daysLeftInMonth', () => {
  it('counts today and the days after it', () => {
    expect(daysLeftInMonth('2026-11-26')).toBe(5);
    expect(daysLeftInMonth('2026-11-30')).toBe(1);
  });
});

describe('dailyPace', () => {
  it('splits what is left over the remaining days', () => {
    expect(dailyPace(15000, '2026-11-26')).toBe(3000);
  });

  it('is zero when nothing is left or the balance is negative', () => {
    expect(dailyPace(0, '2026-11-26')).toBe(0);
    expect(dailyPace(-500, '2026-11-26')).toBe(0);
  });
});

describe('spendingByCategory', () => {
  it('groups the month expenses by category, biggest first', () => {
    const txs = [
      { ...expense('2026-11-02', 300), categoryId: 'food' },
      { ...expense('2026-11-05', 900), categoryId: 'home' },
      { ...expense('2026-11-09', 200), categoryId: 'food' },
      { ...expense('2026-10-09', 5000), categoryId: 'home' },
      income('2026-11-01', [{ destinationId: 'spending', amountCents: 9999 }]),
    ];
    expect(spendingByCategory('2026-11', txs)).toEqual([
      { categoryId: 'home', cents: 900 },
      { categoryId: 'food', cents: 500 },
    ]);
  });

  it('does not count what was paid outside the account (cash)', () => {
    const cash = { ...expense('2026-11-04', 800), categoryId: 'food', outsideAccount: true };
    expect(spendingByCategory('2026-11', [cash])).toEqual([]);
  });
});
