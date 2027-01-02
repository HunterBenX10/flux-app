# Flux

**Live demo:** https://flux-app-drab.vercel.app

Flux is a personal finance dashboard. It tracks transactions and budgets and turns monthly spending into interactive 3D views.

![stack](https://img.shields.io/badge/React-19-61dafb) ![ts](https://img.shields.io/badge/TypeScript-5-3178c6) ![three](https://img.shields.io/badge/Three.js-R3F-black) ![apollo](https://img.shields.io/badge/Apollo-GraphQL-311c87)

## Features

- **3D 12-month trend**: income and spending bars for each month, built with Three.js / React Three Fiber. You can orbit, zoom, hover for amounts and click a month to open it.
- **3D category ring**: an extruded donut for the selected month. Slice height shows how much was spent, and clicking a slice filters the transaction list.
- **Budgets**: a limit for each category, editable inline, with progress bars that warn as you get close and show how far over you are.
- **Transactions**: search, filter by category, paginate, add and delete. Every change runs through GraphQL mutations and updates every view.
- **Performance**: the Three.js scene is code-split with `next/dynamic` and loads only on the dashboard. Apollo's normalized `InMemoryCache` (cache-and-network → cache-first) keeps month switching instant.

## Architecture

```
app/
  page.tsx               landing page
  dashboard/page.tsx     dashboard (client, wrapped in ApolloProvider)
  api/graphql/route.ts   Apollo Server 5 running as a Node.js route handler
lib/graphql/
  schema.ts              typeDefs + resolvers (queries, mutations, aggregation)
  seed.ts                deterministic 12-month demo data generator
lib/queries.ts           typed GraphQL documents used by the client
components/three/        React Three Fiber scenes
components/dashboard/    stats, budgets, transactions UI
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
