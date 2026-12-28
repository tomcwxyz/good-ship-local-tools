// Build an explicit rectangular table. Papa.unparse's implicit headers only
// inspect the first row, which can silently omit columns appearing later.
export function csvTable(data) {
  const rows = Array.isArray(data) ? data : [data];
  if (!rows.length) return { fields:[], data:[] };
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
  const cell = value => value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : value;
  if (rows.some(row => !record(row))) return { fields:['value'], data:rows.map(row => [cell(row)]) };
  const fields = [...new Set(rows.flatMap(row => Object.keys(row)))];
  if (!fields.length) throw new Error('There are no named columns to convert to CSV.');
  return {
    fields,
    data:rows.map(row => fields.map(key => Object.hasOwn(row, key) ? cell(row[key]) : '')),
  };
}
