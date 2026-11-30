export const PAGE_SIZE = 10;

export function pageNumbers(page: number, total: number): (number | "gap")[] {
  const last = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
  const numbers = [...new Set([0, last, page - 1, page, page + 1])]
    .filter((n) => n >= 0 && n <= last)
    .sort((a, b) => a - b);
  return numbers.flatMap((n, i) =>
    i > 0 && n - numbers[i - 1] > 1 ? ["gap" as const, n] : [n],
  );
}

export function Pagination({
  page,
  total,
  onChange,
  label = "Records",
  busy = false,
}: {
  page: number;
  total: number;
  onChange: (page: number) => void;
  label?: string;
  busy?: boolean;
}) {
  const last = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
  return (
    <nav
      className="pagination"
      aria-label={`${label} pagination`}
      aria-busy={busy}
    >
      <span role="status">
        {busy
          ? "Loading records..."
          : `${total ? page * PAGE_SIZE + 1 : 0}–${Math.min((page + 1) * PAGE_SIZE, total)} of ${total} records`}
      </span>
      {last > 0 && (
        <div className="pagination-pages">
          {page > 0 && (
            <button
              className="quiet"
              disabled={busy}
              onClick={() => onChange(page - 1)}
            >
              Previous
            </button>
          )}
          {pageNumbers(page, total).map((number, i) =>
            number === "gap" ? (
              <span key={`gap-${i}`} aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={number}
                className="quiet"
                aria-label={`Page ${number + 1}`}
                aria-current={page === number ? "page" : undefined}
                disabled={busy}
                onClick={() => onChange(number)}
              >
                {number + 1}
              </button>
            ),
          )}
          {page < last && (
            <button
              className="quiet"
              disabled={busy}
              onClick={() => onChange(page + 1)}
            >
              Next
            </button>
          )}
        </div>
      )}
    </nav>
  );
}
