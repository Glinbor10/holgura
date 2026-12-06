import { lastDayOfMonth } from './dates';
import type { Cents, Destination, Month, Transaction } from './types';

/** Running balance of a destination; it never resets between months. */
export const destinationBalance = (destination: Destination, transactions: Transaction[]): Cents =>
  transactions.reduce((balance, tx) => {
    if (tx.outsideAccount) {
      // Cash and the like never touched the bank account, so the balance must not move.
      return balance;
    }
    if (tx.type === 'INCOME') {
      const received = (tx.allocations ?? [])
        .filter((allocation) => allocation.destinationId === destination.id)
        .reduce((sum, allocation) => sum + allocation.amountCents, 0);
      return balance + received;
    }
    if (tx.type === 'EXPENSE') {
      return destination.kind === 'SPENDING' ? balance - tx.amountCents : balance;
    }
    const into = tx.toDestinationId === destination.id ? tx.amountCents : 0;
    const out = tx.fromDestinationId === destination.id ? tx.amountCents : 0;
    return balance + into - out;
  }, destination.initialCents);

/** What is left to spend right now: the balance of the spending destinations, which matches the bank. */
export const spendingBalance = (destinations: Destination[], transactions: Transaction[]): Cents =>
  destinations
    .filter((destination) => destination.kind === 'SPENDING')
    .reduce((sum, destination) => sum + destinationBalance(destination, transactions), 0);

/** The spending balance at the end of each day of the month; index 0 is day 1. */
export const spendingBalanceByDay = (month: Month, destinations: Destination[], transactions: Transaction[]): Cents[] =>
  Array.from({ length: Number(lastDayOfMonth(month).slice(8)) }, (_, index) => {
    const day = `${month}-${String(index + 1).padStart(2, '0')}`;
    return spendingBalance(
      destinations,
      transactions.filter((tx) => tx.date <= day),
    );
  });
