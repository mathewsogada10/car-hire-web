import { useEffect, useState } from "react";
import { list, message, save } from "../../../services/api";
import type { Row } from "../../../services/api";
import { recordContext } from "../../../services/record-context";
import { schemas } from "../schemas";
import { PAGE_SIZE } from "../../../components/pagination";

export function useEntityRecords(kind: string) {
  const initial = new URLSearchParams(location.search);
  const [query, setQuery] = useState(initial.get("q") ?? "");
  const [from, setFrom] = useState(initial.get("from") ?? "");
  const [to, setTo] = useState(initial.get("to") ?? "");
  const [status, setStatus] = useState(initial.get("status") ?? "");
  const requestedPage = Number(initial.get("page") ?? "0");
  const [page, setPage] = useState(
    Number.isSafeInteger(requestedPage) && requestedPage >= 0
      ? requestedPage
      : 0,
  );
  const [rows, setRows] = useState<Row[]>([]);
  const [references, setReferences] = useState<Row[]>([]);
  const [amountTotalMinor, setAmountTotalMinor] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const requestKey = JSON.stringify([
    kind,
    page,
    query,
    from,
    to,
    status,
    refresh,
  ]);
  const [loadedKey, setLoadedKey] = useState("");
  const current = requestKey === loadedKey;
  useEffect(() => {
    let active = true;
    const p = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries({
      q: query,
      from,
      to,
      status,
      page: String(page),
    })) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    history.replaceState(null, "", `?${p}`);
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      q: query,
      from,
      to,
      status,
      page: String(page),
      size: String(PAGE_SIZE),
    });
    const timer = setTimeout(() => {
      list(kind, params)
        .then(async (result) => {
          if (!active) return;
          const lastPage = Math.max(0, Math.ceil(result.total / PAGE_SIZE) - 1);
          if (page > lastPage) {
            setPage(lastPage);
            return;
          }
          const references =
            kind === "expenses"
              ? await recordContext(
                  result.items.flatMap((row) =>
                    schemas.expenses.fields.flatMap((field) =>
                      field.reference && row.data[field.key]
                        ? [
                            {
                              kind: field.reference,
                              id: String(row.data[field.key]),
                            },
                          ]
                        : [],
                    ),
                  ),
                  result.references,
                )
              : result.references;
          if (active) {
            setRows(result.items);
            setReferences(references);
            setAmountTotalMinor(result.amountTotalMinor);
            setTotal(result.total);
            setLoadedKey(requestKey);
            setError("");
            if (kind === "settings") setEditing(result.items[0] ?? "new");
          }
        })
        .catch((e) => {
          if (active) setError(message(e));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [kind, page, query, from, to, status, refresh, requestKey]);

  async function deleteRecord() {
    try {
      await save({
        operationId: crypto.randomUUID(),
        id: deleting!.id,
        kind,
        baseRevision: deleting!.revision,
        data: deleting!.data,
        deleted: true,
      });
      setDeleting(null);
      setRefresh((n) => n + 1);
    } catch (e) {
      setError(message(e));
      setDeleting(null);
    }
  }
  return {
    query,
    setQuery,
    from,
    setFrom,
    to,
    setTo,
    status,
    setStatus,
    page,
    setPage,
    rows: current ? rows : [],
    references: current ? references : [],
    amountTotalMinor: current ? amountTotalMinor : 0,
    total: current ? total : 0,
    error,
    loading: loading || (!current && !error),
    setRefresh,
    editing,
    setEditing,
    deleting,
    setDeleting,
    deleteRecord,
  };
}
