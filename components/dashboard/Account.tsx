"use client";

import { LogIn, LogOut, UserRound } from "lucide-react";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useDashboard } from "./DashboardProvider";
import Dialog from "./Dialog";

const LINK = "inline-flex items-center gap-2 py-2 text-sm font-medium text-soft hover:text-ink disabled:opacity-50";

// A full page load, so nothing from the account stays in memory.
const leave = () => window.location.assign("/");

export function SignInLink() {
  return (
    // A full page load here too, so the dashboard starts fresh with the account.
    <a href="/signin" className={LINK}>
      <LogIn size={15} aria-hidden="true" />
      Sign in
    </a>
  );
}

export function AccountButton() {
  const { viewer } = useDashboard();
  const [open, setOpen] = useState(false);
  if (!viewer) return null;
  return (
    <>
      <button className={`${LINK} max-w-full`} onClick={() => setOpen(true)}>
        <UserRound size={15} className="shrink-0" aria-hidden="true" />
        <span className="truncate">{viewer.name || viewer.email}</span>
      </button>
      {open && <AccountDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function AccountDialog({ onClose }: { onClose: () => void }) {
  const { viewer } = useDashboard();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const run = async (action: () => Promise<{ error: { code?: string } | null }>, failed: string) => {
    setBusy(true);
    setProblem("");
    const { error } = await action().catch(() => ({ error: { code: undefined } }));
    if (!error) return leave();
    setBusy(false);
    setProblem(error.code === "SESSION_EXPIRED" || error.code === "SESSION_NOT_FRESH" ? "For your safety, sign out and back in, then delete your account." : failed);
  };

  return (
    <Dialog title="Your account" onClose={onClose}>
      {() => (
        <div className="space-y-5">
          <div className="min-w-0">
            <p className="truncate font-semibold">{viewer?.name}</p>
            <p className="truncate text-sm text-soft">{viewer?.email}</p>
          </div>
          {confirming ? (
            <div className="space-y-4 rounded-lg bg-deep p-4">
              <p>
                <strong className="font-semibold">Delete your account?</strong> This permanently removes your transactions, budgets and goals. It can&apos;t be
                undone. Use Export all on the Transactions page first if you want to keep your transactions.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  className="btn !bg-over !text-deep"
                  disabled={busy}
                  onClick={() => run(() => authClient.deleteUser(), "Your account wasn't deleted. Try again.")}
                >
                  {busy ? "Deleting…" : "Delete account"}
                </button>
                <button className="btn btn-quiet" disabled={busy} onClick={() => setConfirming(false)}>
                  Keep account
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button className="btn btn-primary" disabled={busy} onClick={() => run(() => authClient.signOut(), "You're still signed in. Try again.")}>
                <LogOut size={16} aria-hidden="true" />
                {busy ? "Signing out…" : "Sign out"}
              </button>
              <button className="py-2 text-sm font-medium text-soft hover:text-over" disabled={busy} onClick={() => setConfirming(true)}>
                Delete account
              </button>
            </div>
          )}
          {problem && (
            <p role="alert" className="text-sm text-over">
              {problem}
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}
