import type { Pool } from "pg";
import { seedStore, type Goal, type Store, type Transaction } from "./seed";

export type TxInput = Omit<Transaction, "id">;
export type GoalInput = Omit<Goal, "id">;
export type Data = Pick<Store, "transactions" | "budgets" | "goals">;

/** Where one person's data lives. Values are already validated when they get here. */
export interface Repo {
  /** Everything they have, newest transactions first. */
  load(): Promise<Data>;
  addTransactions(input: TxInput[]): Promise<Transaction[]>;
  updateTransaction(id: string, input: TxInput): Promise<Transaction | null>;
  deleteTransaction(id: string): Promise<boolean>;
  /** A limit of zero removes the budget. */
  setBudget(category: string, limit: number): Promise<void>;
  addGoal(input: GoalInput): Promise<Goal>;
  updateGoal(id: string, input: GoalInput): Promise<Goal | null>;
  deleteGoal(id: string): Promise<boolean>;
}

/* ------------------------------- Demo ------------------------------- */

// One isolated store per visitor, so people trying the demo don't affect each
// other. Lives in memory; resets on cold start.
const sessions = new Map<string, { store: Store; touched: number }>();
const MAX_SESSIONS = 500;

function getStore(sessionId: string): Store {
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

export const resetDemo = (sessionId: string) => sessions.delete(sessionId);

const sortNewestFirst = (store: Store) =>
  store.transactions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : Number(b.id) - Number(a.id)));

export function demoRepo(sessionId: string): Repo {
  const store = () => getStore(sessionId);
  return {
    load: async () => store(),
    addTransactions: async (input) => {
      const s = store();
      const added = input.map((t) => ({ id: String(s.nextId++), ...t }));
      s.transactions.push(...added);
      sortNewestFirst(s);
      return added;
    },
    updateTransaction: async (id, input) => {
      const s = store();
      const tx = s.transactions.find((t) => t.id === id);
      if (!tx) return null;
      Object.assign(tx, input);
      sortNewestFirst(s);
      return tx;
    },
    deleteTransaction: async (id) => {
      const s = store();
      const i = s.transactions.findIndex((t) => t.id === id);
      if (i >= 0) s.transactions.splice(i, 1);
      return i >= 0;
    },
    setBudget: async (category, limit) => {
      const s = store();
      s.budgets = s.budgets.filter((b) => b.category !== category);
      if (limit > 0) s.budgets.push({ id: category, category, limit });
    },
    addGoal: async (input) => {
      const s = store();
      const goal = { id: `g${s.nextId++}`, ...input };
      s.goals.push(goal);
      return goal;
    },
    updateGoal: async (id, input) => {
      const goal = store().goals.find((g) => g.id === id);
      return goal ? Object.assign(goal, input) : null;
    },
    deleteGoal: async (id) => {
      const s = store();
      const before = s.goals.length;
      s.goals = s.goals.filter((g) => g.id !== id);
      return s.goals.length < before;
    },
  };
}

/* ------------------------------ Accounts ---------------------------- */

const TX = `id::text, date::text, description, amount::float8, type, category`;
const GOAL = `id::text, name, target::float8, saved::float8, target_date::text as "targetDate"`;
const isId = (id: string) => /^\d{1,18}$/.test(id);

/** Every query is limited to one user's rows. */
export function accountRepo(pool: Pool, userId: string): Repo {
  let loaded: Promise<Data> | null = null; // one request often needs the data several times
  const changed = () => {
    loaded = null;
  };
  return {
    load: () =>
      (loaded ??= (async () => {
        const [transactions, budgets, goals] = await Promise.all([
          pool.query(`select ${TX} from flux_transactions where user_id = $1 order by flux_transactions.date desc, flux_transactions.id desc`, [userId]),
          pool.query(`select category as id, category, amount::float8 as "limit" from flux_budgets where user_id = $1 order by category`, [userId]),
          pool.query(`select ${GOAL} from flux_goals where user_id = $1 order by flux_goals.id`, [userId]),
        ]);
        return { transactions: transactions.rows, budgets: budgets.rows, goals: goals.rows };
      })()),
    addTransactions: async (input) => {
      if (!input.length) return [];
      changed();
      // A single statement, so an import saves completely or not at all.
      const { rows } = await pool.query(
        `insert into flux_transactions (user_id, date, description, amount, type, category)
         select $1, * from unnest($2::date[], $3::text[], $4::numeric[], $5::text[], $6::text[])
         returning ${TX}`,
        [
          userId,
          input.map((t) => t.date),
          input.map((t) => t.description),
          input.map((t) => t.amount),
          input.map((t) => t.type),
          input.map((t) => t.category),
        ],
      );
      return rows;
    },
    updateTransaction: async (id, t) => {
      if (!isId(id)) return null;
      changed();
      const { rows } = await pool.query(
        `update flux_transactions set date = $3, description = $4, amount = $5, type = $6, category = $7
         where user_id = $1 and id = $2 returning ${TX}`,
        [userId, id, t.date, t.description, t.amount, t.type, t.category],
      );
      return rows[0] ?? null;
    },
    deleteTransaction: async (id) => {
      if (!isId(id)) return false;
      changed();
      const result = await pool.query(`delete from flux_transactions where user_id = $1 and id = $2`, [userId, id]);
      return result.rowCount === 1;
    },
    setBudget: async (category, limit) => {
      changed();
      if (limit > 0)
        await pool.query(
          `insert into flux_budgets (user_id, category, amount) values ($1, $2, $3)
           on conflict (user_id, category) do update set amount = excluded.amount`,
          [userId, category, limit],
        );
      else await pool.query(`delete from flux_budgets where user_id = $1 and category = $2`, [userId, category]);
    },
    addGoal: async (g) => {
      changed();
      const { rows } = await pool.query(
        `insert into flux_goals (user_id, name, target, saved, target_date) values ($1, $2, $3, $4, $5) returning ${GOAL}`,
        [userId, g.name, g.target, g.saved, g.targetDate],
      );
      return rows[0];
    },
    updateGoal: async (id, g) => {
      if (!isId(id)) return null;
      changed();
      const { rows } = await pool.query(
        `update flux_goals set name = $3, target = $4, saved = $5, target_date = $6 where user_id = $1 and id = $2 returning ${GOAL}`,
        [userId, id, g.name, g.target, g.saved, g.targetDate],
      );
      return rows[0] ?? null;
    },
    deleteGoal: async (id) => {
      if (!isId(id)) return false;
      changed();
      const result = await pool.query(`delete from flux_goals where user_id = $1 and id = $2`, [userId, id]);
      return result.rowCount === 1;
    },
  };
}
