import { firstTransactionDate } from '../domain/activity';
import { destinationBalance } from '../domain/balances';
import { fingerprint } from '../domain/bankImport';
import type { ProposedKind } from '../domain/bankClassify';
import type { ManualMatch } from '../domain/bankMatching';
import { monthOf } from '../domain/dates';
import { pendingRecurringExpenses, recurringKey } from '../domain/recurring';
import type { BankMovement } from '../domain/santanderStatement';
import type {
  Allocation,
  Cents,
  DestinationKind,
  IsoDate,
  Month,
  RecurringExpense,
  Transaction,
} from '../domain/types';
import type { AppData } from './appData';

const newId = (): string => crypto.randomUUID();

const withTransaction = (data: AppData, tx: Transaction): AppData => ({ ...data, transactions: [...data.transactions, tx] });

export const addExpense = (
  data: AppData,
  input: { date: IsoDate; amountCents: Cents; categoryId: string; note?: string; recurringId?: string; outsideAccount?: boolean },
): AppData => withTransaction(data, { id: newId(), type: 'EXPENSE', ...input });

export const addIncome = (
  data: AppData,
  input: { date: IsoDate; allocations: Allocation[]; note?: string },
): AppData =>
  withTransaction(data, {
    id: newId(),
    type: 'INCOME',
    date: input.date,
    amountCents: input.allocations.reduce((sum, a) => sum + a.amountCents, 0),
    allocations: input.allocations,
    note: input.note,
  });

export const updateTransaction = (data: AppData, id: string, patch: Partial<Transaction>): AppData => {
  const current = data.transactions.find((tx) => tx.id === id);
  if (!current) {
    throw new Error('NOT_FOUND');
  }
  const updated = { ...current, ...patch };
  return { ...data, transactions: data.transactions.map((tx) => (tx.id === id ? updated : tx)) };
};

export const deleteTransaction = (data: AppData, id: string): AppData => {
  const current = data.transactions.find((tx) => tx.id === id);
  if (!current) {
    throw new Error('NOT_FOUND');
  }
  const skipped = current.recurringId ? [...(data.skippedRecurring ?? []), recurringKey(current.recurringId, monthOf(current.date))] : data.skippedRecurring;
  return { ...data, transactions: data.transactions.filter((tx) => tx.id !== id), skippedRecurring: skipped };
};

/** Creates the recurring expenses that are due by `today` and not generated yet. */
export const generateRecurring = (data: AppData, today: IsoDate): AppData => {
  const skipped = data.skippedRecurring ?? [];
  // A skip only matters while its expense exists and the month is not before the expense's start month.
  const stillMatters = skipped.filter((key) => {
    const item = data.recurring.find((recurring) => recurring.id === key.slice(0, key.lastIndexOf('|')));
    return item !== undefined && key.slice(key.lastIndexOf('|') + 1) >= item.startMonth;
  });
  const generated = new Set([
    ...data.transactions.filter((tx) => tx.recurringId).map((tx) => recurringKey(tx.recurringId!, monthOf(tx.date))),
    ...stillMatters,
  ]);
  const created: Transaction[] = pendingRecurringExpenses(data.recurring, generated, today)
    .map((item) => ({
      id: newId(),
      type: 'EXPENSE',
      date: item.date,
      amountCents: item.amountCents,
      categoryId: item.categoryId,
      recurringId: item.recurringId,
    }));
  const pruned = stillMatters.length !== skipped.length;
  return created.length === 0 && !pruned
    ? data
    : { ...data, transactions: [...data.transactions, ...created], ...(pruned ? { skippedRecurring: stillMatters } : {}) };
};

export const addRecurring = (
  data: AppData,
  input: Pick<RecurringExpense, 'name' | 'amountCents' | 'categoryId' | 'dayOfMonth'>,
  today: IsoDate,
): AppData => ({
  ...data,
  recurring: [...data.recurring, { id: newId(), active: true, startMonth: monthOf(today), ...input }],
});

/** Reactivating a recurring expense restarts it from the current month so no gap is backfilled. */
export const updateRecurring = (
  data: AppData,
  id: string,
  patch: Partial<Omit<RecurringExpense, 'id' | 'startMonth'>>,
  today: IsoDate,
): AppData => ({
  ...data,
  recurring: data.recurring.map((item) => {
    if (item.id !== id) {
      return item;
    }
    const reactivated = patch.active === true && !item.active;
    return { ...item, ...patch, startMonth: reactivated ? monthOf(today) : item.startMonth };
  }),
});

export const deleteRecurring = (data: AppData, id: string): AppData => ({
  ...data,
  recurring: data.recurring.filter((item) => item.id !== id),
});

export const firstMonthWithActivity = (data: AppData): Month | undefined => firstTransactionDate(data.transactions)?.slice(0, 7);

export const addDestination = (data: AppData, input: { name: string; kind: DestinationKind }): AppData => {
  if (input.kind === 'SPENDING' && data.destinations.some((d) => d.kind === 'SPENDING' && !d.archived)) {
    throw new Error('SPENDING_ALREADY_EXISTS');
  }
  return {
    ...data,
    destinations: [...data.destinations, { id: newId(), initialCents: 0, archived: false, ...input }],
  };
};

export const renameDestination = (data: AppData, id: string, name: string): AppData => ({
  ...data,
  destinations: data.destinations.map((d) => (d.id === id ? { ...d, name } : d)),
});

export const archiveDestination = (data: AppData, id: string): AppData => {
  const destination = data.destinations.find((d) => d.id === id);
  if (!destination) {
    throw new Error('NOT_FOUND');
  }
  if (destination.kind === 'SPENDING') {
    throw new Error('CANNOT_ARCHIVE_SPENDING');
  }
  if (destinationBalance(destination, data.transactions) !== 0) {
    throw new Error('DESTINATION_HAS_BALANCE');
  }
  return { ...data, destinations: data.destinations.map((d) => (d.id === id ? { ...d, archived: true } : d)) };
};

export const addCategory = (data: AppData, name: string): AppData => ({
  ...data,
  categories: [...data.categories, { id: newId(), name, archived: false }],
});

export const renameCategory = (data: AppData, id: string, name: string): AppData => ({
  ...data,
  categories: data.categories.map((c) => (c.id === id ? { ...c, name } : c)),
});

export const archiveCategory = (data: AppData, id: string): AppData => ({
  ...data,
  categories: data.categories.map((c) => (c.id === id ? { ...c, archived: true } : c)),
});

/** Sets the savings the user already had when starting to use the app (the savings balance starts from it). */
export const setStartingSavings = (data: AppData, amountCents: Cents): AppData => {
  if (amountCents < 0) {
    throw new Error('NEGATIVE_AMOUNT');
  }
  return {
    ...data,
    destinations: data.destinations.map((d) => (d.kind === 'SAVINGS' && !d.archived ? { ...d, initialCents: amountCents } : d)),
  };
};

const sourceOf = (movement: BankMovement) => ({ bank: 'santander' as const, fingerprint: fingerprint(movement), concept: movement.concept });

const fromBank = (movement: BankMovement, kind: ProposedKind, spendingId: string, savingsId: string | undefined): Transaction => {
  const base = { id: newId(), date: movement.date, amountCents: Math.abs(movement.amountCents), source: sourceOf(movement) };
  if (kind === 'EXPENSE') {
    return { ...base, type: 'EXPENSE' };
  }
  if (kind === 'INCOME') {
    // Whatever the bank received lands in spending; savings moves are separate bank movements.
    return { ...base, type: 'INCOME', allocations: [{ destinationId: spendingId, amountCents: base.amountCents }] };
  }
  if (savingsId === undefined) {
    throw new Error('MISSING_DESTINATIONS');
  }
  return kind === 'TO_SAVINGS'
    ? { ...base, type: 'TRANSFER', fromDestinationId: spendingId, toDestinationId: savingsId }
    : { ...base, type: 'TRANSFER', fromDestinationId: savingsId, toDestinationId: spendingId };
};

/**
 * Applies a bank import in one step: creates the new movements and merges bank data into manual ones.
 * It throws before returning anything when something is wrong, so a failed import leaves the data untouched.
 */
export const importBankMovements = (
  data: AppData,
  input: { create: { movement: BankMovement; kind: ProposedKind }[]; merge: ManualMatch[]; setOpeningCents?: Cents },
): AppData => {
  const spending = data.destinations.find((d) => d.kind === 'SPENDING' && !d.archived);
  const savings = data.destinations.find((d) => d.kind === 'SAVINGS' && !d.archived);
  if (!spending) {
    throw new Error('MISSING_DESTINATIONS');
  }
  const stored = new Set(data.transactions.flatMap((tx) => (tx.source ? [tx.source.fingerprint] : [])));
  const created = input.create
    .filter(({ movement }) => !stored.has(fingerprint(movement)))
    .map(({ movement, kind }) => fromBank(movement, kind, spending.id, savings?.id));
  const merged = new Map(
    input.merge.map(({ movement, transactionId }) => {
      const current = data.transactions.find((tx) => tx.id === transactionId);
      if (!current) {
        throw new Error('NOT_FOUND');
      }
      return [transactionId, { ...current, date: movement.date, source: sourceOf(movement) }] as const;
    }),
  );
  return {
    ...data,
    destinations:
      input.setOpeningCents === undefined
        ? data.destinations
        : data.destinations.map((d) => (d.id === spending.id ? { ...d, initialCents: input.setOpeningCents! } : d)),
    transactions: [...data.transactions.map((tx) => merged.get(tx.id) ?? tx), ...created],
  };
};
