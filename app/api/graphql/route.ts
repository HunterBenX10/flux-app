import { ApolloServer } from "@apollo/server";
import { unwrapResolverError } from "@apollo/server/errors";
import { startServerAndCreateNextHandler } from "@as-integrations/next";
import { GraphQLError } from "graphql";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
import { accountRepo, demoRepo, resetDemo } from "@/lib/graphql/repo";
import { resolvers, typeDefs, type Ctx } from "@/lib/graphql/schema";

const server = new ApolloServer<Ctx>({
  typeDefs,
  resolvers,
  introspection: true,
  formatError: (formatted, error) => {
    // Our own messages are written for people. Anything else stays in the server log.
    if (formatted.extensions?.code !== "INTERNAL_SERVER_ERROR" || isOurs(error)) return formatted;
    console.error(error);
    return { ...formatted, message: "Something went wrong on our side. Try again.", extensions: { code: "INTERNAL_SERVER_ERROR" } };
  },
});

const isOurs = (error: unknown) => unwrapResolverError(error) instanceof GraphQLError;

const handler = startServerAndCreateNextHandler<NextRequest, Ctx>(server, {
  context: async (req) => {
    const session = await auth?.api.getSession({ headers: req.headers });
    if (session && pool) {
      const { id, name, email } = session.user;
      return { repo: accountRepo(pool, id), viewer: { name, email }, resetDemo: () => {} };
    }
    // The page thinks it's signed in, so don't quietly save to the demo instead.
    if (req.headers.get("x-flux-account")) {
      throw new GraphQLError("Your session has ended. Sign in again to continue.", {
        extensions: { code: "UNAUTHENTICATED", http: { status: 401 } },
      });
    }
    const raw = req.headers.get("x-flux-session") ?? "anonymous";
    const sessionId = raw.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 64) || "anonymous";
    return { repo: demoRepo(sessionId), viewer: null, resetDemo: () => void resetDemo(sessionId) };
  },
});

export async function GET(request: NextRequest) {
  return handler(request);
}

export async function POST(request: NextRequest) {
  return handler(request);
}
