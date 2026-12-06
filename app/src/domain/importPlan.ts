import { classifyMovement, type ProposedKind } from './bankClassify';
import { matchManual, type ManualMatch } from './bankMatching';
import { mergeBatches, splitNew } from './bankImport';
import { monthOf } from './dates';
import { findChainBreaks, type BankMovement } from './santanderStatement';
import type { Cents, IsoDate, Month, MonthClosing, Transaction } from './types';

export interface ImportPlan {
  /** New movements to create, each with the kind the importer proposes. */
  create: { movement: BankMovement; kind: ProposedKind }[];
  /** Manual movements that look like a bank movement: merged, not duplicated. */
  merge: ManualMatch[];
  /** Movements that were already imported. */
  duplicates: BankMovement[];
  /** Manual movements in the imported range with no bank counterpart. Never touched by the import. */
  unmatchedManual: Transaction[];
  /** Indexes (in the joined, oldest-first list) where the bank balance does not follow: a file is probably missing. */
  chainBreaks: number[];
  /** Dates of the movements where the chain breaks, to tell the user where to look. */
  chainBreakDates: IsoDate[];
  /** Balance before the oldest movement; undefined when there is nothing to import. */
  openingCents: Cents | undefined;
  /** Bank balance after the newest movement. */
  lastBalanceCents: Cents | undefined;
  /** True when the app has no movements yet, so the opening balance can seed the spending balance. */
  firstImport: boolean;
  /** Closed months the import would touch: they have to be reopened first. */
  blockedMonths: Month[];
}

const storedFingerprints = (transactions: Transaction[]): Set<string> =>
  new Set(transactions.flatMap((tx) => (tx.source ? [tx.source.fingerprint] : [])));

export const buildImportPlan = (
  batches: BankMovement[][],
  holder: string | undefined,
  data: { transactions: Transaction[]; closings: MonthClosing[] },
): ImportPlan => {
  const joined = mergeBatches(batches);
  const { fresh, duplicates } = splitNew(joined, storedFingerprints(data.transactions));
  const { pairs, unmatchedMovements, unmatchedManual } = matchManual(fresh, data.transactions);
  const closedMonths = new Set(data.closings.map((closing) => closing.month));
  const touched = new Set(fresh.map((movement) => monthOf(movement.date)));
  const first = joined[0];
  const chainBreaks = findChainBreaks(joined);
  return {
    create: unmatchedMovements.map((movement) => ({ movement, kind: classifyMovement(movement, holder) })),
    merge: pairs,
    duplicates,
    unmatchedManual,
    chainBreaks,
    chainBreakDates: chainBreaks.map((index) => joined[index].date),
    openingCents: first ? first.balanceCents - first.amountCents : undefined,
    lastBalanceCents: joined[joined.length - 1]?.balanceCents,
    firstImport: data.transactions.length === 0,
    blockedMonths: [...touched].filter((month) => closedMonths.has(month)).sort(),
  };
};

