import assert from "node:assert/strict";
import { test } from "node:test";
import { guessCategory } from "../lib/categorize.ts";
import { guessColumns, parseAmount, parseCsv, toCsv, toTransactions, type CsvRow } from "../lib/csv.ts";

const read = (text: string, positiveIsSpending = false) => {
  const [header, ...body] = parseCsv(text);
  return toTransactions(body, guessColumns(header), positiveIsSpending);
};

test("export and import round-trip, including awkward text", () => {
  const rows: CsvRow[] = [
    { date: "2026-12-01", description: 'Joe\'s "Best", Pizza', amount: 12.5, type: "EXPENSE", category: "Dining" },
    { date: "2026-12-02", description: "=SUM(A1)", amount: 1, type: "EXPENSE", category: "Other" },
    { date: "2026-12-03", description: "Paycheck", amount: 2650, type: "INCOME", category: "Salary" },
  ];
  assert.ok(toCsv(rows).includes("'=SUM(A1)"));
  assert.deepEqual(read(toCsv(rows)), { rows, skipped: 0 });
});

test("reads bank formats", () => {
  const signed = read('\uFEFFPosting Date,Description,Amount\n12/31/2026,"STORE, INC","-1,234.50"\n12/30/2026,REFUND,5.00\n\n');
  assert.deepEqual(signed.rows.map((r) => [r.date, r.amount, r.type]), [["2026-12-31", 1234.5, "EXPENSE"], ["2026-12-30", 5, "INCOME"]]);
  const split = read("Date;Details;Debit;Credit\r\n31/12/2026;Shop;10.00;\r\n01/12/2026;Pay;;99.00\r\n");
  assert.deepEqual(split.rows.map((r) => [r.date, r.amount, r.type]), [["2026-12-31", 10, "EXPENSE"], ["2026-12-01", 99, "INCOME"]]);
  assert.equal(read("Date,Description,Amount\n2026-12-01,Card,20", true).rows[0].type, "EXPENSE");
});

test("counts unreadable rows instead of guessing", () => {
  const r = read("Date,Description,Amount\n2026-02-31,Bad date,5\n2026-02-01,,5\n2026-02-01,No amount,\n2026-02-01,Fine,-5");
  assert.equal(r.skipped, 3);
  assert.equal(r.rows.length, 1);
  assert.equal(parseAmount("($5.25)"), -5.25);
});

test("guesses categories", () => {
  assert.equal(guessCategory("UBER EATS 8005928996", "EXPENSE"), "Dining");
  assert.equal(guessCategory("UBER TRIP", "EXPENSE"), "Transport");
  assert.equal(guessCategory("Zzyzx LLC", "EXPENSE"), "Other");
  assert.equal(guessCategory("ACME PAYROLL", "INCOME"), "Salary");
});
