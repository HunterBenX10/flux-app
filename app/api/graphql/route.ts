import { ApolloServer } from "@apollo/server";
import { startServerAndCreateNextHandler } from "@as-integrations/next";
import type { NextRequest } from "next/server";
import { resolvers, typeDefs, type Ctx } from "@/lib/graphql/schema";

const server = new ApolloServer<Ctx>({
  typeDefs,
  resolvers,
  introspection: true,
});

const handler = startServerAndCreateNextHandler<NextRequest, Ctx>(server, {
  context: async (req) => {
    const raw = req.headers.get("x-flux-session") ?? "anonymous";
    const sessionId = raw.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 64) || "anonymous";
    return { sessionId };
  },
});

export async function GET(request: NextRequest) {
  return handler(request);
}

export async function POST(request: NextRequest) {
  return handler(request);
}
