"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { useEffect, useState } from "react";
import { ADD_TRANSACTION, AFFECTED_QUERIES, DELETE_TRANSACTION, TRANSACTIONS, type Tx } from "@/lib/queries";
import { colorFor, dayLabel, fmt, todayISO } from "@/lib/format";

const PAGE = 12;

export default function TransactionsPanel({
  month,
  categories,
  category,
  onCategoryChange,
}: {
  month: string;
  categories: string[];
  category: string | null;
  onCategoryChange: (c: string | null) => void;
}) {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(0);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => setPage(0), [month, category, debounced]);

  const { data, loading } = useQuery(TRANSACTIONS, {
    variables: {
      month: month || undefined,
      category: category ?? undefined,
      search: debounced || undefined,
      limit: PAGE,
      offset: page * PAGE,
    },
    skip: !month,
  });

  const [deleteTx] = useMutation(DELETE_TRANSACTION, { refetchQueries: AFFECTED_QUERIES });

  const items = data?.transactions.items ?? [];
  const total = data?.transactions.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="!mb-0 text-lg font-bold">Transactions</h2>
        <button
          onClick={() => setAdding((a) => !a)}
          className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          {adding ? "Close" : "+ Add transaction"}
        </button>
      </div>

      {adding && <AddForm categories={categories} onDone={() => setAdding(false)} />}

      <div className="mb-3 flex flex-wrap gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search merchant or category"
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-500"
        />
        <select
          value={category ?? ""}
          onChange={(e) => onCategoryChange(e.target.value || null)}
          className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
          aria-label="Filter by category"
        >
          <option value="" className="bg-slate-900">
            All categories
          </option>
          {[...categories, "Salary", "Freelance"].map((c) => (
            <option key={c} value={c} className="bg-slate-900">
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wide text-slate-400">
              <th className="py-2 pr-2 font-medium">Date</th>
              <th className="py-2 pr-2 font-medium">Description</th>
              <th className="hidden py-2 pr-2 font-medium sm:table-cell">Category</th>
              <th className="py-2 pr-2 text-right font-medium">Amount</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody className={loading && !data ? "opacity-50" : ""}>
            {items.map((t: Tx) => (
              <tr key={t.id} className="group border-b border-white/5 hover:bg-white/[0.03]">
                <td className="whitespace-nowrap py-2 pr-2 text-slate-400">{dayLabel(t.date)}</td>
                <td className="py-2 pr-2 text-white">{t.description}</td>
                <td className="hidden py-2 pr-2 sm:table-cell">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2 py-0.5 text-xs text-slate-300">
                    <span className="h-2 w-2 rounded-full" style={{ background: colorFor(t.category) }} />
                    {t.category}
                  </span>
                </td>
                <td
                  className={`whitespace-nowrap py-2 pr-2 text-right tabular-nums ${
                    t.type === "INCOME" ? "text-emerald-400" : "text-white"
                  }`}
                >
                  {t.type === "INCOME" ? "+" : "−"}
                  {fmt(t.amount)}
                </td>
                <td className="py-2 text-right">
                  <button
                    onClick={() => deleteTx({ variables: { id: t.id } })}
                    className="rounded px-1.5 text-slate-500 opacity-0 transition hover:bg-red-500/20 hover:text-red-400 group-hover:opacity-100 focus:opacity-100"
                    aria-label={`Delete ${t.description}`}
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
            {!items.length && !loading && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  No transactions match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
        <span>
          {total} transaction{total === 1 ? "" : "s"}
        </span>
        <div className="flex items-center gap-2">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            className="rounded border border-white/10 px-2 py-1 disabled:opacity-30"
          >
            Prev
          </button>
          <span>
            {page + 1} / {pages}
          </span>
          <button
            disabled={page + 1 >= pages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-white/10 px-2 py-1 disabled:opacity-30"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}

function AddForm({ categories, onDone }: { categories: string[]; onDone: () => void }) {
  const [form, setForm] = useState({
    date: todayISO(),
    description: "",
    amount: "",
    type: "EXPENSE" as Tx["type"],
    category: categories[1] ?? "Groceries",
  });
  const [add, { loading, error }] = useMutation(ADD_TRANSACTION, { refetchQueries: AFFECTED_QUERIES });

  const cats = form.type === "INCOME" ? ["Salary", "Freelance"] : categories;

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        await add({
          variables: {
            input: { ...form, amount: Number(form.amount), description: form.description.trim() },
          },
        });
        onDone();
      }}
      className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-blue-500/30 bg-blue-500/5 p-3 sm:grid-cols-6"
    >
      <div className="col-span-2 flex rounded-lg bg-black/40 p-1 text-xs sm:col-span-6 sm:w-fit">
        {(["EXPENSE", "INCOME"] as const).map((t) => (
          <button
            type="button"
            key={t}
            onClick={() => setForm((f) => ({ ...f, type: t, category: t === "INCOME" ? "Salary" : categories[1] ?? "Groceries" }))}
            className={`rounded-md px-3 py-1 ${form.type === t ? "bg-blue-600 text-white" : "text-slate-300"}`}
          >
            {t === "EXPENSE" ? "Expense" : "Income"}
          </button>
        ))}
      </div>
      <input
        required
        placeholder="Description"
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
        className="col-span-2 rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
      />
      <input
        required
        type="number"
        min="0.01"
        step="0.01"
        placeholder="Amount"
        value={form.amount}
        onChange={(e) => setForm({ ...form, amount: e.target.value })}
        className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
      />
      <select
        value={form.category}
        onChange={(e) => setForm({ ...form, category: e.target.value })}
        className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
      >
        {cats.map((c) => (
          <option key={c} className="bg-slate-900">
            {c}
          </option>
        ))}
      </select>
      <input
        required
        type="date"
        value={form.date}
        onChange={(e) => setForm({ ...form, date: e.target.value })}
        className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none [color-scheme:dark] focus:border-blue-500"
      />
      <button
        disabled={loading}
        className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? "Saving…" : "Save"}
      </button>
      {error && <p className="col-span-2 text-xs text-red-400 sm:col-span-6">{error.message}</p>}
    </form>
  );
}
