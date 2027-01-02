import { GraphQLError } from "graphql";
import { CATEGORIES, monthKey, seedStore, type Store, type Transaction } from "./seed";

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

  type Query {
    months: [String!]!
    categories: [String!]!
    transactions(month: String, category: String, search: String, limit: Int = 25, offset: Int = 0): TransactionPage!
    budgets(month: String!): [Budget!]!
    monthlySummary: [MonthSummary!]!
    categoryBreakdown(month: String!): [CategoryTotal!]!
    "The month before. If month is still running on the given day, only the same number of days is counted."
    previousPeriod(month: String!, today: String!): PreviousPeriod
  }

  input NewTransaction {
    date: String!
    description: String!
    amount: Float!
    type: TransactionType!
    category: String!
  }

  type Mutation {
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

function cleanInput(input: TxInput): TxInput {
  const parsed = new Date(`${input.date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== input.date)
    throw new GraphQLError("Date must be a real date, as YYYY-MM-DD");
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
    addTransaction: (_: unknown, { input }: { input: TxInput }, { sessionId }: Ctx) => {
      const clean = cleanInput(input);
      const store = getStore(sessionId);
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
