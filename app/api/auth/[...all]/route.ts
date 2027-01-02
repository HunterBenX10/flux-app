import { auth } from "@/lib/auth";

const handler = (request: Request) =>
  auth ? auth.handler(request) : Response.json({ message: "Sign-in isn't set up here" }, { status: 404 });

export { handler as GET, handler as POST };
