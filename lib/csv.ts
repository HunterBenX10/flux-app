export interface CsvRow {
  date: string;
  description: string;
  amount: number;
  type: "EXPENSE" | "INCOME";
  category: string;
}

export interface Columns {
  date: number;
  description: number;
  amount: number;
  /** Some banks split money out and money in into two columns. */
  debit: number;
  credit: number;
  type: number;
  category: number;
}

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.slice(0, src.search(/\r|\n|$/));
  const delimiter = [",", ";", "\t"].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    row = [];
    cell = "";
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') cell += src[++i];
      else quoted = false;
    } else if (c === '"' && !cell.trim()) {
      cell = "";
      quoted = true;
    } else if (c === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (c === "\n" || c === "\r") endRow();
    else cell += c;
  }
  endRow();
  return rows;
}

export function guessColumns(header: string[]): Columns {
  const find = (...patterns: RegExp[]) => {
    for (const p of patterns) {
      const i = header.findIndex((h) => p.test(h));
      if (i >= 0) return i;
    }
    return -1;
  };
  return {
    date: find(/^(transaction |trans\.? )?date$/i, /date/i),
    description: find(/^description$/i, /description|merchant|payee|memo|details|^name$/i),
    amount: find(/^amount$/i, /amount|^value$/i),
    debit: find(/debit|withdrawal|money out|paid out/i),
    credit: find(/^credit|deposit|money in|paid in/i),
    type: find(/^(transaction )?type$/i),
    category: find(/^category$/i),
  };
}

export function parseAmount(raw: string | undefined) {
  if (!raw) return NaN;
  const negative = /^\s*\(.*\)\s*$/.test(raw) || /[-−]/.test(raw);
  const digits = raw.replace(/[^\d.]/g, "");
  return digits ? Number(digits) * (negative ? -1 : 1) : NaN;
}

function parseDate(raw: string, dayFirst: boolean) {
  const iso = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  const other = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/);
  let y: number, m: number, d: number;
  if (iso) [y, m, d] = iso.slice(1).map(Number);
  else if (other) {
    const [a, b, year] = other.slice(1).map(Number);
    [d, m] = dayFirst ? [a, b] : [b, a];
    y = year < 100 ? 2000 + year : year;
  } else return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : null;
}

/** Turn parsed CSV rows into transactions. Rows that can't be read are counted, not guessed at. */
export function toTransactions(body: string[][], columns: Columns, positiveIsSpending: boolean) {
  const dayFirst = body.some((r) => Number(r[columns.date]?.match(/^(\d{1,2})[-/.]\d{1,2}[-/.]\d{2,4}/)?.[1]) > 12);
  const rows: CsvRow[] = [];
  let skipped = 0;
  for (const r of body) {
    const date = parseDate(r[columns.date] ?? "", dayFirst);
    // Exports put an apostrophe before text a spreadsheet would run as a formula.
    const description = (r[columns.description] ?? "").replace(/^'(?=[=+\-@])/, "").slice(0, 80);
    let signed: number; // below zero means money out
    if (columns.amount >= 0) {
      signed = parseAmount(r[columns.amount]);
      const type = r[columns.type] ?? "";
      if (/expense|debit|money out/i.test(type)) signed = -Math.abs(signed);
      else if (/income|credit|money in/i.test(type)) signed = Math.abs(signed);
      else if (positiveIsSpending) signed = -signed;
    } else {
      const debit = Math.abs(parseAmount(r[columns.debit]) || 0);
      signed = debit ? -debit : Math.abs(parseAmount(r[columns.credit]) || 0);
    }
    if (!date || !description || !signed || Math.abs(signed) > 1_000_000) {
      skipped++;
      continue;
    }
    rows.push({
      date,
      description,
      amount: Math.round(Math.abs(signed) * 100) / 100,
      type: signed < 0 ? "EXPENSE" : "INCOME",
      category: r[columns.category] ?? "",
    });
  }
  return { rows, skipped };
}

export function toCsv(rows: CsvRow[]) {
  const cell = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const lines = rows.map((r) =>
    [r.date, cell(r.description), r.type === "INCOME" ? "Income" : "Expense", cell(r.category), r.amount.toFixed(2)].join(","),
  );
  return ["Date,Description,Type,Category,Amount", ...lines].join("\r\n") + "\r\n";
}
