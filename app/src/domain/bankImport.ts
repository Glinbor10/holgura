import type { BankMovement } from './santanderStatement';

/** Identity of a bank movement. The balance afterwards tells apart identical charges on the same day. */
export const fingerprint = (movement: BankMovement): string =>
  `${movement.date}|${movement.concept}|${movement.amountCents}|${movement.balanceCents}`;

/** Joins several statements: removes movements that appear in more than one and orders oldest first. */
export const mergeBatches = (batches: BankMovement[][]): BankMovement[] => {
  const seen = new Set<string>();
  return batches
    .flat()
    .filter((movement) => {
      const key = fingerprint(movement);
      return seen.has(key) ? false : (seen.add(key), true);
    })
    .sort((a, b) => a.date.localeCompare(b.date));
};

/** Splits movements into those not stored yet and those already stored. */
export const splitNew = (
  movements: BankMovement[],
  stored: ReadonlySet<string>,
): { fresh: BankMovement[]; duplicates: BankMovement[] } => ({
  fresh: movements.filter((movement) => !stored.has(fingerprint(movement))),
  duplicates: movements.filter((movement) => stored.has(fingerprint(movement))),
});
