export type TxType = "EXPENSE" | "INCOME";

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // always positive
  type: TxType;
  category: string;
}

export interface Budget {
  id: string;
  category: string;
  limit: number;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
  targetDate: string | null; // YYYY-MM-DD
}

export interface Store {
  goals: Goal[];
  transactions: Transaction[];
  budgets: Budget[];
  nextId: number;
}

export const CATEGORIES = [
  "Housing",
  "Groceries",
  "Dining",
  "Transport",
  "Shopping",
  "Entertainment",
  "Utilities",
  "Health",
  "Travel",
  "Other",
] as const;

// Small deterministic PRNG so every new demo session sees the same believable data.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MERCHANTS: Record<string, { names: string[]; min: number; max: number; perMonth: [number, number] }> = {
  Groceries: { names: ["Whole Foods", "Trader Joe's", "Jewel-Osco", "Aldi"], min: 18, max: 140, perMonth: [5, 9] },
  Dining: { names: ["Chipotle", "Sweetgreen", "Local Pizza Co.", "Ramen House", "Starbucks"], min: 6, max: 72, perMonth: [6, 12] },
  Transport: { names: ["CTA Ventra", "Uber", "Lyft", "Divvy Bikes"], min: 3, max: 38, perMonth: [5, 10] },
  Shopping: { names: ["Amazon", "Target", "Uniqlo", "Best Buy"], min: 12, max: 180, perMonth: [2, 6] },
  Entertainment: { names: ["Steam", "AMC Theatres", "PlayStation Store"], min: 8, max: 70, perMonth: [1, 3] },
  Utilities: { names: ["ComEd Electric", "Peoples Gas"], min: 25, max: 95, perMonth: [2, 2] },
  Health: { names: ["CVS Pharmacy", "Walgreens"], min: 10, max: 60, perMonth: [1, 3] },
  Travel: { names: ["United Airlines", "Airbnb", "Amtrak"], min: 60, max: 420, perMonth: [0, 2] },
};

// Charged on the same day every month.
const SUBSCRIPTIONS = [
  { name: "Spotify", day: 4, amount: 11.99, category: "Entertainment" },
  { name: "Planet Fitness", day: 6, amount: 24.99, category: "Health" },
  { name: "Netflix", day: 9, amount: 15.49, category: "Entertainment" },
  { name: "Xfinity Internet", day: 13, amount: 65, category: "Utilities" },
  { name: "Mint Mobile", day: 19, amount: 30, category: "Utilities" },
];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function monthKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function seedStore(): Store {
  const rand = mulberry32(20260616);
  const between = (a: number, b: number) => a + rand() * (b - a);
  const tx: Transaction[] = [];
  let id = 1;
  const now = new Date();

  for (let back = 11; back >= 0; back--) {
    const first = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const y = first.getFullYear();
    const m = first.getMonth();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const lastDay = back === 0 ? Math.max(1, now.getDate()) : daysInMonth;
    const date = (day: number) => `${y}-${pad(m + 1)}-${pad(Math.min(day, lastDay))}`;

    // Income: two paychecks + occasional freelance
    tx.push({ id: String(id++), date: date(1), description: "Paycheck", amount: 2650, type: "INCOME", category: "Salary" });
    if (lastDay >= 15)
      tx.push({ id: String(id++), date: date(15), description: "Paycheck", amount: 2650, type: "INCOME", category: "Salary" });
    if (rand() > 0.55)
      tx.push({
        id: String(id++),
        date: date(Math.ceil(between(3, 27))),
        description: "Freelance 3D asset sale",
        amount: Math.round(between(120, 650)),
        type: "INCOME",
        category: "Freelance",
      });

    // Rent
    tx.push({ id: String(id++), date: date(1), description: "Rent", amount: 1450, type: "EXPENSE", category: "Housing" });

    for (const s of SUBSCRIPTIONS) {
      if (s.day > lastDay) continue;
      // Netflix raised its price last month, so the demo has a price change to find.
      const amount = s.name === "Netflix" && back <= 1 ? 17.99 : s.amount;
      tx.push({ id: String(id++), date: date(s.day), description: s.name, amount, type: "EXPENSE", category: s.category });
    }

    // Seasonal tweak: more travel/shopping around the holidays
    const holiday = m === 10 || m === 11;
    for (const [category, cfg] of Object.entries(MERCHANTS)) {
      let count = Math.round(between(cfg.perMonth[0], cfg.perMonth[1]));
      if (holiday && (category === "Shopping" || category === "Travel")) count += 2;
      const fraction = back === 0 ? lastDay / daysInMonth : 1;
      count = Math.round(count * fraction);
      for (let i = 0; i < count; i++) {
        tx.push({
          id: String(id++),
          date: date(Math.ceil(between(1, lastDay))),
          description: cfg.names[Math.floor(rand() * cfg.names.length)],
          amount: Math.round(between(cfg.min, cfg.max) * 100) / 100,
          type: "EXPENSE",
          category,
        });
      }
    }
  }

  tx.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : Number(b.id) - Number(a.id)));

  const limits: Record<string, number> = {
    Housing: 1500,
    Groceries: 520,
    Dining: 300,
    Transport: 160,
    Shopping: 350,
    Entertainment: 120,
    Utilities: 240,
    Health: 90,
    Travel: 400,
  };
  const budgets: Budget[] = Object.entries(limits).map(([category, limit], i) => ({
    id: `b${i + 1}`,
    category,
    limit,
  }));

  const inMonths = (n: number) => `${monthKey(new Date(now.getFullYear(), now.getMonth() + n, 1))}-01`;
  const goals: Goal[] = [
    { id: "g1", name: "Emergency fund", target: 6000, saved: 2400, targetDate: null },
    { id: "g2", name: "New laptop", target: 1600, saved: 950, targetDate: inMonths(4) },
    { id: "g3", name: "Japan trip", target: 3500, saved: 1100, targetDate: inMonths(9) },
  ];

  return { transactions: tx, budgets, goals, nextId: id };
}
