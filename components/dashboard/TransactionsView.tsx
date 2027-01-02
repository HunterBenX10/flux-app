"use client";

import { useApolloClient, useQuery } from "@apollo/client/react";
import { ChevronLeft, ChevronRight, Download, Search, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { toCsv } from "@/lib/csv";
import { TRANSACTIONS, type Tx } from "@/lib/queries";
import { INCOME_CATEGORIES, todayISO } from "@/lib/format";
import { useDashboard } from "./DashboardProvider";
import ImportDialog from "./ImportDialog";
import TransactionRow from "./TransactionRow";

const PAGE = 15;

export default function TransactionsView() {
  const { month, categories, category, setCategory, notify } = useDashboard();
  const client = useApolloClient();
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(0), [month, category, debounced]);

  const { data, previousData, error, refetch } = useQuery(TRANSACTIONS, {
    variables: { month, category: category ?? undefined, search: debounced || undefined, limit: PAGE, offset: page * PAGE },
  });
  const result = (data ?? previousData)?.transactions;
  const total = result?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  // Deleting the last row of the last page would otherwise leave an empty page.
  useEffect(() => {
    if (data && page >= pages) setPage(pages - 1);
  }, [data, page, pages]);

  const exportAll = async () => {
    setExporting(true);
    try {
      const all: Tx[] = [];
      let count = Infinity;
      while (all.length < count) {
        const { data } = await client.query({
          query: TRANSACTIONS,
          variables: { limit: 100, offset: all.length },
          fetchPolicy: "no-cache",
        });
        if (!data?.transactions.items.length) break;
        all.push(...data.transactions.items);
        count = data.transactions.total;
      }
      const url = URL.createObjectURL(new Blob(["\uFEFF", toCsv(all)], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `flux-transactions-${todayISO()}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify({ text: `${all.length} transactions exported` });
    } catch {
      notify({ tone: "error", text: "The export didn't finish. Try again." });
    } finally {
      setExporting(false);
    }
  };

  const filtered = !!category || !!debounced;

  return (
    <section className="rounded-xl bg-panel p-4 sm:p-6">
      <div className="mb-3 flex gap-2 sm:justify-end">
        <button className="btn btn-quiet flex-1 sm:flex-none" onClick={() => setImporting(true)}>
          <Upload size={16} aria-hidden="true" />
          Import CSV
        </button>
        <button className="btn btn-quiet flex-1 sm:flex-none" onClick={exportAll} disabled={exporting}>
          <Download size={16} aria-hidden="true" />
          {exporting ? "Exporting…" : "Export all"}
        </button>
      </div>
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search transactions</span>
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-soft" aria-hidden="true" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search this month" className="field !pl-9" />
        </label>
        <select value={category ?? ""} onChange={(e) => setCategory(e.target.value || null)} aria-label="Category" className="field sm:!w-52">
          <option value="">All categories</option>
          {[...categories, ...INCOME_CATEGORIES].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      {error ? (
        <div className="flex flex-col items-center gap-3 py-14 text-soft">
          Your transactions didn&apos;t load.
          <button className="btn btn-quiet" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : result && !result.items.length ? (
        <div className="flex flex-col items-center gap-3 py-14 text-soft">
          {filtered ? "Nothing matches those filters this month." : "No transactions this month yet."}
          {filtered && (
            <button
              className="btn btn-quiet"
              onClick={() => {
                setSearch("");
                setCategory(null);
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {result?.items.map((t) => (
            <TransactionRow key={t.id} tx={t} actions />
          ))}
        </ul>
      )}

      {total > 0 && (
        <div className="mt-3 flex items-center justify-between text-sm text-soft">
          {total} transaction{total === 1 ? "" : "s"}
          {pages > 1 && (
            <div className="flex items-center gap-1 tabular-nums">
              <button className="icon-btn" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}>
                <ChevronLeft size={18} />
              </button>
              {page + 1} of {pages}
              <button className="icon-btn" aria-label="Next page" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
