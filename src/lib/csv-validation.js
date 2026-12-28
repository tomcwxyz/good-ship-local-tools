// Analyse parsed arrays, not header-keyed objects: duplicate headers and uneven
// records must remain observable. Values stay strings and are never exported.
export const CSV_VALIDATION_LIMITS = Object.freeze({ bytes: 8 * 1024 * 1024, records: 50_000, columns: 250, details: 200 });

const empty = value => String(value ?? '').trim() === '';
const formulaLike = value => {
  const s = String(value ?? '');
  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s.trim())) return false;
  return /^[\t\r\n]/.test(s) || /^[=+\-@]/.test(s.trimStart());
};

export function dropSyntheticFinalRecord(rows, text) {
  // Papa emits an extra [''] after an unquoted terminal line break. A genuine
  // blank record before the terminal break remains in the input.
  if (/(?:\r\n|\r|\n)$/.test(text) && rows.at(-1)?.length === 1 && rows.at(-1)[0] === '') return rows.slice(0, -1);
  return rows;
}

export function validateCsvRecords(rows, { hasHeader = true, requiredColumns = [], parseErrors = [] } = {}) {
  if (!Array.isArray(rows) || rows.length > CSV_VALIDATION_LIMITS.records + (hasHeader ? 1 : 0)) throw new Error('Choose at most 50,000 data records.');
  if (rows.some(row => row.length > CSV_VALIDATION_LIMITS.columns)) throw new Error('Choose at most 250 columns.');
  const header = hasHeader && rows.length ? rows[0] : null;
  const width = rows[0]?.length || 0;
  const columns = Array.from({ length: width }, (_, i) => header?.[i] || `Column ${i + 1}`);
  const required = [...new Set(requiredColumns)].filter(i => Number.isInteger(i) && i >= 0 && i < width);
  const counts = { parse: 0, header: 0, width: 0, blank: 0, duplicates: 0, missing: 0, required: 0, formula: 0 };
  const details = [];
  const flag = (kind, record, column, message) => {
    counts[kind]++;
    if (details.length < CSV_VALIDATION_LIMITS.details) details.push({ kind, record, column, message });
  };
  for (const error of parseErrors) {
    const row = Number.isInteger(error.row) ? error.row + 1 : null;
    // Never copy parser-supplied messages or raw content into the report.
    flag('parse', row, null, error.code === 'MissingQuotes' ? 'Quoted field is not closed.' :
      error.code === 'InvalidQuotes' ? 'Invalid quoted field.' : 'CSV parser reported a problem.');
  }
  if (!rows.length || (rows.length === 1 && rows[0].every(empty))) flag('parse', null, null, 'No non-blank records found.');
  if (header) {
    const seenHeaders = new Map();
    header.forEach((value, index) => {
      const key = String(value ?? '').trim().toLowerCase();
      if (!key) flag('header', 1, index + 1, 'Blank column heading.');
      else if (seenHeaders.has(key)) flag('header', 1, index + 1, `Heading duplicates column ${seenHeaders.get(key)} (ignoring case and surrounding whitespace).`);
      else seenHeaders.set(key, index + 1);
      if (formulaLike(value)) flag('formula', 1, index + 1, 'Possible spreadsheet formula in a heading.');
    });
  }
  const seenRows = new Map();
  const offset = hasHeader ? 1 : 0;
  let dataRecords = 0;
  for (let i = offset; i < rows.length; i++) {
    const row = rows[i], record = i + 1;
    dataRecords++;
    const blank = row.every(empty);
    if (row.length !== width) flag('width', record, null, `Expected ${width} fields; found ${row.length}.`);
    if (blank) flag('blank', record, null, 'All fields are blank.');
    else {
      const key = JSON.stringify(row);
      if (seenRows.has(key)) flag('duplicates', record, null, `Exact duplicate of record ${seenRows.get(key)}.`);
      else seenRows.set(key, record);
    }
    for (let col = 0; col < width; col++) {
      if (empty(row[col])) flag('missing', record, col + 1, col >= row.length ? 'Field is missing.' : 'Field is blank.');
    }
    for (const col of required) {
      if (empty(row[col])) flag('required', record, col + 1, 'Required field is blank or missing.');
    }
    row.forEach((value, col) => { if (formulaLike(value)) flag('formula', record, col + 1, 'Possible spreadsheet formula. Review before opening in a spreadsheet.'); });
  }
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  return { dataRecords, columns, counts, details, total, truncated: total > details.length, requiredColumns: required.map(i => i + 1) };
}

export function csvValidationReport(result, { hasHeader, encoding, delimiter }) {
  return {
    version: 1, recordNumbering: 'Logical CSV records, starting at 1; header included when present.',
    hasHeader, encoding, delimiter, dataRecords: result.dataRecords, columnCount: result.columns.length,
    requiredColumns: result.requiredColumns, counts: result.counts, total: result.total,
    details: result.details, detailsTruncated: result.truncated,
    warning: 'Findings are review signals, not proof that a file is safe or correct. Counts may overlap.',
  };
}
