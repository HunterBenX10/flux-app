"use client";

import { ApolloClient, HttpLink, InMemoryCache } from "@apollo/client";
import { ApolloProvider } from "@apollo/client/react";
import { useEffect, useState, type ReactNode } from "react";

function getSessionId() {
  const KEY = "flux-session";
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "anonymous";
  }
}

function makeClient() {
  return new ApolloClient({
    link: new HttpLink({
      uri: "/api/graphql",
      headers: { "x-flux-session": getSessionId() },
    }),
    cache: new InMemoryCache({
      typePolicies: {
        // A budget's "spent" depends on the month, so months must not share one
        // cached object per category.
        Budget: { keyFields: false },
        Insight: { keyFields: false },
      },
    }),
    defaultOptions: {
      // Serve from the normalized cache first, then quietly refresh.
      watchQuery: { fetchPolicy: "cache-and-network", nextFetchPolicy: "cache-first" },
    },
  });
}

export function ApolloWrapper({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const [client, setClient] = useState<ApolloClient | null>(null);
  useEffect(() => setClient(makeClient()), []);
  if (!client) return <>{fallback ?? null}</>;
  return <ApolloProvider client={client}>{children}</ApolloProvider>;
}
