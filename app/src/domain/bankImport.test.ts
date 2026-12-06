import { describe, expect, it } from 'vitest';
import { fingerprint, mergeBatches, splitNew } from './bankImport';
import type { BankMovement } from './santanderStatement';

const move = (date: string, concept: string, amountCents: number, balanceCents: number): BankMovement => ({
  date,
  concept,
  amountCents,
  balanceCents,
});

const A = move('2026-08-01', 'BIZUM DE AMIGO', 4000, 24000);
const B = move('2026-08-02', 'COMPRA TIENDA', -2000, 22000);
const C = move('2026-08-02', 'COMPRA TIENDA', -2000, 20000);
const D = move('2026-08-03', 'TRANSFERENCIA DE EMPRESA SL', 150000, 170000);

describe('fingerprint', () => {
  it('tells apart two identical charges that left a different balance', () => {
    expect(fingerprint(B)).not.toBe(fingerprint(C));
  });

  it('is the same for the same movement read from two files', () => {
    expect(fingerprint({ ...B })).toBe(fingerprint(B));
  });
});

describe('mergeBatches', () => {
  it('drops movements that appear in two overlapping files', () => {
    const merged = mergeBatches([[A, B, C], [C, D]]);
    expect(merged).toEqual([A, B, C, D]);
  });

  it('orders the result oldest first even if files are given newest first', () => {
    expect(mergeBatches([[D], [A, B, C]])).toEqual([A, B, C, D]);
  });

  it('keeps both identical charges of the same day', () => {
    expect(mergeBatches([[B, C]])).toHaveLength(2);
  });
});

describe('splitNew', () => {
  it('separates movements already stored from new ones', () => {
    const stored = new Set([fingerprint(A), fingerprint(B)]);
    expect(splitNew([A, B, C, D], stored)).toEqual({ fresh: [C, D], duplicates: [A, B] });
  });

  it('treats everything as new when nothing is stored', () => {
    expect(splitNew([A, B], new Set())).toEqual({ fresh: [A, B], duplicates: [] });
  });
});
