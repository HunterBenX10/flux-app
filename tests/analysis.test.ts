import assert from "node:assert/strict";
import { test } from "node:test";
import { findInsights, findRecurring, forecastMonth } from "../lib/graphql/analysis.ts";
import type { Transaction } from "../lib/graphql/seed.ts";

let id = 0;
const tx = (date: string, description: string, amount: number, category = "Other", type: Transaction["type"] = "EXPENSE") =>
  ({ id: String(++id), date, description, amount, type, category }) as Transaction;

const months = ["2026-09", "2026-10", "2026-11", "2026-12"];
const base = [
  ...months.map((m) => tx(`${m}-08`, "Netflix", m === "2026-12" ? 18 : 15, "Entertainment")),
  ...months.map((m) => tx(`${m}-01`, "Rent", 1000, "Housing")),
  ...months.map((m) => tx(`${m}-01`, "Paycheck", 3000, "Salary", "INCOME")),
  ...months.flatMap((m) => [tx(`${m}-03`, "Cafe", 10, "Dining"), tx(`${m}-20`, "Cafe", 30, "Dining")]),
];

test("finds steady monthly bills and their price changes", () => {
  const found = findRecurring(base, "2027-01-02");
  assert.deepEqual(found.map((f) => f.name).sort(), ["Netflix", "Rent"]);
  const netflix = found.find((f) => f.name === "Netflix")!;
  assert.equal(netflix.nextDate, "2027-01-08");
  assert.equal(netflix.previousAmount, 15);
  assert.equal(netflix.changedOn, "2026-12-08");
});

test("drops cancelled bills and handles month ends", () => {
  assert.equal(findRecurring(base, "2027-03-01").length, 0);
  const gym = [tx("2026-11-30", "Gym", 20), tx("2026-12-31", "Gym", 20), tx("2027-01-31", "Gym", 20)];
  assert.equal(findRecurring(gym, "2027-02-01")[0].nextDate, "2027-02-28");
});

test("forecast adds bills still due and everyday spending", () => {
  const f = forecastMonth([...base, tx("2027-01-01", "Rent", 1000, "Housing")], "2027-01-02")!;
  assert.equal(f.spent, 1000);
  assert.equal(f.billsLeft, 18); // Rent is already paid
  assert.equal(f.daysLeft, 29);
  assert.equal(f.everydayLeft, Math.round(((40 * 3) / 92) * 29 * 100) / 100);
  assert.equal(f.total, Math.round((f.spent + f.billsLeft + f.everydayLeft) * 100) / 100);
  assert.equal(f.usualIncome, 3000);
  assert.equal(forecastMonth([], "2027-01-02"), null);
});

test("insights compare with usual spending, but don't praise an unfinished month", () => {
  const withTrip = [...base, tx("2026-12-15", "Airline", 400, "Travel")];
  const dec = findInsights(withTrip, "2026-12", "2027-01-02").map((i) => i.id);
  assert.ok(dec.includes("up-Travel") && dec.includes("price-Netflix") && dec.includes("largest"));
  const jan = findInsights(withTrip, "2027-01", "2027-01-02");
  assert.ok(jan.every((i) => !i.id.startsWith("down-")));
  assert.deepEqual(findInsights([], "2027-01", "2027-01-02"), []);
});
