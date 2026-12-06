/** Minimal `.xlsx` reader: first worksheet as rows of text. Enough for bank statements; not a spreadsheet library. */

const END_OF_CENTRAL_DIRECTORY = 0x06054b50;
const CENTRAL_ENTRY = 0x02014b50;
const LOCAL_ENTRY = 0x04034b50;
const STORED = 0;
const DEFLATED = 8;

const decoder = new TextDecoder();

interface ZipEntry {
  method: number;
  compressedSize: number;
  localOffset: number;
}

const readEntries = (bytes: Uint8Array): Map<string, ZipEntry> | null => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let position = bytes.length - 22; position >= Math.max(0, bytes.length - 22 - 0xffff); position--) {
    if (view.getUint32(position, true) === END_OF_CENTRAL_DIRECTORY) {
      end = position;
      break;
    }
  }
  if (end === -1) {
    return null;
  }
  const count = view.getUint16(end + 10, true);
  const entries = new Map<string, ZipEntry>();
  let position = view.getUint32(end + 16, true);
  for (let index = 0; index < count; index++) {
    if (position + 46 > bytes.length || view.getUint32(position, true) !== CENTRAL_ENTRY) {
      return null;
    }
    const nameLength = view.getUint16(position + 28, true);
    const extraLength = view.getUint16(position + 30, true);
    const commentLength = view.getUint16(position + 32, true);
    entries.set(decoder.decode(bytes.subarray(position + 46, position + 46 + nameLength)), {
      method: view.getUint16(position + 10, true),
      compressedSize: view.getUint32(position + 20, true),
      localOffset: view.getUint32(position + 42, true),
    });
    position += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
};

const readText = async (bytes: Uint8Array, entry: ZipEntry): Promise<string | null> => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (entry.localOffset + 30 > bytes.length || view.getUint32(entry.localOffset, true) !== LOCAL_ENTRY) {
    return null;
  }
  const start = entry.localOffset + 30 + view.getUint16(entry.localOffset + 26, true) + view.getUint16(entry.localOffset + 28, true);
  const data = bytes.subarray(start, start + entry.compressedSize);
  if (entry.method === STORED) {
    return decoder.decode(data);
  }
  if (entry.method !== DEFLATED) {
    return null;
  }
  try {
    return await new Response(new Blob([data.slice()]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  } catch {
    return null;
  }
};

const decodeEntities = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity: string) => {
    if (entity[0] === '#') {
      return String.fromCodePoint(entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1)));
    }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[entity.toLowerCase()] ?? '';
  });

/** Text of every `<t>` inside `xml`, joined: a cell can be split in rich text runs. */
const textOf = (xml: string): string => [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map((match) => decodeEntities(match[1])).join('');

const readSharedStrings = (xml: string): string[] => [...xml.matchAll(/<si>(.*?)<\/si>/gs)].map((match) => textOf(match[1]));

const columnIndex = (letters: string): number => [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;

const readRows = (xml: string, shared: string[]): string[][] => {
  const rows: string[][] = [];
  for (const row of xml.matchAll(/<row\b[^>]*\br="(\d+)"[^>]*?(?:\/>|>(.*?)<\/row>)/gs)) {
    const cells: string[] = [];
    for (const cell of (row[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) {
      const ref = /\br="([A-Z]+)\d+"/.exec(cell[1]);
      const kind = /\bt="(\w+)"/.exec(cell[1])?.[1];
      const body = cell[2] ?? '';
      const raw = /<v>([^<]*)<\/v>/.exec(body)?.[1];
      const value = kind === 's' ? (shared[Number(raw)] ?? '') : kind === 'inlineStr' ? textOf(body) : decodeEntities(raw ?? '');
      if (ref && value !== '') {
        const index = columnIndex(ref[1]);
        while (cells.length < index) {
          cells.push('');
        }
        cells[index] = value;
      }
    }
    const rowNumber = Number(row[1]);
    while (rows.length < rowNumber - 1) {
      rows.push([]);
    }
    rows[rowNumber - 1] = cells;
  }
  return rows;
};

/** Rows of the first worksheet as text, blank cells as "" and blank rows as []. Null if it is not a readable `.xlsx`. */
export const readXlsxRows = async (bytes: Uint8Array): Promise<string[][] | null> => {
  const entries = readEntries(bytes);
  const sheetEntry = entries?.get('xl/worksheets/sheet1.xml');
  if (!entries || !sheetEntry) {
    return null;
  }
  const sheetXml = await readText(bytes, sheetEntry);
  const sharedEntry = entries.get('xl/sharedStrings.xml');
  const sharedXml = sharedEntry ? await readText(bytes, sharedEntry) : '';
  return sheetXml === null || sharedXml === null ? null : readRows(sheetXml, readSharedStrings(sharedXml));
};
