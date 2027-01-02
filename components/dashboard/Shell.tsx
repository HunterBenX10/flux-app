"use client";

import { useMutation } from "@apollo/client/react";
import { ChartNoAxesCombined, ChevronLeft, ChevronRight, Lightbulb, ListOrdered, Plus, RotateCcw, Target, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { RESET_DEMO } from "@/lib/queries";
import { monthLabel } from "@/lib/format";
import Logo from "../Logo";
import { AccountButton, SignInLink } from "./Account";
import { useDashboard } from "./DashboardProvider";

const LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/dashboard", label: "Overview", icon: ChartNoAxesCombined },
  { href: "/dashboard/insights", label: "Insights", icon: Lightbulb },
  { href: "/dashboard/transactions", label: "Transactions", icon: ListOrdered },
  { href: "/dashboard/plan", label: "Plan", icon: Target },
];

export default function Shell({ children, canSignIn }: { children: ReactNode; canSignIn: boolean }) {
  const pathname = usePathname();
  const { openForm, viewer } = useDashboard();
  const title = LINKS.find((l) => l.href === pathname)?.label ?? "Overview";

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-panel p-4 lg:flex">
        <div className="px-2 py-3">
          <Logo />
        </div>
        <nav aria-label="Dashboard" className="mt-6 space-y-1">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                pathname === href ? "bg-raised text-ink" : "text-soft hover:text-ink"
              }`}
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <button className="btn btn-primary mt-6" onClick={() => openForm()}>
          <Plus size={18} aria-hidden="true" />
          Add transaction
        </button>
        <div className="mt-auto space-y-3 px-2 text-sm text-soft">
          {viewer ? (
            <AccountButton />
          ) : (
            <>
              <p>
                You&apos;re using demo data. Changes are temporary and only visible to you.
                {canSignIn && " Sign in to save your own."}
              </p>
              <div className="flex flex-wrap gap-x-5">
                {canSignIn && <SignInLink />}
                <ResetButton />
              </div>
            </>
          )}
        </div>
      </aside>

      <div className="flex items-center justify-between px-4 pt-4 sm:px-6 lg:hidden">
        <Logo />
        <div className="flex min-w-0 gap-4 pl-4">
          {viewer ? (
            <AccountButton />
          ) : (
            <>
              <ResetButton />
              {canSignIn && <SignInLink />}
            </>
          )}
        </div>
      </div>

      <main className="mx-auto w-full max-w-[88rem] px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-10">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h1 className="text-3xl">{title}</h1>
          <MonthPicker />
        </header>
        {children}
      </main>

      <nav aria-label="Dashboard" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] lg:hidden">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className={`flex flex-col items-center gap-1 py-2.5 text-xs font-medium ${pathname === href ? "text-foam" : "text-soft"}`}
          >
            <Icon size={20} aria-hidden="true" />
            {label}
          </Link>
        ))}
        <button onClick={() => openForm()} className="flex flex-col items-center gap-1 py-2.5 text-xs font-medium text-soft">
          <Plus size={20} aria-hidden="true" />
          Add
        </button>
      </nav>
    </div>
  );
}

function ResetButton() {
  const { notify, setCategory } = useDashboard();
  const [reset, { loading }] = useMutation(RESET_DEMO, { refetchQueries: "active" });
  return (
    <button
      disabled={loading}
      onClick={async () => {
        try {
          await reset();
          setCategory(null);
          notify({ text: "Demo data restored" });
        } catch {
          notify({ tone: "error", text: "Couldn't reset the demo. Try again." });
        }
      }}
      className="inline-flex items-center gap-2 py-2 text-sm font-medium text-soft hover:text-ink disabled:opacity-50"
    >
      <RotateCcw size={15} aria-hidden="true" />
      {loading ? "Resetting…" : "Reset demo"}
    </button>
  );
}

function MonthPicker() {
  const { months, month, setMonth } = useDashboard();
  const i = months.indexOf(month);
  return (
    <div className="flex items-center gap-1">
      <button className="icon-btn" aria-label="Previous month" disabled={i <= 0} onClick={() => setMonth(months[i - 1])}>
        <ChevronLeft size={20} />
      </button>
      <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month" className="field !w-auto font-semibold">
        {[...months].reverse().map((m) => (
          <option key={m} value={m}>
            {monthLabel(m)}
          </option>
        ))}
      </select>
      <button className="icon-btn" aria-label="Next month" disabled={i >= months.length - 1} onClick={() => setMonth(months[i + 1])}>
        <ChevronRight size={20} />
      </button>
    </div>
  );
}
