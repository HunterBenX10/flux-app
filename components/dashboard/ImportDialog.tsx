"use client";

import { useMutation } from "@apollo/client/react";
import { Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { guessColumns, parseAmount, parseCsv, toTransactions, type Columns } from "@/lib/csv";
import { IMPORT_TRANSACTIONS } from "@/lib/queries";
import { dayLabel, fmt } from "@/lib/format";
import { useDashboard } from "./DashboardProvider";
import Dialog from "./Dialog";

const MAX_ROWS = 2000;

interface LoadedFile {
  name: string;
  header: string[];
  body: string[][];
}

export default function ImportDialog({ onClose }: { onClose: () => void }) {
  const { notify, setMonth, setCategory, viewer } = useDashboard();
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [columns, setColumns] = useState<Columns | null>(null);
  const [positiveIsSpending, setPositiveIsSpending] = useState(false);
  const [problem, setProblem] = useState("");
  const [run, { loading, error }] = useMutation(IMPORT_TRANSACTIONS, { refetchQueries: "active" });

  const preview = useMemo(
    () => (file && columns ? toTransactions(file.body, columns, positiveIsSpending) : null),
    [file, columns, positiveIsSpending],
  );

  const open = async (picked: File | undefined) => {
    if (!picked) return;
    setProblem("");
    setFile(null);
    if (picked.size > 5_000_000) return setProblem("That file is over 5 MB. Export a shorter date range and try again.");
    const [header, ...body] = parseCsv(await picked.text());
    if (!header || header.length < 2 || !body.length)
      return setProblem("That doesn't look like a CSV of transactions. It needs a heading row, then one row per transaction.");
    const guess = guessColumns(header);
    // With no minus signs and no type column, the amounts are almost certainly purchases.
    const allPositive = guess.amount >= 0 && guess.type < 0 && body.every((r) => !(parseAmount(r[guess.amount]) < 0));
    setPositiveIsSpending(allPositive);
    setColumns(guess);
    setFile({ name: picked.name, header, body });
  };

  const save = async (close: () => void) => {
    if (!preview) return;
    try {
      const { data } = await run({ variables: { input: preview.rows } });
      const result = data!.importTransactions;
      if (result.latestMonth) {
        setMonth(result.latestMonth);
        setCategory(null);
      }
      const skipped = result.duplicates ? `, ${result.duplicates} already there` : "";
      notify({ text: `${result.added} ${result.added === 1 ? "transaction" : "transactions"} imported${skipped}` });
      close();
    } catch {
      // shown in the dialog
    }
  };

  const split = !!columns && columns.amount < 0 && (columns.debit >= 0 || columns.credit >= 0);
  const fields: [keyof Columns, string][] = split
    ? [["date", "Date"], ["description", "Description"], ["debit", "Money out"], ["credit", "Money in"]]
    : [["date", "Date"], ["description", "Description"], ["amount", "Amount"]];
  const tooMany = !!preview && preview.rows.length > MAX_ROWS;

  return (
    <Dialog title="Import transactions" onClose={onClose}>
      {(close) => (
        <div className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg bg-deep px-4 py-6 text-center focus-within:outline-2 focus-within:outline-foam">
            <Upload size={20} className="text-soft" aria-hidden="true" />
            <span className="font-semibold">{file ? file.name : "Choose a CSV file"}</span>
            <span className="text-sm text-soft">{file ? "Choose a different file" : "Most banks let you download one from your account page."}</span>
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => open(e.target.files?.[0])} />
          </label>
          <p className="text-sm text-soft">{viewer ? "Saved to your account. Flux is a portfolio project, so use sample data rather than your real bank history." : "This is a public demo. Use sample data instead of your real bank history."}</p>
          {problem && (
            <p role="alert" className="text-sm text-over">
              {problem}
            </p>
          )}

          {file && columns && preview && (
            <>
              <div className="grid grid-cols-2 gap-3">
                {fields.map(([key, label]) => (
                  <label key={key} className="block text-sm text-soft">
                    {label} column
                    <select value={columns[key]} onChange={(e) => setColumns({ ...columns, [key]: Number(e.target.value) })} className="field mt-1">
                      <option value={-1}>Not set</option>
                      {file.header.map((h, i) => (
                        <option key={i} value={i}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              {!split && columns.type < 0 && (
                <label className="flex items-center gap-2.5 text-sm">
                  <input type="checkbox" checked={positiveIsSpending} onChange={(e) => setPositiveIsSpending(e.target.checked)} className="h-4 w-4 accent-foam" />
                  Positive amounts are money out
                </label>
              )}

              {preview.rows.length > 0 && (
                <ul className="divide-y divide-line rounded-lg bg-deep px-3 text-sm" aria-label="Preview">
                  {preview.rows.slice(0, 4).map((r, i) => (
                    <li key={i} className="flex gap-3 py-2">
                      <span className="w-14 shrink-0 text-soft">{dayLabel(r.date)}</span>
                      <span className="min-w-0 flex-1 truncate">{r.description}</span>
                      <span className="font-semibold tabular-nums">
                        {r.type === "INCOME" ? "+" : "−"}
                        {fmt(r.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-sm text-soft">
                {preview.rows.length} ready to import.
                {preview.skipped > 0 && ` ${preview.skipped} can't be read and will be skipped.`} Any already in Flux won&apos;t be added twice.
              </p>
              {tooMany && (
                <p role="alert" className="text-sm text-over">
                  You can import up to {MAX_ROWS.toLocaleString()} at a time. Export a shorter date range and try again.
                </p>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-over">
              Nothing was imported: {error.message}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button className="btn btn-quiet" onClick={close}>
              Cancel
            </button>
            <button className="btn btn-primary" disabled={!preview?.rows.length || tooMany || loading} onClick={() => save(close)}>
              {loading ? "Importing…" : preview?.rows.length ? `Import ${preview.rows.length}` : "Import"}
            </button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
