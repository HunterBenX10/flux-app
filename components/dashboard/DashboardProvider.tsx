"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ADD_TRANSACTION, DELETE_TRANSACTION, OVERVIEW, type MonthSummary, type Tx, type Viewer } from "@/lib/queries";
import { todayISO } from "@/lib/format";
import DashboardSkeleton from "./DashboardSkeleton";
import TransactionDialog from "./TransactionDialog";

interface Notice {
  text: string;
  tone?: "error";
  action?: { label: string; run: () => void };
}

interface DashboardState {
  /** Null in the demo. */
  viewer: Viewer | null;
  /** True until the first transaction is added. */
  empty: boolean;
  months: string[];
  categories: string[];
  summary: MonthSummary[];
  month: string;
  setMonth: (m: string) => void;
  category: string | null;
  setCategory: (c: string | null) => void;
  notify: (n: Notice) => void;
  openForm: (tx?: Tx) => void;
  removeTx: (tx: Tx) => void;
}

const Context = createContext<DashboardState | null>(null);

export function useDashboard() {
  const value = useContext(Context);
  if (!value) throw new Error("useDashboard must be used inside DashboardProvider");
  return value;
}

/** In the first week of a month there is little to see, so open on the last full one. */
function startingMonth(months: string[]) {
  const today = todayISO();
  const latest = months[months.length - 1];
  const justStarted = today.startsWith(latest) && Number(today.slice(8, 10)) < 8;
  return justStarted && months.length > 1 ? months[months.length - 2] : latest;
}

export default function DashboardProvider({ children }: { children: ReactNode }) {
  const { data, error, refetch } = useQuery(OVERVIEW);
  const [picked, setPicked] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [form, setForm] = useState<{ tx?: Tx } | null>(null);

  const [addTx] = useMutation(ADD_TRANSACTION, { refetchQueries: "active" });
  const [deleteTx] = useMutation(DELETE_TRANSACTION, { refetchQueries: "active" });

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 7000);
    return () => clearTimeout(t);
  }, [notice]);

  const removeTx = useCallback(
    async (tx: Tx) => {
      const restore = async () => {
        try {
          const { date, description, amount, type, category } = tx;
          await addTx({ variables: { input: { date, description, amount, type, category } } });
          setNotice({ text: `${description} restored` });
        } catch {
          setNotice({ tone: "error", text: `Couldn't restore ${tx.description}. Try again.`, action: { label: "Retry", run: restore } });
        }
      };
      try {
        await deleteTx({ variables: { id: tx.id } });
        setNotice({ text: `${tx.description} deleted`, action: { label: "Undo", run: restore } });
      } catch {
        setNotice({ tone: "error", text: `Couldn't delete ${tx.description}. Refresh and try again.` });
      }
    },
    [addTx, deleteTx],
  );

  const empty = !data?.months.length;
  const months = useMemo(() => (data?.months.length ? data.months : [todayISO().slice(0, 7)]), [data]);
  // The picked month can disappear when its last transaction is deleted.
  const month = picked && months.includes(picked) ? picked : startingMonth(months);

  const value = useMemo<DashboardState>(
    () => ({
      viewer: data?.viewer ?? null,
      empty,
      months,
      categories: data?.categories ?? [],
      summary: data?.monthlySummary ?? [],
      month,
      setMonth: setPicked,
      category,
      setCategory,
      notify: setNotice,
      openForm: (tx) => setForm({ tx }),
      removeTx,
    }),
    [data, empty, months, month, category, removeTx],
  );

  if (!data) {
    if (!error) return <DashboardSkeleton />;
    return (
      <div className="flex flex-col items-start gap-4 p-6 pt-16 lg:p-10">
        <h1 className="text-2xl">Your data didn&apos;t load</h1>
        <p className="text-soft">Check your connection, then try again.</p>
        <button className="btn btn-primary" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <Context.Provider value={value}>
      {children}
      {form && <TransactionDialog tx={form.tx} onClose={() => setForm(null)} />}
      <div role="status" className="fixed inset-x-4 bottom-24 z-40 flex justify-center lg:bottom-6">
        {notice && (
          <div className="flex items-center gap-4 rounded-lg bg-foam py-2 pl-4 pr-2 text-sm font-medium text-deep shadow-2xl">
            <span className="py-1.5">{notice.text}</span>
            {notice.action && (
              <button className="rounded-md bg-deep px-3 py-1.5 font-semibold text-foam" onClick={notice.action.run}>
                {notice.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </Context.Provider>
  );
}
