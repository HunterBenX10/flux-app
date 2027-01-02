"use client";

import { Plus, Upload } from "lucide-react";
import { useState } from "react";
import { useDashboard } from "./DashboardProvider";
import ImportDialog from "./ImportDialog";

/** What a new account sees until it has a transaction. */
export default function Welcome() {
  const { openForm } = useDashboard();
  const [importing, setImporting] = useState(false);
  return (
    <section className="rounded-xl bg-panel px-4 py-14 sm:px-10">
      <h2 className="text-2xl">Add your first transactions</h2>
      <p className="mt-3 max-w-prose text-soft">
        Import a CSV file or add one by hand. Your money flow, insights and forecast build up from there.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <button className="btn btn-primary" onClick={() => setImporting(true)}>
          <Upload size={16} aria-hidden="true" />
          Import CSV
        </button>
        <button className="btn btn-quiet" onClick={() => openForm()}>
          <Plus size={16} aria-hidden="true" />
          Add transaction
        </button>
      </div>
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
    </section>
  );
}
