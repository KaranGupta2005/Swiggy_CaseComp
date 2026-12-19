/**
 * Spreadsheet-safe CSV cell escaping (prevents formula injection in Excel/Sheets).
 * Prefixes values starting with =, +, -, @, tab, or carriage return with a single quote.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsvRow(values: Array<string | number | boolean | null | undefined>): string {
  return values.map(escapeCsvCell).join(",");
}

