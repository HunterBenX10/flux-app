import type { Transaction } from "./seed";

export interface Recurring {
  name: string;
  category: string;
  amount: number;
  lastDate: string;
  nextDate: string;
  /** The amount before the most recent change, if it changed. */
  previousAmount: number | null;
  /** When the current amount was first charged. */
  changedOn: string | null;
}

export interface Forecast {
  month: string;
  daysLeft: number;
  spent: number;
  billsLeft: number;
  everydayLeft: number;
  total: number;
  usualIncome: number;
}

export interface Insight {
  id: string;
  tone: "GOOD" | "WARNING" | "INFO";
  title: string;
  detail: string;
  category: string | null;
}

const DAY = 86_400_000;
const round = (n: number) => Math.round(n * 100) / 100;
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);
const daysInMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
export const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};
const usd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
const usdExact = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
const sum = (txs: Transaction[]) => txs.reduce((s, t) => s + t.amount, 0);
const expenses = (txs: Transaction[]) => txs.filter((t) => t.type === "EXPENSE");
const keyOf = (t: Transaction) => t.description.trim().toLowerCase();

/** Bills charged about once a month for a steady amount, and still active. */
export function findRecurring(all: Transaction[], today: string): Recurring[] {
  const groups = new Map<string, Transaction[]>();
  for (const t of expenses(all)) {
    if (t.date > today) continue;
    const list = groups.get(keyOf(t)) ?? [];
    list.push(t);
    groups.set(keyOf(t), list);
  }

  const found: Recurring[] = [];
  for (const list of groups.values()) {
    if (list.length < 3) continue;
    list.sort((a, b) => (a.date < b.date ? -1 : 1));
    const monthly = list.every((t, i) => {
      if (!i) return true;
      const gap = (time(t.date) - time(list[i - 1].date)) / DAY;
      const change = Math.abs(t.amount - list[i - 1].amount) / list[i - 1].amount;
      return gap >= 25 && gap <= 36 && change <= 0.25;
    });
    const last = list[list.length - 1];
    if (!monthly || (time(today) - time(last.date)) / DAY > 40) continue;

    // Bills due on the 31st land earlier in short months, so use the latest day seen.
    const day = Math.max(...list.slice(-3).map((t) => Number(t.date.slice(8))));
    const next = shiftMonth(last.date.slice(0, 7), 1);
    const nextDate = `${next}-${String(Math.min(day, daysInMonth(next))).padStart(2, "0")}`;
    let since = list.length - 1;
    while (since > 0 && list[since - 1].amount === last.amount) since--;
    found.push({
      name: last.description,
      category: last.category,
      amount: last.amount,
      lastDate: last.date,
      nextDate,
      previousAmount: since > 0 ? list[since - 1].amount : null,
      changedOn: since > 0 ? list[since].date : null,
    });
  }
  return found.sort((a, b) => (a.nextDate < b.nextDate ? -1 : 1));
}

/** The full months before `month` that have data, newest first, at most three. */
function usualMonths(all: Transaction[], month: string) {
  return [1, 2, 3].map((n) => shiftMonth(month, -n)).filter((m) => all.some((t) => t.date.startsWith(m)));
}

/** Spent so far, plus bills still due, plus everyday spending at the recent daily rate. */
export function forecastMonth(all: Transaction[], today: string): Forecast | null {
  const month = today.slice(0, 7);
  const past = usualMonths(all, month);
  if (!past.length) return null;

  const bills = findRecurring(all, today);
  const billNames = new Set(bills.map((b) => b.name.trim().toLowerCase()));
  const daysLeft = daysInMonth(month) - Number(today.slice(8));
  const spent = sum(expenses(all).filter((t) => t.date.startsWith(month)));
  const billsLeft = bills
    .filter((b) => b.nextDate.startsWith(month) && !b.lastDate.startsWith(month))
    .reduce((s, b) => s + b.amount, 0);
  const everyday = expenses(all).filter((t) => past.includes(t.date.slice(0, 7)) && !billNames.has(keyOf(t)));
  const perDay = sum(everyday) / past.reduce((s, m) => s + daysInMonth(m), 0);
  const everydayLeft = perDay * daysLeft;
  const usualIncome = sum(all.filter((t) => t.type === "INCOME" && past.includes(t.date.slice(0, 7)))) / past.length;

  return {
    month,
    daysLeft,
    spent: round(spent),
    billsLeft: round(billsLeft),
    everydayLeft: round(everydayLeft),
    total: round(spent + billsLeft + everydayLeft),
    usualIncome: round(usualIncome),
  };
}

export function findInsights(all: Transaction[], month: string, today: string): Insight[] {
  const running = today.startsWith(month);
  const current = all.filter((t) => t.date.startsWith(month));
  const past = usualMonths(all, month);
  const insights: Insight[] = [];
  const bills = findRecurring(all, today);

  for (const b of bills) {
    if (!b.previousAmount || !b.changedOn?.startsWith(month)) continue;
    const up = b.amount > b.previousAmount;
    insights.push({
      id: `price-${b.name}`,
      tone: up ? "WARNING" : "GOOD",
      title: `${b.name} ${up ? "went up" : "dropped"} ${usdExact(Math.abs(b.amount - b.previousAmount))} a month`,
      detail: `It was ${usdExact(b.previousAmount)} and is now ${usdExact(b.amount)}. That's ${usd(Math.abs(b.amount - b.previousAmount) * 12)} a year.`,
      category: null,
    });
  }

  if (past.length) {
    const categories = new Set(expenses(all).map((t) => t.category));
    const changes = [...categories].map((category) => {
      const now = sum(expenses(current).filter((t) => t.category === category));
      const usual =
        sum(expenses(all).filter((t) => t.category === category && past.includes(t.date.slice(0, 7)))) / past.length;
      return { category, now, usual, diff: now - usual };
    });
    const big = (c: { usual: number; diff: number }) => Math.abs(c.diff) >= 50 && Math.abs(c.diff) >= c.usual * 0.3;
    const basis = past.length === 1 ? "the month before" : `the ${past.length === 2 ? "two" : "three"} months before`;

    for (const c of changes.filter((c) => c.diff > 0 && big(c)).sort((a, b) => b.diff - a.diff).slice(0, 2)) {
      insights.push({
        id: `up-${c.category}`,
        tone: "WARNING",
        title: `${c.category} is ${usd(c.diff)} above usual`,
        detail: `${usd(c.now)} this month${running ? " so far" : ""}, against an average of ${usd(c.usual)} in ${basis}.`,
        category: c.category,
      });
    }
    // A month in progress is always "below usual", so only judge finished ones.
    const down = running ? undefined : changes.filter((c) => c.diff < 0 && big(c)).sort((a, b) => a.diff - b.diff)[0];
    if (down) {
      insights.push({
        id: `down-${down.category}`,
        tone: "GOOD",
        title: `${down.category} is ${usd(-down.diff)} below usual`,
        detail: `${usd(down.now)} this month, against an average of ${usd(down.usual)} in ${basis}.`,
        category: down.category,
      });
    }
  }

  const billNames = new Set(bills.map((b) => b.name.trim().toLowerCase()));
  const largest = expenses(current)
    .filter((t) => !billNames.has(keyOf(t)))
    .sort((a, b) => b.amount - a.amount)[0];
  if (largest) {
    insights.push({
      id: "largest",
      tone: "INFO",
      title: `Largest purchase: ${largest.description}, ${usd(largest.amount)}`,
      detail: `That's ${Math.round((largest.amount / sum(expenses(current))) * 100)}% of everything spent this month${running ? " so far" : ""}.`,
      category: largest.category,
    });
  }
  return insights;
}
