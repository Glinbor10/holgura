export type Cents = number;
/** ISO local date, e.g. "2026-11-28". */
export type IsoDate = string;
/** Calendar month, e.g. "2026-11". */
export type Month = string;

export type DestinationKind = 'SPENDING' | 'SAVINGS';

export interface Destination {
  id: string;
  name: string;
  kind: DestinationKind;
  initialCents: Cents;
  archived: boolean;
}

export interface Category {
  id: string;
  name: string;
  archived: boolean;
}

export interface Allocation {
  destinationId: string;
  amountCents: Cents;
}

/** Where an imported movement comes from. The original concept is never edited. */
export interface TransactionSource {
  bank: 'santander';
  fingerprint: string;
  concept: string;
}

export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';

export interface Transaction {
  id: string;
  type: TransactionType;
  date: IsoDate;
  amountCents: Cents;
  categoryId?: string;
  note?: string;
  /** INCOME only: how the income is split between destinations. */
  allocations?: Allocation[];
  /** TRANSFER only. */
  fromDestinationId?: string;
  toDestinationId?: string;
  /** EXPENSE generated from a recurring expense. */
  recurringId?: string;
  /** Set when the movement was imported from a bank statement. */
  source?: TransactionSource;
  /** Paid outside the bank account (e.g. cash): never matched with the bank nor counted in the account balance. */
  outsideAccount?: boolean;
}

export interface RecurringExpense {
  id: string;
  name: string;
  amountCents: Cents;
  categoryId: string;
  dayOfMonth: number;
  active: boolean;
  /** First month for which expenses are generated. */
  startMonth: Month;
}
