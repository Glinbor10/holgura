import { describe, expect, it } from 'vitest';
import { parseSantanderStatement } from '../domain/santanderStatement';
import { readXlsxRows } from './xlsx';

const encoder = new TextEncoder();

const deflate = async (text: string): Promise<Uint8Array> =>
  new Uint8Array(await new Response(new Blob([encoder.encode(text)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());

/** Builds a minimal zip with deflated entries, like the ones banks produce. */
const zip = async (files: Record<string, string>): Promise<Uint8Array> => {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameBytes = encoder.encode(name);
    const data = await deflate(text);
    const local = new Uint8Array(30 + nameBytes.length);
    const view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(8, 8, true);
    view.setUint32(18, data.length, true);
    view.setUint32(22, encoder.encode(text).length, true);
    view.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    const entry = new Uint8Array(46 + nameBytes.length);
    const entryView = new DataView(entry.buffer);
    entryView.setUint32(0, 0x02014b50, true);
    entryView.setUint16(4, 20, true);
    entryView.setUint16(6, 20, true);
    entryView.setUint16(10, 8, true);
    entryView.setUint32(20, data.length, true);
    entryView.setUint32(24, encoder.encode(text).length, true);
    entryView.setUint16(28, nameBytes.length, true);
    entryView.setUint32(42, offset, true);
    entry.set(nameBytes, 46);
    parts.push(local, data);
    central.push(entry);
    offset += local.length + data.length;
  }
  const centralSize = central.reduce((sum, entry) => sum + entry.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, central.length, true);
  endView.setUint16(10, central.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);
  const all = [...parts, ...central, end];
  const bytes = new Uint8Array(all.reduce((sum, part) => sum + part.length, 0));
  all.reduce((position, part) => (bytes.set(part, position), position + part.length), 0);
  return bytes;
};

const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';

const strings = (items: string[]) => `<sst ${NS}>${items.map((item) => `<si><t>${item}</t></si>`).join('')}</sst>`;
const sheet = (rows: string) => `<worksheet ${NS}><sheetData>${rows}</sheetData></worksheet>`;
const workbook = (sheetXml: string, sharedXml: string) => ({
  'xl/sharedStrings.xml': sharedXml,
  'xl/worksheets/sheet1.xml': sheetXml,
});

describe('readXlsxRows', () => {
  it('reads shared strings by column and keeps blank cells as empty text', async () => {
    const file = await zip(
      workbook(
        sheet(
          '<row r="1"><c r="A1" s="0"/><c r="B1"/><c r="C1" t="s"><v>0</v></c></row>' +
            '<row r="3"><c r="A3" t="s"><v>1</v></c><c r="D3" t="s"><v>2</v></c></row>',
        ),
        strings(['Cuenta', 'Movimientos', 'Importe']),
      ),
    );
    expect(await readXlsxRows(file)).toEqual([
      ['', '', 'Cuenta'],
      [],
      ['Movimientos', '', '', 'Importe'],
    ]);
  });

  it('decodes XML entities and joins rich text runs', async () => {
    const file = await zip(
      workbook(
        sheet('<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>'),
        `<sst ${NS}><si><t>PAYPAL *A &amp; B &quot;X&quot;</t></si><si><r><t>Hola </t></r><r><t xml:space="preserve">mundo</t></r></si></sst>`,
      ),
    );
    expect(await readXlsxRows(file)).toEqual([['PAYPAL *A & B "X"', 'Hola mundo']]);
  });

  it('returns null for something that is not a zip', async () => {
    expect(await readXlsxRows(encoder.encode('Fecha;Importe\n01/08/2026;1,00'))).toBeNull();
  });

  it('returns null for a zip without a worksheet', async () => {
    expect(await readXlsxRows(await zip({ 'word/document.xml': '<w/>' }))).toBeNull();
  });

  it('feeds the Santander reader end to end', async () => {
    const texts = [
      'Fecha operación', 'Fecha valor', 'Concepto', 'Importe', 'Saldo', 'Divisa',
      '02/08/2026', 'COMPRA TIENDA &amp; CIA', '-20,00€', '180,00€', 'EUR',
      '01/08/2026', 'BIZUM DE AMIGO', '40,00€', '200,00€',
    ];
    const cell = (ref: string, index: number) => `<c r="${ref}" t="s"><v>${index}</v></c>`;
    const rows =
      '<row r="1"><c r="A1" s="0"/></row>' +
      `<row r="8">${['A', 'B', 'C', 'D', 'E', 'F'].map((col, i) => cell(`${col}8`, i)).join('')}</row>` +
      `<row r="9">${cell('A9', 6)}${cell('B9', 6)}${cell('C9', 7)}${cell('D9', 8)}${cell('E9', 9)}${cell('F9', 10)}</row>` +
      `<row r="10">${cell('A10', 11)}${cell('B10', 11)}${cell('C10', 12)}${cell('D10', 13)}${cell('E10', 14)}${cell('F10', 10)}</row>`;
    const rowsOut = await readXlsxRows(await zip(workbook(sheet(rows), strings(texts))));
    const result = parseSantanderStatement(rowsOut ?? []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.movements.map((m) => m.concept)).toEqual(['BIZUM DE AMIGO', 'COMPRA TIENDA & CIA']);
    expect(result.openingCents).toBe(16000);
    expect(result.chainBreaks).toEqual([]);
  });
});
