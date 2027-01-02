import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import SignIn from "@/components/SignIn";
import { auth, canSignIn, devPasswords, providers } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in | Flux" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ended?: string; error?: string }> }) {
  if (await auth?.api.getSession({ headers: await headers() })) redirect("/dashboard");
  const { ended, error } = await searchParams;
  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col px-4 py-5">
      <Logo />
      <main className="my-auto py-10">
        <h1 className="text-4xl">Sign in to Flux</h1>
        <p className="mt-3 text-soft">Your transactions, budgets and goals are saved to your account. Only you can see them in Flux.</p>
        {(error || ended) && (
          <p role="alert" className="mt-5 rounded-lg bg-panel px-4 py-3 text-sm">
            {error ? "Sign-in didn't finish. Try again." : "Your session has ended. Sign in again to continue."}
          </p>
        )}
        {canSignIn ? <SignIn providers={providers} passwords={devPasswords} /> : <p className="mt-6">Accounts aren&apos;t available here yet.</p>}
        <Link href="/dashboard" className="mt-6 inline-block py-2 text-sm font-semibold text-foam underline-offset-4 hover:underline">
          Try the demo without an account
        </Link>
      </main>
    </div>
  );
}
