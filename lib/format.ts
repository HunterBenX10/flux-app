export const CATEGORY_COLORS: Record<string, string> = {
  Housing: "#6366f1",
  Groceries: "#22c55e",
  Dining: "#f97316",
  Transport: "#06b6d4",
  Shopping: "#ec4899",
  Entertainment: "#a855f7",
  Utilities: "#eab308",
  Health: "#14b8a6",
  Travel: "#3b82f6",
  Salary: "#10b981",
  Freelance: "#84cc16",
};

export const colorFor = (category: string) => CATEGORY_COLORS[category] ?? "#94a3b8";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const moneyShort = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const fmt = (n: number) => money.format(n);
export const fmtShort = (n: number) => moneyShort.format(n);

export function monthLabel(key: string, style: "long" | "short" = "long") {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", {
    month: style,
    year: style === "long" ? "numeric" : undefined,
  });
}

export function dayLabel(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
