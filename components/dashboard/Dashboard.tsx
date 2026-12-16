"use client";

import dynamic from "next/dynamic";
import { useMutation, useQuery } from "@apollo/client/react";
import { useEffect, useMemo, useState } from "react";
import { AFFECTED_QUERIES, MONTH_DETAIL, OVERVIEW, RESET_DEMO } from "@/lib/queries";
import { fmt, monthLabel } from "@/lib/format";
import type { SceneMode } from "../three/SpendingScene";
import BudgetPanel from "./BudgetPanel";
import TransactionsPanel from "./TransactionsPanel";

// Three.js is the heaviest dependency, so it is split into its own chunk
// and only downloaded once the dashboard is on screen.
const SpendingScene = dynamic(() => import("../three/SpendingScene"), {
  ssr: false,
  loading: () => <SceneSkeleton />,
});

export default function Dashboard() {
  const { data: overview, loading, error } = useQuery(OVERVIEW);
  const months = useMemo(() => overview?.months ?? [], [overview]);
  const [month, setMonth] = useState<string>("");
  const [mode, setMode] = useState<SceneMode>("months");
  const [category, setCategory] = useState<string | null>(null);

  useEffect(() => {
    if (!month && months.length) setMonth(months[months.length - 1]);
  }, [months, month]);

  const { data: detail } = useQuery(MONTH_DETAIL, {
    variables: { month },
    skip: !month,
  });

  const [resetDemo, { loading: resetting }] = useMutation(RESET_DEMO, {
    refetchQueries: AFFECTED_QUERIES,
  });

  const summary = overview?.monthlySummary ?? [];
  const current = summary.find((s) => s.month === month);
  const prev = summary[summary.findIndex((s) => s.month === month) - 1];
  const budgets = useMemo(() => detail?.budgets ?? [], [detail]);
  const breakdown = detail?.categoryBreakdown ?? [];

  const budgetTotals = useMemo(() => {
    const limit = budgets.reduce((s, b) => s + b.limit, 0);
    const spent = budgets.reduce((s, b) => s + Math.min(b.spent, b.limit), 0);
    const over = budgets.filter((b) => b.spent > b.limit).length;
    return { limit, spent, over, pct: limit ? (spent / limit) * 100 : 0 };
  }, [budgets]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl p-10 text-center text-red-400">
        Couldn&apos;t reach the GraphQL API: {error.message}
      </div>
    );
  }

  if (loading && !overview) return <DashboardSkeleton />;

  const spendChange = current && prev && prev.expenses ? ((current.expenses - prev.expenses) / prev.expenses) * 100 : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">Overview</p>
          <h1 className="!mb-0 text-3xl font-extrabold">{month ? monthLabel(month) : "…"}</h1>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setCategory(null);
            }}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            aria-label="Select month"
          >
            {[...months].reverse().map((m) => (
              <option key={m} value={m} className="bg-slate-900">
                {monthLabel(m)}
              </option>
            ))}
          </select>
          <button
            onClick={() => resetDemo()}
            disabled={resetting}
            className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-300 hover:bg-white/5 disabled:opacity-50"
            title="Restore the original demo data"
          >
            {resetting ? "Resetting…" : "Reset demo"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Income" value={fmt(current?.income ?? 0)} tone="text-emerald-400" />
        <Stat
          label="Spending"
          value={fmt(current?.expenses ?? 0)}
          sub={
            spendChange === null
              ? undefined
              : `${spendChange > 0 ? "▲" : "▼"} ${Math.abs(spendChange).toFixed(1)}% vs last month`
          }
          subTone={spendChange !== null && spendChange > 0 ? "text-red-400" : "text-emerald-400"}
        />
        <Stat
          label="Net"
          value={fmt(current?.net ?? 0)}
          tone={(current?.net ?? 0) >= 0 ? "text-white" : "text-red-400"}
          sub={current?.income ? `${((current.net / current.income) * 100).toFixed(0)}% savings rate` : undefined}
        />
        <Stat
          label="Budget used"
          value={`${budgetTotals.pct.toFixed(0)}%`}
          sub={budgetTotals.over ? `${budgetTotals.over} categor${budgetTotals.over === 1 ? "y" : "ies"} over` : "All categories on track"}
          subTone={budgetTotals.over ? "text-amber-400" : "text-emerald-400"}
        />
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#05060a]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="flex rounded-lg bg-white/5 p-1 text-sm">
            <ModeButton active={mode === "months"} onClick={() => setMode("months")}>
              12-month trend
            </ModeButton>
            <ModeButton active={mode === "categories"} onClick={() => setMode("categories")}>
              Categories
            </ModeButton>
          </div>
          <p className="text-xs text-slate-400">
            {mode === "months"
              ? "Drag to orbit · scroll to zoom · click a month to open it"
              : "Click a slice to filter transactions · height = amount spent"}
          </p>
        </div>
        {mode === "months" && (
          <div className="flex gap-4 px-4 pt-3 text-xs text-slate-400">
            <Legend color="#10b981">Income</Legend>
            <Legend color="#3b82f6">Spending</Legend>
            <Legend color="#ef4444">Spending &gt; income</Legend>
          </div>
        )}
        <div className="h-[380px] sm:h-[460px]">
          <SpendingScene
            mode={mode}
            summary={summary}
            breakdown={breakdown}
            selectedMonth={month}
            onSelectMonth={(m) => {
              setMonth(m);
              setCategory(null);
            }}
            selectedCategory={category}
            onSelectCategory={setCategory}
          />
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <BudgetPanel budgets={budgets} month={month} selectedCategory={category} onSelectCategory={setCategory} />
        <TransactionsPanel
          month={month}
          categories={overview?.categories ?? []}
          category={category}
          onCategoryChange={setCategory}
        />
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
  tone = "text-white",
  subTone = "text-slate-400",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
  subTone?: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 text-xl font-bold sm:text-2xl ${tone}`}>{value}</p>
      {sub && <p className={`mt-1 text-xs ${subTone}`}>{sub}</p>}
    </div>
  );
}

function ModeButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md px-3 py-1.5 transition ${active ? "bg-blue-600 text-white" : "text-slate-300 hover:text-white"}`}
    >
      {children}
    </button>
  );
}

function Legend({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
      {children}
    </span>
  );
}

function SceneSkeleton() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-slate-500">
      <span className="animate-pulse">Loading 3D view…</span>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 h-10 w-56 rounded bg-white/5" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-white/5" />
        ))}
      </div>
      <div className="mt-6 h-[460px] rounded-2xl bg-white/5" />
    </div>
  );
}
