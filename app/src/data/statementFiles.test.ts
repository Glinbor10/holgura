import { describe, expect, it } from 'vitest';
import { readStatementFiles } from './statementFiles';

describe('readStatementFiles', () => {
  it('has nothing to show for no files', async () => {
    expect(await readStatementFiles([])).toEqual({ loaded: null, problems: [] });
  });

  it('rejects the whole batch when one file is not an Excel file, naming it', async () => {
    const result = await readStatementFiles([new File(['esto no es un excel'], 'malo.xlsx')]);
    expect(result.loaded).toBeNull();
    expect(result.problems).toEqual(['malo.xlsx: no se puede abrir como Excel (.xlsx)']);
  });
});
