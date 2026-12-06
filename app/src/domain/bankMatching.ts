import { daysBetween } from './dates';
import type { BankMovement } from './santanderStatement';
import type { Transaction } from './types';

/** A bank date this many days from the manual one still counts as the same movement. */
const DATE_TOLERANCE_DAYS = 3;

export interface ManualMatch {
  movement: BankMovement;
  transactionId: string;
}

export interface MatchResult {
  pairs: ManualMatch[];
  unmatchedMovements: BankMovement[];
  /** Manual movements inside the imported date range that have no bank counterpart. */
  unmatchedManual: Transaction[];
}

const isCandidate = (tx: Transaction): boolean =>
  tx.source === undefined && tx.outsideAccount !== true && (tx.type === 'EXPENSE' || tx.type === 'INCOME');

const fits = (tx: Transaction, movement: BankMovement): boolean =>
  tx.amountCents === Math.abs(movement.amountCents) &&
  (tx.type === 'EXPENSE') === (movement.amountCents < 0) &&
  Math.abs(daysBetween(tx.date, movement.date)) <= DATE_TOLERANCE_DAYS;

/** Pairs manual movements with new bank movements. Nothing is deleted: the caller decides what to merge. */
export const matchManual = (movements: BankMovement[], transactions: Transaction[]): MatchResult => {
  const free = transactions.filter(isCandidate);
  const used = new Set<string>();
  const pairs: ManualMatch[] = [];
  const unmatchedMovements: BankMovement[] = [];
  for (const movement of [...movements].sort((a, b) => a.date.localeCompare(b.date))) {
    const best = free
      .filter((tx) => !used.has(tx.id) && fits(tx, movement))
      .sort((a, b) => Math.abs(daysBetween(a.date, movement.date)) - Math.abs(daysBetween(b.date, movement.date)))[0];
    if (best) {
      used.add(best.id);
      pairs.push({ movement, transactionId: best.id });
    } else {
      unmatchedMovements.push(movement);
    }
  }
  const dates = movements.map((movement) => movement.date).sort();
  const [first, last] = [dates[0], dates[dates.length - 1]];
  const unmatchedManual = free.filter((tx) => !used.has(tx.id) && tx.date >= first && tx.date <= last);
  return { pairs, unmatchedMovements, unmatchedManual };
};
