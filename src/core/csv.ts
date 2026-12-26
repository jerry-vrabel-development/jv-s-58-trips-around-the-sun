/** A small CSV reader: quoted fields, doubled quotes, `#` comment lines and blank lines. */
export interface CsvRow {
  /** 1-based line in the file, so an error can point at it. */
  line: number;
  fields: string[];
}

function splitLine(text: string, line: number): string[] {
  const fields: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text.charAt(i);
    if (quoted) {
      if (char !== '"') field += char;
      else if (text.charAt(i + 1) === '"') {
        field += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"' && field === '') quoted = true;
    else if (char === ',') {
      fields.push(field);
      field = '';
    } else field += char;
  }
  if (quoted) throw new Error(`line ${String(line)}: a quote is never closed`);
  fields.push(field);
  return fields.map((value) => value.trim());
}

export function parseCsv(text: string, header: readonly string[], optional = 0): CsvRow[] {
  const rows = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((raw, index) => ({ raw, line: index + 1 }))
    .filter(({ raw }) => raw.trim() !== '' && !raw.startsWith('#'))
    .map(({ raw, line }) => ({ line, fields: splitLine(raw, line) }));
  const [first, ...body] = rows;
  if (first?.fields.join(',') !== header.join(',')) {
    throw new Error(`the header must be "${header.join(',')}"`);
  }
  for (const row of body) {
    // The last `optional` columns can be left off a line.
    if (row.fields.length < header.length && row.fields.length >= header.length - optional) {
      row.fields.push(...Array<string>(header.length - row.fields.length).fill(''));
    }
    if (row.fields.length !== header.length) {
      throw new Error(
        `line ${String(row.line)}: expected ${String(header.length)} columns, found ${String(row.fields.length)} (does the text have a comma that needs "quotes"?)`,
      );
    }
  }
  return body;
}
