import { describe, expect, it } from 'vitest';
import { destinationBalance, spendingBalance, spendingBalanceByDay } from './balances';
import { SAVINGS, SPENDING, expense, income, transfer } from './testFixtures';

const destinations = [SPENDING, SAVINGS];

describe('destinationBalance', () => {
  it('subtracts expenses from the spending destination', () => {
    const txs = [income('2026-11-28', [{ destinationId: 'spending', amountCents: 120000 }]), expense('2026-12-02', 2000)];
    expect(destinationBalance(SPENDING, txs)).toBe(118000);
  });

  it('adds initial balance, allocations and transfers to savings', () => {
    const savings = { ...SAVINGS, initialCents: 1000 };
    const txs = [
      income('2026-11-28', [{ destinationId: 'savings', amountCents: 30000 }]),
      transfer('2026-11-30', 8500, 'spending', 'savings'),
      transfer('2026-12-03', 500, 'savings', 'spending'),
    ];
    expect(destinationBalance(savings, txs)).toBe(1000 + 30000 + 8500 - 500);
  });
});

describe('spendingBalance', () => {
  it('is what is left in the spending destination, whatever the month', () => {
    const txs = [
      income('2026-10-28', [{ destinationId: 'spending', amountCents: 100000 }]),
      expense('2026-11-10', 30000),
      transfer('2026-11-15', 5000, 'spending', 'savings'),
    ];
    expect(spendingBalance(destinations, txs)).toBe(65000);
  });

  it('adds the initial balance', () => {
    expect(spendingBalance([{ ...SPENDING, initialCents: 1200 }, SAVINGS], [expense('2026-11-10', 200)])).toBe(1000);
  });

  it('does not count savings', () => {
    expect(spendingBalance(destinations, [income('2026-11-28', [{ destinationId: 'savings', amountCents: 9000 }])])).toBe(0);
  });
});

describe('spendingBalanceByDay', () => {
  it('starts from what was left before the month and follows each day', () => {
    const txs = [
      income('2026-10-28', [{ destinationId: 'spending', amountCents: 100000 }]),
      expense('2026-11-01', 5000),
      expense('2026-11-03', 2000),
    ];
    const series = spendingBalanceByDay('2026-11', destinations, txs);
    expect(series).toHaveLength(30);
    expect(series.slice(0, 4)).toEqual([95000, 95000, 93000, 93000]);
    expect(series[29]).toBe(93000);
  });

  it('follows incomes and transfers to savings too', () => {
    const txs = [
      income('2026-11-02', [{ destinationId: 'spending', amountCents: 150000 }]),
      transfer('2026-11-03', 100000, 'spending', 'savings'),
    ];
    expect(spendingBalanceByDay('2026-11', destinations, txs).slice(0, 3)).toEqual([0, 150000, 50000]);
  });

  it('does not move with cash spending', () => {
    const cash = { ...expense('2026-11-02', 800), outsideAccount: true };
    expect(spendingBalanceByDay('2026-11', destinations, [cash])[5]).toBe(0);
  });
});

describe('movements outside the account (cash)', () => {
  const cash = { ...expense('2026-12-03', 800), outsideAccount: true };

  it('do not change the spending balance, which has to match the bank', () => {
    const txs = [income('2026-12-01', [{ destinationId: 'spending', amountCents: 10000 }]), cash];
    expect(destinationBalance(SPENDING, txs)).toBe(10000);
  });
});
