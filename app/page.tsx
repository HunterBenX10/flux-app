import Link from "next/link";
import Logo from "@/components/Logo";
import MoneyFlow from "@/components/charts/MoneyFlow";
import YearScene from "@/components/landing/YearScene";
import { canSignIn } from "@/lib/auth";
import { demoRepo, resetDemo } from "@/lib/graphql/repo";
import { resolvers } from "@/lib/graphql/schema";
import { fmtShort, monthLabel } from "@/lib/format";

// The page shows the real demo data, so rebuild it daily to keep the months current.
export const revalidate = 86400;

const REPO = "https://github.com/HunterBenX10/flux-app";

async function demo() {
  // The space keeps this apart from visitors: the API strips spaces from session ids.
  resetDemo("landing page");
  const ctx = { repo: demoRepo("landing page"), viewer: null, resetDemo: () => {} };
  const all = await resolvers.Query.monthlySummary(null, null, ctx);
  const summary = all.slice(0, -1); // the current month is still filling up
  const last = summary[summary.length - 1];
  return { summary, last, breakdown: await resolvers.Query.categoryBreakdown(null, { month: last.month }, ctx) };
}

export default async function Home() {
  const { summary, last, breakdown } = await demo();
  const top = breakdown[0];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex items-center justify-between py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <a href={REPO} target="_blank" rel="noreferrer" className="hidden px-3 py-2 text-sm font-semibold text-soft hover:text-ink sm:block">
            Source
          </a>
          {canSignIn && (
            <Link href="/signin" className="px-3 py-2 text-sm font-semibold text-soft hover:text-ink">
              Sign in
            </Link>
          )}
          <Link href="/dashboard" className="btn btn-quiet">
            Open the demo
          </Link>
        </nav>
      </header>

      <main>
        <section className="pb-8 pt-12 sm:pt-20">
          <h1 className="max-w-[14ch] text-5xl leading-[1.02] sm:text-7xl lg:text-8xl">See where your money flows.</h1>
          <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-md text-lg text-soft">
              Flux turns a month of transactions into one picture: what came in, where it went, and what you kept.
            </p>
            <Link href="/dashboard" className="btn btn-primary !min-h-12 self-start !px-6 !text-base">
              Try it with demo data
            </Link>
          </div>
        </section>

        <section aria-label="Example month" className="rounded-xl bg-panel p-4 sm:p-8">
          <MoneyFlow income={last.income} breakdown={breakdown} />
          <p className="mt-5 text-sm text-soft">
            {monthLabel(last.month)} in the demo account. {top.category} took {fmtShort(top.total)}.
          </p>
        </section>

        <section className="grid items-center gap-8 py-20 sm:py-28 lg:grid-cols-[1fr_1.7fr] lg:gap-14">
          <div>
            <h2 className="text-3xl sm:text-4xl">Turn your year around and look at it</h2>
            <p className="mt-4 max-w-md text-soft">
              Eleven months of income and spending as 3D bars. Drag to turn them and hover for the amounts. In the dashboard, picking a month opens it.
            </p>
          </div>
          <YearScene summary={summary} />
        </section>

        <section className="grid gap-x-14 gap-y-10 border-t border-line py-16 sm:grid-cols-2">
          <div>
            <h2 className="text-2xl">Budgets that tell you early</h2>
            <p className="mt-3 max-w-md text-soft">
              Set a monthly limit for each category. Flux sorts them by how close you are, so the one that needs attention is always first.
            </p>
          </div>
          <div>
            <h2 className="text-2xl">Fix mistakes in seconds</h2>
            <p className="mt-3 max-w-md text-soft">
              Search, add and edit transactions, and undo a delete. Every chart and budget updates with the change.
            </p>
          </div>
        </section>
      </main>

      <footer className="flex flex-col gap-3 border-t border-line py-8 text-sm text-soft sm:flex-row sm:justify-between">
        <p>Built with Next.js, TypeScript, Apollo GraphQL and Three.js.</p>
        <p>Demo data only. Changes you make are temporary.</p>
      </footer>
    </div>
  );
}
