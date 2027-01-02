"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

const NAMES = { github: "GitHub", google: "Google" };

export default function SignIn({ providers, passwords }: { providers: ("github" | "google")[]; passwords: boolean }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState("");

  const start = async (provider: "github" | "google") => {
    setBusy(provider);
    setProblem("");
    const { error } = await authClient.signIn
      .social({ provider, callbackURL: "/dashboard", errorCallbackURL: "/signin" })
      .catch(() => ({ error: true }));
    if (!error) return; // the browser is on its way to the provider
    setProblem(`Couldn't reach ${NAMES[provider]}. Try again.`);
    setBusy(null);
  };

  return (
    <div className="mt-6 space-y-3">
      {providers.map((p, i) => (
        <button key={p} className={`btn ${i ? "btn-quiet" : "btn-primary"} !min-h-12 w-full !text-base`} disabled={!!busy} onClick={() => start(p)}>
          {busy === p ? `Opening ${NAMES[p]}…` : `Continue with ${NAMES[p]}`}
        </button>
      ))}
      {passwords && <TestAccount onProblem={setProblem} />}
      {problem && (
        <p role="alert" className="text-sm text-over">
          {problem}
        </p>
      )}
    </div>
  );
}

/** Only under `npm run dev`. Signs in, or creates the account the first time. */
function TestAccount({ onProblem }: { onProblem: (text: string) => void }) {
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    let { error } = await authClient.signIn.email({ email, password });
    if (error) ({ error } = await authClient.signUp.email({ email, password, name: email.split("@")[0] }));
    if (error) onProblem(error.message ?? "That didn't work.");
    else window.location.assign("/dashboard");
  };
  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg bg-panel p-4">
      <p className="text-sm text-soft">Test account, local development only</p>
      <input name="email" type="email" required placeholder="Email" aria-label="Email" className="field" />
      <input name="password" type="password" required minLength={8} placeholder="Password" aria-label="Password" className="field" />
      <button className="btn btn-quiet w-full">Sign in or create</button>
    </form>
  );
}
