import Link from "next/link";

const FEATURES = [
  {
    title: "Spending in 3D",
    body: "Orbit a year of income and spending as 3D bars, or explore a month as an extruded category ring where height shows how much went where.",
  },
  {
    title: "Budgets that react",
    body: "Set a limit per category and watch progress bars turn amber and red as you near or pass it. Edit limits inline.",
  },
  {
    title: "Every transaction",
    body: "Search, filter, add and delete transactions. All of it runs through a typed Apollo GraphQL API, so every view stays in sync.",
  },
];

const STACK = ["React", "TypeScript", "Next.js", "Three.js", "React Three Fiber", "Apollo GraphQL", "Node.js", "Tailwind CSS"];

export default function Home() {
  return (
    <main className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-[-20rem] h-[40rem] opacity-60 blur-3xl"
        style={{ background: "radial-gradient(closest-side, #2563eb55, transparent)" }}
      />
      <section className="relative mx-auto flex max-w-5xl flex-col items-center px-6 pb-16 pt-24 text-center sm:pt-32">
        <span className="mb-6 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-slate-300">
          Personal finance, visualized
        </span>
        <h1 className="!mb-4 text-5xl font-extrabold leading-tight sm:text-6xl">
          See where your money <span className="text-blue-500">flows</span>.
        </h1>
        <p className="max-w-2xl text-lg text-slate-400">
          Flux tracks your transactions and budgets and turns your monthly spending into interactive 3D views you can
          actually explore.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/dashboard"
            className="rounded-full bg-white px-6 py-2.5 font-medium text-black transition hover:bg-blue-600 hover:text-white"
          >
            Try the live demo
          </Link>
          <a
            href="https://github.com/HunterBenX10/flux-app"
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-white/20 px-6 py-2.5 font-medium text-white transition hover:bg-white/10"
          >
            View source
          </a>
        </div>
        <p className="mt-4 text-xs text-slate-500">Demo data only. Your changes are private to your browser session.</p>
      </section>

      <section className="relative mx-auto grid max-w-5xl gap-4 px-6 pb-16 sm:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="!text-lg font-bold">{f.title}</h3>
            <p className="text-sm text-slate-400">{f.body}</p>
          </div>
        ))}
      </section>

      <section className="relative mx-auto max-w-5xl px-6 pb-24 text-center">
        <p className="mb-3 text-xs uppercase tracking-widest text-slate-500">Built with</p>
        <div className="flex flex-wrap justify-center gap-2">
          {STACK.map((s) => (
            <span key={s} className="rounded-full border border-white/10 px-3 py-1 text-sm text-slate-300">
              {s}
            </span>
          ))}
        </div>
      </section>
    </main>
  );
}
