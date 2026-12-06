import { parseSantanderStatement, type BankMovement } from '../domain/santanderStatement';
import { readXlsxRows } from './xlsx';

export interface LoadedStatements {
  batches: BankMovement[][];
  holder: string | undefined;
}

const FILE_ERRORS = {
  NOT_SANTANDER: 'no parece un extracto de Santander',
  INVALID_ROW: 'tiene filas que no se pueden leer',
  NOT_XLSX: 'no se puede abrir como Excel (.xlsx)',
};

/** Reads a batch of statements. One bad file rejects the whole batch: nothing is imported from a half-read set. */
export const readStatementFiles = async (files: File[]): Promise<{ loaded: LoadedStatements | null; problems: string[] }> => {
  if (files.length === 0) {
    return { loaded: null, problems: [] };
  }
  const problems: string[] = [];
  const batches: BankMovement[][] = [];
  let holder: string | undefined;
  for (const file of files) {
    const rows = await readXlsxRows(new Uint8Array(await file.arrayBuffer()));
    const result = parseSantanderStatement(rows ?? []);
    if (rows === null) {
      problems.push(`${file.name}: ${FILE_ERRORS.NOT_XLSX}`);
    } else if (!result.ok) {
      problems.push(`${file.name}: ${FILE_ERRORS[result.error]}`);
    } else {
      batches.push(result.movements);
      holder ??= result.holder;
    }
  }
  return { loaded: problems.length === 0 ? { batches, holder } : null, problems };
};
