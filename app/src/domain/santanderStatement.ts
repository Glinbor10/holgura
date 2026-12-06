import type { Cents, IsoDate } from './types';

export interface BankMovement {
  /** Operation date (not the value date). */
  date: IsoDate;
  /** Original bank concept, untouched. */
  concept: string;
  amountCents: Cents;
  /** Account balance right after this movement. */
  balanceCents: Cents;
}

export type StatementError = 'NOT_SANTANDER' | 'INVALID_ROW';

export type StatementResult =
  | {
      ok: true;
      /** Oldest first; movements of one day keep the bank's order. */
      movements: BankMovement[];
      /** Balance before the oldest movement. */
      openingCents: Cents;
      /** Indexes in `movements` whose balance does not follow from the previous one. */
      chainBreaks: number[];
      /** Account holder as written in the file header, when present. */
      holder?: string;
    }
  | { ok: false; error: StatementError };

const HEADER = ['Fecha operación', 'Fecha valor', 'Concepto', 'Importe', 'Saldo', 'Divisa'];
const AMOUNT_PATTERN = /^(-?)(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})€$/;
const DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/** "-1.000,00€" into signed cents. Null if it is not a Spanish formatted euro amount. */
export const parseSantanderAmount = (text: string): Cents | null => {
  const match = AMOUNT_PATTERN.exec(text.trim());
  if (!match) {
    return null;
  }
  const cents = Number(match[2].replaceAll('.', '')) * 100 + Number(match[3]);
  return match[1] === '-' ? -cents : cents;
};

/** "31/08/2026" into "2026-08-31". Null for other shapes and for dates that do not exist. */
export const parseSantanderDate = (text: string): IsoDate | null => {
  const match = DATE_PATTERN.exec(text.trim());
  if (!match) {
    return null;
  }
  const [, day, month, year] = match;
  const real = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const exists = real.getUTCFullYear() === Number(year) && real.getUTCMonth() === Number(month) - 1 && real.getUTCDate() === Number(day);
  return exists ? `${year}-${month}-${day}` : null;
};

const isHeader = (row: string[]): boolean => HEADER.every((name, index) => row[index]?.trim() === name);

const parseRow = (row: string[]): BankMovement | null => {
  const date = parseSantanderDate(row[0] ?? '');
  const amountCents = parseSantanderAmount(row[3] ?? '');
  const balanceCents = parseSantanderAmount(row[4] ?? '');
  if (date === null || amountCents === null || balanceCents === null || row[5]?.trim() !== 'EUR') {
    return null;
  }
  return { date, concept: (row[2] ?? '').trim(), amountCents, balanceCents };
};

/** Indexes whose balance is not the previous balance plus their amount. `movements` must be oldest first. */
export const findChainBreaks = (movements: BankMovement[]): number[] =>
  movements.flatMap((movement, index) =>
    index > 0 && movements[index - 1].balanceCents + movement.amountCents !== movement.balanceCents ? [index] : [],
  );

const readHolder = (preamble: string[][]): string | undefined => {
  const label = preamble.findIndex((row) => row[2]?.trim() === 'Titular');
  return label === -1 ? undefined : preamble[label + 1]?.[2]?.trim() || undefined;
};

/** Reads the rows of a Santander account statement sheet (already extracted as text cells). */
export const parseSantanderStatement = (rows: string[][]): StatementResult => {
  const headerIndex = rows.findIndex(isHeader);
  if (headerIndex === -1) {
    return { ok: false, error: 'NOT_SANTANDER' };
  }
  const parsed = rows
    .slice(headerIndex + 1)
    .filter((row) => row.some((cell) => cell.trim() !== ''))
    .map(parseRow);
  if (parsed.some((movement) => movement === null)) {
    return { ok: false, error: 'INVALID_ROW' };
  }
  // The file lists the newest movement first.
  const movements = (parsed as BankMovement[]).reverse();
  const oldest = movements[0];
  return {
    ok: true,
    movements,
    openingCents: oldest ? oldest.balanceCents - oldest.amountCents : 0,
    chainBreaks: findChainBreaks(movements),
    holder: readHolder(rows.slice(0, headerIndex)),
  };
};
