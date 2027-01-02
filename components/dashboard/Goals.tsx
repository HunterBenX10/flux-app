"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { CircleCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ADD_GOAL, DELETE_GOAL, GOALS, UPDATE_GOAL, type Goal } from "@/lib/queries";
import { fmt, fmtShort, monthLabel, todayISO } from "@/lib/format";
import { useDashboard } from "./DashboardProvider";
import Dialog from "./Dialog";

const input = ({ name, target, saved, targetDate }: Goal) => ({ name, target, saved, targetDate });

/** What to put aside each month to get there in time. Null without a future date. */
function monthlyNeed(goal: Goal) {
  const today = todayISO();
  if (!goal.targetDate || goal.saved >= goal.target || goal.targetDate <= today) return null;
  const index = (d: string) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  return (goal.target - goal.saved) / Math.max(1, index(goal.targetDate) - index(today));
}

export default function Goals() {
  const { summary, notify } = useDashboard();
  const { data, error, refetch } = useQuery(GOALS);
  const [editing, setEditing] = useState<{ goal?: Goal } | null>(null);
  const [adding, setAdding] = useState<Goal | null>(null);
  const [addGoal] = useMutation(ADD_GOAL, { refetchQueries: "active" });
  const [deleteGoal] = useMutation(DELETE_GOAL, { refetchQueries: "active" });

  const goals = data?.goals ?? [];
  const need = goals.reduce((s, g) => s + (monthlyNeed(g) ?? 0), 0);
  const full = summary.filter((s) => s.month < todayISO().slice(0, 7)).slice(-3);
  const kept = full.length ? full.reduce((s, m) => s + m.net, 0) / full.length : null;

  const remove = async (goal: Goal) => {
    const restore = async () => {
      try {
        await addGoal({ variables: { input: input(goal) } });
        notify({ text: `${goal.name} restored` });
      } catch {
        notify({ tone: "error", text: `Couldn't restore ${goal.name}.`, action: { label: "Retry", run: restore } });
      }
    };
    try {
      await deleteGoal({ variables: { id: goal.id } });
      notify({ text: `${goal.name} deleted`, action: { label: "Undo", run: restore } });
    } catch {
      notify({ tone: "error", text: `Couldn't delete ${goal.name}. Refresh and try again.` });
    }
  };

  return (
    <section className="rounded-xl bg-panel p-4 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="text-xl">Savings goals</h2>
        <button className="btn btn-quiet" onClick={() => setEditing({})}>
          <Plus size={16} aria-hidden="true" />
          Add goal
        </button>
      </div>
      {error && (
        <div className="flex items-center gap-4 py-4 text-soft">
          Your goals didn&apos;t load.
          <button className="btn btn-quiet" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      )}
      {data && !goals.length && <p className="py-4 text-soft">Add something you&apos;re saving for, and see what it takes each month.</p>}
      {need > 0 && kept !== null && (
        <p className="mb-6 max-w-prose text-soft">
          Your dated goals need <strong className="font-semibold text-ink">{fmtShort(need)} a month</strong>.{" "}
          {kept >= need
            ? `You've had about ${fmtShort(kept)} left over each month lately, so that fits.`
            : `You've had about ${fmtShort(Math.max(kept, 0))} left over each month lately, so you'd need to find ${fmtShort(need - Math.max(kept, 0))} more.`}
        </p>
      )}
      <ul className="divide-y divide-line">
        {goals.map((g) => {
          const need = monthlyNeed(g);
          const done = g.saved >= g.target;
          return (
            <li key={g.id} className="py-5 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 flex-1 truncate font-medium">{g.name}</span>
                <span className="text-sm tabular-nums text-soft">
                  <strong className="text-base font-semibold text-ink">{fmtShort(g.saved)}</strong> of {fmtShort(g.target)}
                </span>
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-raised"
                role="progressbar"
                aria-label={g.name}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(100, Math.round((g.saved / g.target) * 100))}
              >
                <div className="h-full origin-left rounded-full bg-in transition-transform duration-500" style={{ transform: `scaleX(${Math.min(1, g.saved / g.target)})` }} />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm text-soft">
                  {done ? (
                    <>
                      <CircleCheck size={15} className="text-in" aria-hidden="true" />
                      Goal reached
                    </>
                  ) : need !== null && g.targetDate ? (
                    `${fmtShort(need)} a month to get there by ${monthLabel(g.targetDate.slice(0, 7))}`
                  ) : g.targetDate ? (
                    `${fmt(g.target - g.saved)} to go. The date has passed.`
                  ) : (
                    `${fmt(g.target - g.saved)} to go`
                  )}
                </p>
                <span className="-mr-2 flex shrink-0 items-center">
                  {!done && (
                    <button className="min-h-9 px-2 text-sm font-semibold text-foam underline-offset-4 hover:underline" onClick={() => setAdding(g)} aria-label={`Add money to ${g.name}`}>
                      Add money
                    </button>
                  )}
                  <button className="icon-btn" aria-label={`Edit ${g.name}`} title="Edit" onClick={() => setEditing({ goal: g })}>
                    <Pencil size={16} />
                  </button>
                  <button className="icon-btn" aria-label={`Delete ${g.name}`} title="Delete" onClick={() => remove(g)}>
                    <Trash2 size={16} />
                  </button>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      {editing && <GoalDialog goal={editing.goal} onClose={() => setEditing(null)} />}
      {adding && <AddMoneyDialog goal={adding} onClose={() => setAdding(null)} />}
    </section>
  );
}

function GoalDialog({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const { notify } = useDashboard();
  const [add, adding] = useMutation(ADD_GOAL, { refetchQueries: "active" });
  const [update, updating] = useMutation(UPDATE_GOAL, { refetchQueries: "active" });
  const error = adding.error ?? updating.error;

  const save = async (e: FormEvent<HTMLFormElement>, close: () => void) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const values = {
      name: String(f.get("name")).trim(),
      target: Number(f.get("target")),
      saved: Number(f.get("saved") || 0),
      targetDate: String(f.get("targetDate")) || null,
    };
    try {
      if (goal) await update({ variables: { id: goal.id, input: values } });
      else await add({ variables: { input: values } });
    } catch {
      return; // shown in the form
    }
    notify({ text: goal ? "Changes saved" : `${values.name} added` });
    close();
  };

  return (
    <Dialog title={goal ? "Edit goal" : "Add goal"} onClose={onClose}>
      {(close) => (
        <form onSubmit={(e) => save(e, close)} className="space-y-4">
          <label className="block text-sm text-soft">
            Name
            <input name="name" required maxLength={60} defaultValue={goal?.name} autoFocus className="field mt-1" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm text-soft">
              Target amount
              <input name="target" type="number" inputMode="decimal" required min="1" max="10000000" step="0.01" defaultValue={goal?.target} className="field mt-1" />
            </label>
            <label className="block text-sm text-soft">
              Saved so far
              <input name="saved" type="number" inputMode="decimal" min="0" max="10000000" step="0.01" defaultValue={goal?.saved ?? 0} className="field mt-1" />
            </label>
          </div>
          <label className="block text-sm text-soft">
            Target date (optional)
            <input name="targetDate" type="date" defaultValue={goal?.targetDate ?? ""} className="field mt-1" />
          </label>
          <FormFooter error={error?.message} saving={adding.loading || updating.loading} label={goal ? "Save changes" : "Add goal"} onCancel={close} />
        </form>
      )}
    </Dialog>
  );
}

function AddMoneyDialog({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const { notify } = useDashboard();
  const [update, { loading, error }] = useMutation(UPDATE_GOAL, { refetchQueries: "active" });

  const save = async (e: FormEvent<HTMLFormElement>, close: () => void) => {
    e.preventDefault();
    const amount = Number(new FormData(e.currentTarget).get("amount"));
    try {
      await update({ variables: { id: goal.id, input: { ...input(goal), saved: goal.saved + amount } } });
    } catch {
      return; // shown in the form
    }
    notify({ text: `${fmt(amount)} added to ${goal.name}` });
    close();
  };

  return (
    <Dialog title={`Add to ${goal.name}`} onClose={onClose}>
      {(close) => (
        <form onSubmit={(e) => save(e, close)} className="space-y-4">
          <label className="block text-sm text-soft">
            Amount
            <input name="amount" type="number" inputMode="decimal" required min="0.01" max="1000000" step="0.01" autoFocus className="field mt-1" />
          </label>
          <p className="text-sm text-soft">This updates the goal only. It doesn&apos;t add a transaction.</p>
          <FormFooter error={error?.message} saving={loading} label="Add money" onCancel={close} />
        </form>
      )}
    </Dialog>
  );
}

function FormFooter({ error, saving, label, onCancel }: { error?: string; saving: boolean; label: string; onCancel: () => void }) {
  return (
    <>
      {error && (
        <p role="alert" className="text-sm text-over">
          That didn&apos;t save: {error}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : label}
        </button>
      </div>
    </>
  );
}
