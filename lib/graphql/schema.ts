import { GraphQLError } from "graphql";
import { guessCategory } from "../categorize";
import { INCOME_CATEGORIES } from "../format";
import { findInsights, findRecurring, forecastMonth } from "./analysis";
import { CATEGORIES, monthKey, seedStore, type Goal, type Store, type Transaction } from "./seed";

export const typeDefs = /* GraphQL */ `
  enum TransactionType {
    EXPENSE
    INCOME
  }

  type Transaction {
    id: ID!
    date: String!
    description: String!
    amount: Float!
    type: TransactionType!
    category: String!
  }

  type Budget {
    id: ID!
    category: String!
    limit: Float!
    "Amount spent in this category during the requested month"
    spent: Float!
  }

  type MonthSummary {
    month: String!
    income: Float!
    expenses: Float!
    net: Float!
  }

  type CategoryTotal {
    category: String!
    total: Float!
    count: Int!
  }

  type PreviousPeriod {
    month: String!
    income: Float!
    expenses: Float!
    "Set when only the first days of the month are counted"
    throughDay: Int
  }

  type TransactionPage {
    items: [Transaction!]!
    total: Int!
  }

  "A bill charged about once a month for a steady amount"
  type RecurringBill {
    name: String!
    category: String!
    amount: Float!
    lastDate: String!
    nextDate: String!
    previousAmount: Float
    changedOn: String
  }

  "Expected spending for the month in progress"
  type Forecast {
    month: String!
    daysLeft: Int!
    spent: Float!
    billsLeft: Float!
    everydayLeft: Float!
    total: Float!
    usualIncome: Float!
  }

  enum InsightTone {
    GOOD
    WARNING
    INFO
  }

  type Insight {
    id: ID!
    tone: InsightTone!
    title: String!
    detail: String!
    category: String
  }

  type Goal {
    id: ID!
    name: String!
    target: Float!
    saved: Float!
    targetDate: String
  }

  type ImportResult {
    added: Int!
    duplicates: Int!
    "The month of the newest transaction added"
    latestMonth: String
  }

  type Query {
    months: [String!]!
    categories: [String!]!
    transactions(month: String, category: String, search: String, limit: Int = 25, offset: Int = 0): TransactionPage!
    budgets(month: String!): [Budget!]!
    monthlySummary: [MonthSummary!]!
    categoryBreakdown(month: String!): [CategoryTotal!]!
    "The month before. If month is still running on the given day, only the same number of days is counted."
    previousPeriod(month: String!, today: String!): PreviousPeriod
    insights(month: String!, today: String!): [Insight!]!
    recurringBills(today: String!): [RecurringBill!]!
    forecast(today: String!): Forecast
    goals: [Goal!]!
  }

  input NewTransaction {
    date: String!
    description: String!
    amount: Float!
    type: TransactionType!
    category: String!
  }

  input GoalInput {
    name: String!
    target: Float!
    saved: Float!
    targetDate: String
  }

  type Mutation {
    "Adds many transactions at once, skipping ones already there. An empty category is guessed."
    importTransactions(input: [NewTransaction!]!): ImportResult!
    addGoal(input: GoalInput!): Goal!
    updateGoal(id: ID!, input: GoalInput!): Goal!
    deleteGoal(id: ID!): ID!
    addTransaction(input: NewTransaction!): Transaction!
    updateTransaction(id: ID!, input: NewTransaction!): Transaction!
    deleteTransaction(id: ID!): ID!
    setBudget(category: String!, limit: Float!): Budget!
    resetDemo: Boolean!
  }
`;

// One isolated store per visitor session so recruiters can add/delete data
// without affecting each other. Lives in memory; resets on cold start.
const sessions = new Map<string, { store: Store; touched: number }>();
const MAX_SESSIONS = 500;

export function getStore(sessionId: string): Store {
  const existing = sessions.get(sessionId);
  if (existing) {
    existing.touched = Date.now();
    return existing.store;
  }
  if (sessions.size >= MAX_SESSIONS) {
    const oldest = [...sessions.entries()].sort((a, b) => a[1].touched - b[1].touched)[0];
    if (oldest) sessions.delete(oldest[0]);
  }
  const store = seedStore();
  sessions.set(sessionId, { store, touched: Date.now() });
  return store;
}

export interface Ctx {
  sessionId: string;
}

const round = (n: number) => Math.round(n * 100) / 100;
const inMonth = (t: Transaction, month?: string | null) => !month || t.date.startsWith(month);

type TxInput = Omit<Transaction, "id">;

const MAX_IMPORT = 2000;
const MAX_TRANSACTIONS = 10_000;

function checkDate(date: string) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date)
    throw new GraphQLError("Date must be a real date, as YYYY-MM-DD");
}

function cleanGoal(input: Omit<Goal, "id">): Omit<Goal, "id"> {
  const name = input.name.trim().slice(0, 60);
  if (!name) throw new GraphQLError("Name is required");
  if (!(input.target > 0) || input.target > 10_000_000) throw new GraphQLError("Target must be above zero");
  if (!(input.saved >= 0) || input.saved > 10_000_000) throw new GraphQLError("Saved can't be below zero");
  if (input.targetDate) checkDate(input.targetDate);
  return { name, target: round(input.target), saved: round(input.saved), targetDate: input.targetDate || null };
}

const sameTx = (t: TxInput) => [t.date, t.type, t.amount.toFixed(2), t.description.toLowerCase()].join("|");

function cleanInput(input: TxInput): TxInput {
  checkDate(input.date);
  if (!(input.amount > 0) || input.amount > 1_000_000) throw new GraphQLError("Amount must be between $0.01 and $1,000,000");
  const description = input.description.trim().slice(0, 80);
  if (!description) throw new GraphQLError("Description is required");
  return { date: input.date, description, amount: round(input.amount), type: input.type, category: input.category.slice(0, 40) };
}

const sortNewestFirst = (store: Store) =>
  store.transactions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : Number(b.id) - Number(a.id)));

function spentBy(store: Store, month: string) {
  const map = new Map<string, { total: number; count: number }>();
  for (const t of store.transactions) {
    if (t.type !== "EXPENSE" || !inMonth(t, month)) continue;
    const cur = map.get(t.category) ?? { total: 0, count: 0 };
    cur.total += t.amount;
    cur.count += 1;
    map.set(t.category, cur);
  }
  return map;
}

export const resolvers = {
  Query: {
    months: (_: unknown, __: unknown, { sessionId }: Ctx) => {
      const set = new Set(getStore(sessionId).transactions.map((t) => t.date.slice(0, 7)));
      return [...set].sort();
    },
    categories: () => [...CATEGORIES],
    transactions: (
      _: unknown,
      args: { month?: string; category?: string; search?: string; limit: number; offset: number },
      { sessionId }: Ctx,
    ) => {
      const q = args.search?.trim().toLowerCase();
      const filtered = getStore(sessionId).transactions.filter(
        (t) =>
          inMonth(t, args.month) &&
          (!args.category || t.category === args.category) &&
          (!q || t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)),
      );
      const limit = Math.min(Math.max(args.limit, 1), 100);
      return { items: filtered.slice(args.offset, args.offset + limit), total: filtered.length };
    },
    budgets: (_: unknown, { month }: { month: string }, { sessionId }: Ctx) => {
      const store = getStore(sessionId);
      const spent = spentBy(store, month);
      return store.budgets.map((b) => ({ ...b, spent: round(spent.get(b.category)?.total ?? 0) }));
    },
    monthlySummary: (_: unknown, __: unknown, { sessionId }: Ctx) => {
      const map = new Map<string, { income: number; expenses: number }>();
      for (const t of getStore(sessionId).transactions) {
        const m = t.date.slice(0, 7);
        const cur = map.get(m) ?? { income: 0, expenses: 0 };
        if (t.type === "INCOME") cur.income += t.amount;
        else cur.expenses += t.amount;
        map.set(m, cur);
      }
      return [...map.entries()]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([month, v]) => ({
          month,
          income: round(v.income),
          expenses: round(v.expenses),
          net: round(v.income - v.expenses),
        }));
    },
    categoryBreakdown: (_: unknown, { month }: { month: string }, { sessionId }: Ctx) => {
      const spent = spentBy(getStore(sessionId), month);
      return [...spent.entries()]
        .map(([category, v]) => ({ category, total: round(v.total), count: v.count }))
        .sort((a, b) => b.total - a.total);
    },
    insights: (_: unknown, { month, today }: { month: string; today: string }, { sessionId }: Ctx) =>
      findInsights(getStore(sessionId).transactions, month, today),
    recurringBills: (_: unknown, { today }: { today: string }, { sessionId }: Ctx) =>
      findRecurring(getStore(sessionId).transactions, today),
    forecast: (_: unknown, { today }: { today: string }, { sessionId }: Ctx) =>
      forecastMonth(getStore(sessionId).transactions, today),
    goals: (_: unknown, __: unknown, { sessionId }: Ctx) => getStore(sessionId).goals,
    previousPeriod: (_: unknown, { month, today }: { month: string; today: string }, { sessionId }: Ctx) => {
      const [y, m] = month.split("-").map(Number);
      if (!y || !m) throw new GraphQLError("Month must be YYYY-MM");
      const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
      const throughDay = today.startsWith(month) ? Number(today.slice(8, 10)) : null;
      const txs = getStore(sessionId).transactions.filter((t) => t.date.startsWith(prev));
      if (!txs.length) return null;
      let income = 0;
      let expenses = 0;
      for (const t of txs) {
        if (throughDay && Number(t.date.slice(8, 10)) > throughDay) continue;
        if (t.type === "INCOME") income += t.amount;
        else expenses += t.amount;
      }
      return { month: prev, income: round(income), expenses: round(expenses), throughDay };
    },
  },
  Mutation: {
    importTransactions: (_: unknown, { input }: { input: TxInput[] }, { sessionId }: Ctx) => {
      const store = getStore(sessionId);
      if (input.length > MAX_IMPORT) throw new GraphQLError(`Import up to ${MAX_IMPORT} transactions at a time`);
      if (store.transactions.length + input.length > MAX_TRANSACTIONS) throw new GraphQLError("This demo account is full");
      const clean = input.map(cleanInput); // check every row before adding any

      // Count matches, so two identical coffees in one file both count but a repeat import adds nothing.
      const existing = new Map<string, number>();
      const learned = new Map<string, string>();
      for (const t of store.transactions) {
        existing.set(sameTx(t), (existing.get(sameTx(t)) ?? 0) + 1);
        learned.set(`${t.type}|${t.description.toLowerCase()}`, t.category);
      }
      let added = 0;
      let latest = "";
      for (const t of clean) {
        const matches = existing.get(sameTx(t)) ?? 0;
        if (matches) {
          existing.set(sameTx(t), matches - 1);
          continue;
        }
        const allowed: readonly string[] = t.type === "INCOME" ? INCOME_CATEGORIES : CATEGORIES;
        const category =
          allowed.find((c) => c.toLowerCase() === t.category.trim().toLowerCase()) ??
          learned.get(`${t.type}|${t.description.toLowerCase()}`) ??
          guessCategory(t.description, t.type);
        store.transactions.push({ id: String(store.nextId++), ...t, category });
        added++;
        if (t.date > latest) latest = t.date;
      }
      sortNewestFirst(store);
      return { added, duplicates: clean.length - added, latestMonth: latest ? latest.slice(0, 7) : null };
    },
    addGoal: (_: unknown, { input }: { input: Omit<Goal, "id"> }, { sessionId }: Ctx) => {
      const store = getStore(sessionId);
      if (store.goals.length >= 50) throw new GraphQLError("You can have up to 50 goals");
      const goal: Goal = { id: `g${store.nextId++}`, ...cleanGoal(input) };
      store.goals.push(goal);
      return goal;
    },
    updateGoal: (_: unknown, { id, input }: { id: string; input: Omit<Goal, "id"> }, { sessionId }: Ctx) => {
      const goal = getStore(sessionId).goals.find((g) => g.id === id);
      if (!goal) throw new GraphQLError("Goal not found");
      return Object.assign(goal, cleanGoal(input));
    },
    deleteGoal: (_: unknown, { id }: { id: string }, { sessionId }: Ctx) => {
      const store = getStore(sessionId);
      if (!store.goals.some((g) => g.id === id)) throw new GraphQLError("Goal not found");
      store.goals = store.goals.filter((g) => g.id !== id);
      return id;
    },
    addTransaction: (_: unknown, { input }: { input: TxInput }, { sessionId }: Ctx) => {
      const clean = cleanInput(input);
      const store = getStore(sessionId);
      if (store.transactions.length >= MAX_TRANSACTIONS) throw new GraphQLError("This demo account is full");
      const tx: Transaction = { id: String(store.nextId++), ...clean };
      store.transactions.push(tx);
      sortNewestFirst(store);
      return tx;
    },
    updateTransaction: (_: unknown, { id, input }: { id: string; input: TxInput }, { sessionId }: Ctx) => {
      const clean = cleanInput(input);
      const store = getStore(sessionId);
      const tx = store.transactions.find((t) => t.id === id);
      if (!tx) throw new GraphQLError("Transaction not found");
      Object.assign(tx, clean);
      sortNewestFirst(store);
      return tx;
    },
    deleteTransaction: (_: unknown, { id }: { id: string }, { sessionId }: Ctx) => {
      const store = getStore(sessionId);
      const idx = store.transactions.findIndex((t) => t.id === id);
      if (idx === -1) throw new GraphQLError("Transaction not found");
      store.transactions.splice(idx, 1);
      return id;
    },
    setBudget: (_: unknown, { category, limit }: { category: string; limit: number }, { sessionId }: Ctx) => {
      if (!(limit >= 0) || limit > 1_000_000) throw new GraphQLError("Limit must be a positive number");
      const store = getStore(sessionId);
      let b = store.budgets.find((x) => x.category === category);
      if (!b) {
        b = { id: `b${store.budgets.length + 1}`, category, limit };
        store.budgets.push(b);
      }
      b.limit = round(limit);
      const month = monthKey(new Date());
      return { ...b, spent: round(spentBy(store, month).get(category)?.total ?? 0) };
    },
    resetDemo: (_: unknown, __: unknown, { sessionId }: Ctx) => {
      sessions.delete(sessionId);
      getStore(sessionId);
      return true;
    },
  },
};
