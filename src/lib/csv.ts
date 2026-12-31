export const UTF8_BOM = "\uFEFF";

const FORMULA_INJECTION_PREFIX_RE = /^[=+\-@\t\r]/;

export type CsvDelimiter = ";" | ",";

export type ParsedCsvRow = {
  /** 1-based data row index (excluding the header row). */
  rowNumber: number;
  fields: string[];
};

export type ParsedCsv = {
  delimiter: CsvDelimiter;
  headers: string[];
  rows: ParsedCsvRow[];
};

/**
 * Neutralizes CSV formula injection for spreadsheet apps (Excel / LibreOffice / Sheets).
 * Any cell beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` is prefixed with `'`.
 */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  return FORMULA_INJECTION_PREFIX_RE.test(str) ? `'${str}` : str;
}

function escapeCsvField(value: string, delimiter: CsvDelimiter): string {
  const mustQuote =
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r");
  if (!mustQuote) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

/**
 * Serializes headers and rows to CSV (`;` default, CRLF, optional UTF-8 BOM, formula-safe).
 */
export function serializeCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>,
  opts: { delimiter?: CsvDelimiter; bom?: boolean } = {},
): string {
  const delimiter = opts.delimiter ?? ";";
  const bom = opts.bom ?? true;
  const headerLine = headers
    .map((h) => escapeCsvField(sanitizeCsvCell(h), delimiter))
    .join(delimiter);
  const bodyLines = rows.map((row) =>
    row.map((cell) => escapeCsvField(sanitizeCsvCell(cell), delimiter)).join(delimiter),
  );
  const csv = [headerLine, ...bodyLines].join("\r\n");
  return bom ? `${UTF8_BOM}${csv}` : csv;
}

/** Detects whether the header line uses `;` or `,` outside quotes. */
export function detectCsvDelimiter(rawText: string): CsvDelimiter {
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
  let inQuotes = false;
  let semicolons = 0;
  let commas = 0;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes && (ch === "\r" || ch === "\n")) {
      break;
    }
    if (!inQuotes) {
      if (ch === ";") semicolons += 1;
      else if (ch === ",") commas += 1;
    }
  }

  if (semicolons === 0 && commas > 0) return ",";
  return semicolons >= commas ? ";" : ",";
}

/**
 * Parses CSV supporting optional UTF-8 BOM, auto-detected `;` or `,` delimiter on the
 * header line, quoted values with escaped `""`, and embedded newlines inside quotes.
 */
export function parseCsv(rawText: string): ParsedCsv {
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
  const delimiter = detectCsvDelimiter(text);

  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      // Only treat opening quote when at field start (RFC 4180); otherwise literal.
      if (field.length === 0) {
        inQuotes = true;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === delimiter) {
      row.push(field);
      field = "";
      continue;
    }

    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") {
        i += 1;
      }
      row.push(field);
      records.push(row);
      row = [];
      field = "";
      continue;
    }

    field += ch;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    records.push(row);
  }

  const nonEmptyRecords = records.filter((r) => r.some((cell) => cell.trim().length > 0));
  if (nonEmptyRecords.length === 0) {
    return { delimiter, headers: [], rows: [] };
  }

  const headers = nonEmptyRecords[0].map((h) => h.trim());
  const rows: ParsedCsvRow[] = nonEmptyRecords.slice(1).map((fields, idx) => ({
    rowNumber: idx + 1,
    fields: fields.map((f) => f.trim()),
  }));

  return { delimiter, headers, rows };
}
