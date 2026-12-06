import { lastDayOfMonth, monthOf } from './dates';
import type { Cents, IsoDate, Month, Transaction } from './types';

/** Cash and the like (paid outside the account) is not counted as spending anywhere. */
const countsAsSpending = (tx: Transaction, month: Month): boolean =>
  tx.type === 'EXPENSE' && !tx.outsideAccount && monthOf(tx.date) === month;

/** Total spent in a month. */
export const spentInMonth = (month: Month, transactions: Transaction[]): Cents =>
  transactions.filter((tx) => countsAsSpending(tx, month)).reduce((sum, tx) => sum + tx.amountCents, 0);

/** Days left in the month, counting today. */
export const daysLeftInMonth = (today: IsoDate): number =>
  Number(lastDayOfMonth(monthOf(today)).slice(8)) - Number(today.slice(8)) + 1;

/** How much can be spent each remaining day to finish the month at zero. */
export const dailyPace = (leftCents: Cents, today: IsoDate): Cents =>
  leftCents > 0 ? Math.floor(leftCents / daysLeftInMonth(today)) : 0;

/** Expenses of the month grouped by category, biggest first. */
export const spendingByCategory = (
  month: Month,
  transactions: Transaction[],
): { categoryId: string; cents: Cents }[] => {
  const totals = new Map<string, Cents>();
  for (const tx of transactions) {
    if (countsAsSpending(tx, month)) {
      const key = tx.categoryId ?? '';
      totals.set(key, (totals.get(key) ?? 0) + tx.amountCents);
    }
  }
  return [...totals].map(([categoryId, cents]) => ({ categoryId, cents })).sort((a, b) => b.cents - a.cents);
};
