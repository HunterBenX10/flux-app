"use client";

import { useQuery } from "@apollo/client/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { INSIGHTS, MONTH_DETAIL, TRANSACTIONS, type PreviousPeriod } from "@/lib/queries";
import { fmt, fmtShort, monthLabel, todayISO } from "@/lib/format";
import MoneyFlow from "../charts/MoneyFlow";
import Sparkline from "../charts/Sparkline";
import type { SceneMode } from "../three/SpendingScene";
import BudgetList, { byUsage } from "./BudgetList";
import { useDashboard } from "./DashboardProvider";
import InsightList from "./InsightList";
import TransactionRow from "./TransactionRow";
import Welcome from "./Welcome";

// Three.js is the heaviest dependency, so it is split into its own chunk.
const SpendingScene = dynamic(() => import("../three/SpendingScene"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-soft">Loading 3D view…</div>,
});

function compare(now: number, before: number | undefined, prev: PreviousPeriod | null | undefined) {
  if (!prev || before === undefined) return "No earlier month to compare";
  const name = monthLabel(prev.month, "short");
  const when = prev.throughDay ? `by ${name} ${prev.throughDay}` : `in ${name}`;
  const diff = now - before;
  if (Math.abs(diff) < 1) return `Same as ${prev.throughDay ? when : name}`;
  return `${fmtShort(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than ${when}`;
}

export default function Overview() {
  const router = useRouter();
  const { empty, month, setMonth, summary, category, setCategory } = useDashboard();
  const [mode, setMode] = useState<SceneMode>("months");
  const { data, previousData } = useQuery(MONTH_DETAIL, { variables: { month, today: todayISO() } });
  const recent = useQuery(TRANSACTIONS, { variables: { month, limit: 6, offset: 0 } });

  const insights = useQuery(INSIGHTS, { variables: { month, today: todayISO() } });
  const notable = (insights.data ?? insights.previousData)?.insights.slice(0, 3) ?? [];

  const detail = data ?? previousData;
  const prev = data?.previousPeriod;
  const current = summary.find((s) => s.month === month) ?? { month, income: 0, expenses: 0, net: 0 };
  const budgets = detail?.budgets ?? [];
  const over = budgets.filter((b) => b.spent > b.limit).length;
  // A month still in progress would look like a sudden drop, so only draw it when it's open.
  const thisMonth = todayISO().slice(0, 7);
  const trend = summary.filter((s) => s.month !== thisMonth || s.month === month);
  const series = (key: "income" | "expenses" | "net") => trend.map((s) => ({ month: s.month, value: s[key] }));
  const transactions = (recent.data ?? recent.previousData)?.transactions.items ?? [];

  const showCategory = (c: string) => {
    setCategory(c);
    router.push("/dashboard/transactions");
  };

  if (empty) return <Welcome />;

  return (
    <div className="space-y-5">
      <section aria-label="This month" className="grid grid-cols-2 rounded-xl bg-panel lg:grid-cols-[1.3fr_1fr_1fr]">
        <Stat
          label={current.net >= 0 ? "Left over" : "Overspent"}
          value={fmt(Math.abs(current.net))}
          note={current.net >= 0 && current.income ? `${Math.round((current.net / current.income) * 100)}% of income kept` : "Spending is above income"}
          big
        >
          <Sparkline points={series("net")} selected={month} color="var(--color-foam)" name="Left over" />
        </Stat>
        <Stat label="Money in" value={fmt(current.income)} note={compare(current.income, prev?.income, prev)}>
          <Sparkline points={series("income")} selected={month} color="var(--color-in)" name="Money in" />
        </Stat>
        <Stat label="Money out" value={fmt(current.expenses)} note={compare(current.expenses, prev?.expenses, prev)}>
          <Sparkline points={series("expenses")} selected={month} color="var(--color-out)" name="Money out" />
        </Stat>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Panel title="Where it went" aside={<span className="text-sm text-soft">Select a category to see its transactions</span>}>
          <MoneyFlow income={current.income} breakdown={detail?.categoryBreakdown ?? []} onSelect={showCategory} />
        </Panel>

        <Panel
          title={mode === "months" ? "Your year in 3D" : "This month in 3D"}
          aside={
            <div className="flex rounded-lg bg-deep p-1 text-sm" role="group" aria-label="3D view">
              {(["months", "categories"] as const).map((m) => (
                <button
                  key={m}
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                  className={`rounded-md px-3 py-1.5 font-semibold ${mode === m ? "bg-raised text-ink" : "text-soft hover:text-ink"}`}
                >
                  {m === "months" ? "Year" : "Month"}
                </button>
              ))}
            </div>
          }
        >
          <div className="scene h-[340px]">
            <SpendingScene
              mode={mode}
              summary={summary}
              breakdown={detail?.categoryBreakdown ?? []}
              selectedMonth={month}
              onSelectMonth={setMonth}
              selectedCategory={category}
              onSelectCategory={setCategory}
            />
          </div>
          <div className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-soft">
            {mode === "months" ? (
              <>
                <span className="flex gap-4">
                  <Key color="bg-in">Money in</Key>
                  <Key color="bg-out">Money out</Key>
                </span>
                Drag to turn, select a month to open it
              </>
            ) : (
              "Taller and brighter means more spent"
            )}
          </div>
        </Panel>
      </div>

      {notable.length > 0 && (
        <Panel title="Worth knowing" aside={<MoreLink href="/dashboard/insights">All insights</MoreLink>}>
          <InsightList insights={notable} columns />
        </Panel>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Panel title="Latest transactions" aside={<MoreLink href="/dashboard/transactions" onClick={() => setCategory(null)}>See all</MoreLink>}>
          {transactions.length ? (
            <ul className="divide-y divide-line">
              {transactions.map((t) => (
                <TransactionRow key={t.id} tx={t} />
              ))}
            </ul>
          ) : (
            <p className="py-8 text-soft">No transactions this month yet.</p>
          )}
        </Panel>
        <Panel title="Closest to the limit" aside={<MoreLink href="/dashboard/plan">All budgets</MoreLink>}>
          <p className="mb-4 text-sm text-soft">
            {over ? `${over} of ${budgets.length} budgets went over in ${monthLabel(month)}.` : budgets.length ? "Every budget is within its limit." : "You haven't set any budgets yet."}
          </p>
          <BudgetList budgets={[...budgets].sort(byUsage).slice(0, 5)} />
        </Panel>
      </div>
    </div>
  );
}

function Panel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl bg-panel p-4 sm:p-6">
      <div className="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-xl">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, note, big, children }: { label: string; value: string; note: string; big?: boolean; children: ReactNode }) {
  return (
    <div
      className={`min-w-0 border-line p-4 sm:p-6 ${
        big ? "col-span-2 lg:col-span-1" : "border-t lg:border-l lg:border-t-0 [&:nth-child(3)]:border-l"
      }`}
    >
      <p className="text-sm text-soft">{label}</p>
      <p className={`font-semibold tracking-tight ${big ? "text-4xl sm:text-5xl" : "text-2xl sm:text-3xl"}`}>{value}</p>
      <p className="mt-1 text-sm text-soft">{note}</p>
      {children}
    </div>
  );
}

function Key({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2.5 w-2.5 rounded-sm ${color}`} />
      {children}
    </span>
  );
}

function MoreLink({ href, onClick, children }: { href: string; onClick?: () => void; children: ReactNode }) {
  return (
    <Link href={href} onClick={onClick} className="py-2 text-sm font-semibold text-foam underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}
