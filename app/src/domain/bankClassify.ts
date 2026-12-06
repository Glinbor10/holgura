import type { BankMovement } from './santanderStatement';

/** What the importer proposes a bank movement to be; the user can change it before confirming. */
export type ProposedKind = 'EXPENSE' | 'INCOME' | 'TO_SAVINGS' | 'FROM_SAVINGS';

const words = (text: string): string[] =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** A transfer that names every word of the holder's name moves money between the holder's own accounts. */
const isOwnTransfer = (concept: string, holder: string | undefined): boolean => {
  const conceptWords = new Set(words(concept));
  const holderWords = words(holder ?? '');
  return holderWords.length > 0 && conceptWords.has('transferencia') && holderWords.every((word) => conceptWords.has(word));
};

export const classifyMovement = (movement: BankMovement, holder: string | undefined): ProposedKind => {
  const own = isOwnTransfer(movement.concept, holder);
  if (movement.amountCents < 0) {
    return own ? 'TO_SAVINGS' : 'EXPENSE';
  }
  return own ? 'FROM_SAVINGS' : 'INCOME';
};
