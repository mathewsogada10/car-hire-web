import { useEffect, useState } from "react";
import { PAGE_SIZE } from "./pagination";

export function usePagination<T>(rows: readonly T[], resetKey = "") {
  const [position, setPosition] = useState({ key: resetKey, page: 0 });
  const last = Math.max(0, Math.ceil(rows.length / PAGE_SIZE) - 1);
  const page = position.key === resetKey ? Math.min(position.page, last) : 0;
  useEffect(() => {
    if (position.key !== resetKey || position.page !== page)
      setPosition({ key: resetKey, page });
  }, [page, resetKey, position]);
  return {
    page,
    total: rows.length,
    items: rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    onChange: (next: number) =>
      setPosition({ key: resetKey, page: Math.max(0, Math.min(next, last)) }),
  };
}
