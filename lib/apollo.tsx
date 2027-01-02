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

/** The server answers 401 when someone's session ends while the page is open. */
const fetchOrSignIn: typeof fetch = async (...args) => {
  const response = await fetch(...args);
  if (response.status === 401) window.location.assign("/signin?ended=1");
  return response;
};

function makeClient(signedIn: boolean) {
  return new ApolloClient({
    link: new HttpLink({
      uri: "/api/graphql",
      headers: signedIn ? { "x-flux-account": "1" } : { "x-flux-session": getSessionId() },
      fetch: fetchOrSignIn,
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

export function ApolloWrapper({ children, signedIn, fallback }: { children: ReactNode; signedIn: boolean; fallback?: ReactNode }) {
  const [client, setClient] = useState<ApolloClient | null>(null);
  useEffect(() => setClient(makeClient(signedIn)), [signedIn]);
  if (!client) return <>{fallback ?? null}</>;
  return <ApolloProvider client={client}>{children}</ApolloProvider>;
}
