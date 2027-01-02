"use client";

import { useQuery } from "@apollo/client/react";
import { INSIGHTS, OUTLOOK, type Forecast, type RecurringBill } from "@/lib/queries";
import { dayLabel, fmt, fmtShort, monthLabel, todayISO } from "@/lib/format";
import CategoryIcon from "../CategoryIcon";
import { useDashboard } from "./DashboardProvider";
import InsightList from "./InsightList";
import Welcome from "./Welcome";

export default function InsightsView() {
  const { empty, month } = useDashboard();
  const today = todayISO();
  const insights = useQuery(INSIGHTS, { variables: { month, today } });
  const outlook = useQuery(OUTLOOK, { variables: { today } });
  const list = (insights.data ?? insights.previousData)?.insights;
  const forecast = outlook.data?.forecast;
  const bills = outlook.data?.recurringBills ?? [];

  if (empty) return <Welcome />;
  if (insights.error || outlook.error) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl bg-panel py-14 text-soft">
        Your insights didn&apos;t load.
        <button
          className="btn btn-quiet"
          onClick={() => {
            insights.refetch();
            outlook.refetch();
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {forecast && <ForecastPanel forecast={forecast} />}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className="rounded-xl bg-panel p-4 sm:p-6">
          <h2 className="mb-5 text-xl">What changed in {monthLabel(month)}</h2>
          {list?.length ? <InsightList insights={list} /> : list && <p className="text-soft">Nothing stands out this month.</p>}
        </section>
        <Bills bills={bills} loaded={!!outlook.data} />
      </div>
    </div>
  );
}

function ForecastPanel({ forecast: f }: { forecast: Forecast }) {
  const left = f.usualIncome - f.total;
  const parts = [
    { label: "Spent so far", value: f.spent, color: "#c9851a" },
    { label: "Bills still due", value: f.billsLeft, color: "#94661f" },
    { label: "Likely everyday spending", value: f.everydayLeft, color: "#604c26" },
  ];
  const scale = Math.max(f.total, f.usualIncome, 1);
  return (
    <section className="rounded-xl bg-panel p-4 sm:p-6">
      <h2 className="text-xl">{monthLabel(f.month)} forecast</h2>
      <p className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{fmtShort(f.total)}</p>
      <p className="mt-1 text-soft">
        Expected spending by the end of the month.{" "}
        {left >= 0 ? `That leaves about ${fmtShort(left)} of` : `That's about ${fmtShort(-left)} more than`} your usual {fmtShort(f.usualIncome)} income.
      </p>
      <div
        className="mt-6 flex h-7 gap-0.5 rounded bg-raised"
        role="img"
        aria-label={`${parts.map((p) => `${p.label} ${fmtShort(p.value)}`).join(", ")}, out of a usual income of ${fmtShort(f.usualIncome)}`}
      >
        {parts.map(
          (p) => p.value > 0 && <div key={p.label} title={`${p.label}: ${fmt(p.value)}`} className="rounded" style={{ width: `${(p.value / scale) * 100}%`, background: p.color }} />,
        )}
      </div>
      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
            <dt className="text-soft">{p.label}</dt>
            <dd className="font-semibold tabular-nums">{fmtShort(p.value)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-soft">
        {f.daysLeft} {f.daysLeft === 1 ? "day" : "days"} to go. Everyday spending and income are based on your last three full months.
      </p>
    </section>
  );
}

function Bills({ bills, loaded }: { bills: RecurringBill[]; loaded: boolean }) {
  const total = bills.reduce((s, b) => s + b.amount, 0);
  return (
    <section className="rounded-xl bg-panel p-4 sm:p-6">
      <h2 className="text-xl">Recurring bills</h2>
      {bills.length ? (
        <p className="mb-3 mt-2 text-soft">
          <strong className="font-semibold text-ink">{fmt(total)} a month</strong>, or {fmtShort(total * 12)} a year.
        </p>
      ) : (
        loaded && <p className="mt-2 text-soft">None found yet. A bill shows up here after three monthly charges for about the same amount.</p>
      )}
      <ul className="divide-y divide-line">
        {bills.map((b) => (
          <li key={b.name} className="flex items-center gap-3 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-raised">
              <CategoryIcon category={b.category} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{b.name}</p>
              <p className="text-sm text-soft">
                Expected {dayLabel(b.nextDate)}
                {b.previousAmount && b.changedOn && `, was ${fmt(b.previousAmount)} before ${dayLabel(b.changedOn)}`}
              </p>
            </div>
            <span className="font-semibold tabular-nums">{fmt(b.amount)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
