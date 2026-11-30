import { useMemo } from "react";
import { Pagination } from "./pagination";
import { usePagination } from "./use-pagination";
import { ExcelExport, exportTable } from "./excel-export";
import type { ExcelCell } from "./excel-export";

export function ObjectListing({
  name,
  rows,
  serverPage,
  allExport,
}: {
  name: string;
  rows: Record<string, unknown>[];
  serverPage?: {
    page: number;
    total: number;
    onChange: (page: number) => void;
    busy: boolean;
  };
  allExport?: () => Promise<void>;
}) {
  const ordered = rows;
  const localPage = usePagination(ordered);
  const page = serverPage ? { ...serverPage, items: ordered } : localPage;
  const keys = useMemo(
    () => [...new Set(rows.flatMap((row) => Object.keys(row)))],
    [rows],
  );
  const cell = (value: unknown): ExcelCell =>
    value == null
      ? null
      : typeof value === "string" ||
          typeof value === "number" ||
          typeof value === "boolean"
        ? value
        : JSON.stringify(value);
  return (
    <section className="panel" aria-label={name}>
      <h2>{name}</h2>
      <ExcelExport
        name={name}
        total={page.total}
        pageCount={page.items.length}
        disabled={serverPage?.busy}
        onExport={(all) =>
          all && allExport
            ? allExport()
            : exportTable(
                name,
                keys,
                (all ? ordered : page.items).map((row) =>
                  keys.map((key) => cell(row[key])),
                ),
              )
        }
      />
      {!rows.length ? (
        <p>No matching records.</p>
      ) : (
        <div
          className="table-wrap"
          role="region"
          aria-label={`${name} records`}
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {keys.map((key) => (
                  <th key={key}>{key.replaceAll("_", " ")}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {page.items.map((row, i) => (
                <tr key={String(row.id ?? i)}>
                  {keys.map((key) => (
                    <td key={key}>{String(cell(row[key]) ?? "—")}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination {...page} label={name} />
    </section>
  );
}
