import { useEffect, useState } from "react";
import { api, download, message, request } from "../../services/api";
import type { Row } from "../../services/api";
import { Notice } from "../../components/notice";
import { usePagination } from "../../components/use-pagination";
import { Pagination } from "../../components/pagination";
import { ExcelExport, exportTable } from "../../components/excel-export";

interface AttachmentMetadata {
  id: string;
  filename: string;
  mime: string;
  size: number;
  sha256: string;
  createdAt?: string;
}

export function Attachments({ row }: { row: Row }) {
  const [items, setItems] = useState<AttachmentMetadata[]>([]);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const page = usePagination(items, row.id);
  useEffect(() => {
    let active = true;
    api<AttachmentMetadata[]>(`/attachments?parentId=${row.id}`)
      .then((v) => {
        if (active) setItems(v);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [row.id, refresh]);
  return (
    <section>
      <h3>Receipts & attachments</h3>
      <p className="muted">
        Private PDF, PNG or JPEG. Up to 20 files, 20 MiB each.
      </p>
      <input
        aria-label="Upload attachment"
        type="file"
        accept="image/png,image/jpeg,application/pdf"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const body = new FormData();
          body.append("file", file);
          try {
            await request(`/attachments?parentId=${row.id}`, {
              method: "POST",
              body,
            });
            setRefresh((n) => n + 1);
            setError("");
          } catch (error) {
            setError(message(error));
          }
        }}
      />
      <ExcelExport
        name="Attachments"
        total={items.length}
        pageCount={page.items.length}
        onExport={(all) =>
          exportTable(
            "attachments",
            [
              "ID",
              "Parent record ID",
              "Filename",
              "Created at (UTC)",
              "Type",
              "Size (bytes)",
              "SHA-256",
            ],
            (all ? items : page.items).map((item) => [
              item.id,
              row.id,
              item.filename,
              item.createdAt ?? "",
              item.mime,
              item.size,
              item.sha256,
            ]),
          )
        }
      />
      {page.items.map((item) => (
        <button
          key={item.id}
          className="quiet"
          onClick={() => {
            download(`/attachments/${item.id}`, item.filename).catch((e) =>
              setError(message(e)),
            );
          }}
        >
          {item.filename}
        </button>
      ))}
      <Pagination {...page} label="Attachments" />
      <Notice error={error} />
    </section>
  );
}
