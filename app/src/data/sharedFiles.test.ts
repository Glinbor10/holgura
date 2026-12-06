import { describe, expect, it } from 'vitest';
import { fileFromBase64 } from './sharedFiles';

describe('fileFromBase64', () => {
  it('rebuilds the shared file with its name and exact bytes', async () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255, 80, 75]);
    const base64 = btoa(String.fromCharCode(...bytes));
    const file = fileFromBase64('TransactionExcelFile.xlsx', base64);
    expect(file.name).toBe('TransactionExcelFile.xlsx');
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(bytes);
  });

  it('accepts an empty file', async () => {
    expect((await fileFromBase64('vacio.xlsx', '').arrayBuffer()).byteLength).toBe(0);
  });
});
