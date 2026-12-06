import { describe, expect, it } from 'vitest';
import { classifyMovement } from './bankClassify';
import type { BankMovement } from './santanderStatement';

const move = (concept: string, amountCents: number): BankMovement => ({ date: '2026-08-01', concept, amountCents, balanceCents: 0 });
const HOLDER = 'GARCIA LOPEZ ANA';

describe('classifyMovement', () => {
  it('proposes an expense for money going out', () => {
    expect(classifyMovement(move('COMPRA TIENDA, TARJETA 0000', -2000), HOLDER)).toBe('EXPENSE');
  });

  it('proposes an income for money coming in', () => {
    expect(classifyMovement(move('TRANSFERENCIA DE EMPRESA SL, .', 150000), HOLDER)).toBe('INCOME');
  });

  it('proposes a transfer to savings for an outgoing transfer to the holder', () => {
    const concept = 'TRANSFERENCIA INMEDIATA A FAVOR DE Ana Garcia Lopez CONCEPTO ahorro agosto';
    expect(classifyMovement(move(concept, -100000), HOLDER)).toBe('TO_SAVINGS');
  });

  it('proposes a transfer from savings for an incoming transfer from the holder', () => {
    const concept = 'TRANSFERENCIA INMEDIATA DE ANA GARCIA LOPEZ, CONCEPTO devolucion';
    expect(classifyMovement(move(concept, 23880), HOLDER)).toBe('FROM_SAVINGS');
  });

  it('ignores case and accents when recognising the holder', () => {
    expect(classifyMovement(move('TRANSFERENCIA A FAVOR DE ANA GARCÍA LÓPEZ', -500), HOLDER)).toBe('TO_SAVINGS');
  });

  it('does not take someone with a shared surname for the holder', () => {
    expect(classifyMovement(move('TRANSFERENCIA A FAVOR DE Pedro Garcia Lopez', -500), HOLDER)).toBe('EXPENSE');
  });

  it('does not treat a Bizum that names the holder as an own transfer', () => {
    expect(classifyMovement(move('BIZUM A FAVOR DE Ana Garcia Lopez CONCEPTO: Sin concepto', -500), HOLDER)).toBe('EXPENSE');
  });

  it('cannot recognise own transfers without a known holder', () => {
    expect(classifyMovement(move('TRANSFERENCIA A FAVOR DE Ana Garcia Lopez', -500), undefined)).toBe('EXPENSE');
  });
});
