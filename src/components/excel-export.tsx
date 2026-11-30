import { useState } from "react";
import { download, message } from "../services/api";
import { Notice } from "./notice";

export type ExcelCell = string | number | boolean | null;

export async function exportTable(
  name: string,
  headers: string[],
  rows: ExcelCell[][],
) {
  await download("/spreadsheets", `car-hire-${name}.xlsx`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ headers, rows }),
  });
}

export function ExcelExport({
  name,
  total,
  pageCount,
  disabled = false,
  onExport,
}: {
  name: string;
  total: number;
  pageCount: number;
  disabled?: boolean;
  onExport: (all: boolean) => Promise<void>;
}) {
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="excel-export">
      <label>
        Export scope
        <select
          aria-label={`${name} export scope`}
          value={all ? "all" : "page"}
          disabled={disabled || busy || !total}
          onChange={(e) => setAll(e.target.value === "all")}
        >
          <option value="page">This page ({pageCount})</option>
          <option value="all">All matching records ({total})</option>
        </select>
      </label>
      <button
        disabled={disabled || busy || !total}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await onExport(all);
          } catch (e) {
            setError(message(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Exporting..." : "Export Excel"}
      </button>
      <Notice error={error} />
    </div>
  );
}
