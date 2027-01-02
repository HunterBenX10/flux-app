import { GraphQLError } from "graphql";
import { guessCategory } from "../categorize";
import { INCOME_CATEGORIES } from "../format";
import { findInsights, findRecurring, forecastMonth } from "./analysis";
import type { Data, GoalInput, Repo, TxInput } from "./repo";
import { CATEGORIES, type Transaction } from "./seed";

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

  type Viewer {
    name: String!
    email: String!
  }

  type Query {
    "The signed-in person, or null in the demo"
    viewer: Viewer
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
    "Returns the category. A limit of zero removes the budget."
    setBudget(category: String!, limit: Float!): String!
    resetDemo: Boolean!
  }
`;

export interface Ctx {
  repo: Repo;
  /** Null for someone using the demo. */
  viewer: { name: string; email: string } | null;
  resetDemo: () => void;
}

const round = (n: number) => Math.round(n * 100) / 100;
const inMonth = (t: Transaction, month?: string | null) => !month || t.date.startsWith(month);

const MAX_IMPORT = 2000;
const MAX_TRANSACTIONS = 10_000;
const FULL = "You've reached the limit of 10,000 transactions";

function checkDate(date: string) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date)
    throw new GraphQLError("Date must be a real date, as YYYY-MM-DD");
}

function cleanGoal(input: GoalInput): GoalInput {
  const name = input.name.trim().slice(0, 60);
  if (!name) throw new GraphQLError("Name is required");
  if (!(round(input.target) > 0) || input.target > 10_000_000) throw new GraphQLError("Target must be above zero");
  if (!(input.saved >= 0) || input.saved > 10_000_000) throw new GraphQLError("Saved can't be below zero");
  if (input.targetDate) checkDate(input.targetDate);
  return { name, target: round(input.target), saved: round(input.saved), targetDate: input.targetDate || null };
}

const sameTx = (t: TxInput) => [t.date, t.type, t.amount.toFixed(2), t.description.toLowerCase()].join("|");

function cleanInput(input: TxInput): TxInput {
  checkDate(input.date);
  if (!(round(input.amount) > 0) || input.amount > 1_000_000) throw new GraphQLError("Amount must be between $0.01 and $1,000,000");
  const description = input.description.trim().slice(0, 80);
  if (!description) throw new GraphQLError("Description is required");
  return { date: input.date, description, amount: round(input.amount), type: input.type, category: input.category.slice(0, 40) };
}

function spentBy(store: Data, month: string) {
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
    viewer: (_: unknown, __: unknown, { viewer }: Ctx) => viewer,
    months: async (_: unknown, __: unknown, { repo }: Ctx) => {
      const set = new Set((await repo.load()).transactions.map((t) => t.date.slice(0, 7)));
      return [...set].sort();
    },
    categories: () => [...CATEGORIES],
    transactions: async (
      _: unknown,
      args: { month?: string; category?: string; search?: string; limit: number; offset: number },
      { repo }: Ctx,
    ) => {
      const q = args.search?.trim().toLowerCase();
      const filtered = (await repo.load()).transactions.filter(
        (t) =>
          inMonth(t, args.month) &&
          (!args.category || t.category === args.category) &&
          (!q || t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)),
      );
      const limit = Math.min(Math.max(args.limit, 1), 100);
      return { items: filtered.slice(args.offset, args.offset + limit), total: filtered.length };
    },
    budgets: async (_: unknown, { month }: { month: string }, { repo }: Ctx) => {
      const store = await repo.load();
      const spent = spentBy(store, month);
      return store.budgets.map((b) => ({ ...b, spent: round(spent.get(b.category)?.total ?? 0) }));
    },
    monthlySummary: async (_: unknown, __: unknown, { repo }: Ctx) => {
      const map = new Map<string, { income: number; expenses: number }>();
      for (const t of (await repo.load()).transactions) {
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
    categoryBreakdown: async (_: unknown, { month }: { month: string }, { repo }: Ctx) => {
      const spent = spentBy(await repo.load(), month);
      return [...spent.entries()]
        .map(([category, v]) => ({ category, total: round(v.total), count: v.count }))
        .sort((a, b) => b.total - a.total);
    },
    insights: async (_: unknown, { month, today }: { month: string; today: string }, { repo }: Ctx) =>
      findInsights((await repo.load()).transactions, month, today),
    recurringBills: async (_: unknown, { today }: { today: string }, { repo }: Ctx) =>
      findRecurring((await repo.load()).transactions, today),
    forecast: async (_: unknown, { today }: { today: string }, { repo }: Ctx) =>
      forecastMonth((await repo.load()).transactions, today),
    goals: async (_: unknown, __: unknown, { repo }: Ctx) => (await repo.load()).goals,
    previousPeriod: async (_: unknown, { month, today }: { month: string; today: string }, { repo }: Ctx) => {
      const [y, m] = month.split("-").map(Number);
      if (!y || !m) throw new GraphQLError("Month must be YYYY-MM");
      const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
      const throughDay = today.startsWith(month) ? Number(today.slice(8, 10)) : null;
      const txs = (await repo.load()).transactions.filter((t) => t.date.startsWith(prev));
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
    importTransactions: async (_: unknown, { input }: { input: TxInput[] }, { repo }: Ctx) => {
      if (input.length > MAX_IMPORT) throw new GraphQLError(`Import up to ${MAX_IMPORT} transactions at a time`);
      const { transactions } = await repo.load();
      if (transactions.length + input.length > MAX_TRANSACTIONS) throw new GraphQLError(FULL);
      const clean = input.map(cleanInput); // check every row before adding any

      // Count matches, so two identical coffees in one file both count but a repeat import adds nothing.
      const existing = new Map<string, number>();
      const learned = new Map<string, string>();
      for (const t of transactions) {
        existing.set(sameTx(t), (existing.get(sameTx(t)) ?? 0) + 1);
        learned.set(`${t.type}|${t.description.toLowerCase()}`, t.category);
      }
      const fresh: TxInput[] = [];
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
        fresh.push({ ...t, category });
      }
      await repo.addTransactions(fresh);
      const latest = fresh.reduce((max, t) => (t.date > max ? t.date : max), "");
      return { added: fresh.length, duplicates: clean.length - fresh.length, latestMonth: latest ? latest.slice(0, 7) : null };
    },
    addTransaction: async (_: unknown, { input }: { input: TxInput }, { repo }: Ctx) => {
      const clean = cleanInput(input);
      if ((await repo.load()).transactions.length >= MAX_TRANSACTIONS) throw new GraphQLError(FULL);
      return (await repo.addTransactions([clean]))[0];
    },
    updateTransaction: async (_: unknown, { id, input }: { id: string; input: TxInput }, { repo }: Ctx) => {
      const tx = await repo.updateTransaction(id, cleanInput(input));
      if (!tx) throw new GraphQLError("Transaction not found");
      return tx;
    },
    deleteTransaction: async (_: unknown, { id }: { id: string }, { repo }: Ctx) => {
      if (!(await repo.deleteTransaction(id))) throw new GraphQLError("Transaction not found");
      return id;
    },
    setBudget: async (_: unknown, { category, limit }: { category: string; limit: number }, { repo }: Ctx) => {
      if (!(CATEGORIES as readonly string[]).includes(category)) throw new GraphQLError("Unknown category");
      if (!(limit >= 0) || limit > 1_000_000) throw new GraphQLError("Limit must be between $0 and $1,000,000");
      await repo.setBudget(category, round(limit));
      return category;
    },
    addGoal: async (_: unknown, { input }: { input: GoalInput }, { repo }: Ctx) => {
      const clean = cleanGoal(input);
      if ((await repo.load()).goals.length >= 50) throw new GraphQLError("You can have up to 50 goals");
      return repo.addGoal(clean);
    },
    updateGoal: async (_: unknown, { id, input }: { id: string; input: GoalInput }, { repo }: Ctx) => {
      const goal = await repo.updateGoal(id, cleanGoal(input));
      if (!goal) throw new GraphQLError("Goal not found");
      return goal;
    },
    deleteGoal: async (_: unknown, { id }: { id: string }, { repo }: Ctx) => {
      if (!(await repo.deleteGoal(id))) throw new GraphQLError("Goal not found");
      return id;
    },
    resetDemo: (_: unknown, __: unknown, { viewer, resetDemo }: Ctx) => {
      if (viewer) throw new GraphQLError("Only the demo can be reset");
      resetDemo();
      return true;
    },
  },
};
