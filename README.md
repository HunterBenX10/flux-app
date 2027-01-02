# Flux

**Live demo:** https://flux-app-drab.vercel.app

Flux is a personal finance dashboard. It tracks transactions and budgets and turns monthly spending into interactive 3D views.

![stack](https://img.shields.io/badge/React-19-61dafb) ![ts](https://img.shields.io/badge/TypeScript-5-3178c6) ![three](https://img.shields.io/badge/Three.js-R3F-black) ![apollo](https://img.shields.io/badge/Apollo-GraphQL-311c87)

## Features

- **Money flow**: income streams into each spending category and whatever is left over. Select a category to see its transactions.
- **Your year in 3D**: income and spending bars for each month, built with Three.js / React Three Fiber. Drag to turn them, hover for amounts and click a month to open it.
- **This month in 3D**: an extruded category ring where taller, brighter slices mean more spent.
- **Fair comparisons**: a month still in progress is compared with the same days of the month before.
- **Budgets**: a monthly limit for each category, sorted by how close you are to it.
- **Transactions**: search, filter, add, edit and delete, with undo. Every change runs through GraphQL mutations and updates every view.
- **Performance**: the Three.js scene is code-split with `next/dynamic`, and the landing page only downloads it when you scroll near it.

## Architecture

```
app/
  page.tsx               landing page, built from the real demo data
  dashboard/             overview, transactions and budgets pages
  api/graphql/route.ts   Apollo Server 5 running as a Node.js route handler
lib/graphql/
  schema.ts              typeDefs + resolvers (queries, mutations, aggregation)
  seed.ts                deterministic 12-month demo data generator
lib/queries.ts           typed GraphQL documents used by the client
components/charts/       money flow and sparkline (SVG)
components/three/        React Three Fiber scenes
components/dashboard/    shared state, navigation, transactions and budgets UI
```

The GraphQL API runs in the same Next.js deployment, so a single free Vercel project hosts the frontend and the backend together. Each visitor gets an isolated in-memory demo dataset, keyed by a session id stored in `localStorage`. Visitors can't see each other's changes, and the data resets when the server restarts.

Try the API: `POST /api/graphql`

```graphql
query {
  monthlySummary { month income expenses net }
  categoryBreakdown(month: "2026-12") { category total }
}
```

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
```

## Deploy (free)

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. Choose **Add New → Project**, import `flux-app`, and keep the default settings.
3. Click **Deploy**. You'll get a URL like `flux-app-xxxx.vercel.app`. You can rename it under Settings → Domains.
