import { useEffect, useState } from "react";
import { api, download, message } from "../services/api";
import { Notice } from "../components/notice";
import { ObjectListing } from "../components/object-listing";

type AuditPage = {
  items: Record<string, unknown>[];
  page: number;
  total: number;
};

function AuditListing() {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<AuditPage>();
  const [error, setError] = useState("");
  const current = result?.page === page ? result : undefined;
  useEffect(() => {
    let active = true;
    setError("");
    api<AuditPage>(`/audit?page=${page}`)
      .then((data) => {
        if (!active) return;
        const last = Math.max(0, Math.ceil(data.total / 10) - 1);
        if (page > last) setPage(last);
        else setResult(data);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [page]);
  return (
    <>
      <Notice error={error} />
      <ObjectListing
        name="Audit trail"
        rows={current?.items ?? []}
        serverPage={{
          page,
          total: current?.total ?? result?.total ?? 0,
          onChange: setPage,
          busy: !current,
        }}
        allExport={() => download("/audit/export.xlsx", "car-hire-audit.xlsx")}
      />
    </>
  );
}

function HealthListing() {
  const [data, setData] = useState<{
    records: number;
    cleanupPending: number;
    lastExport: Record<string, unknown>[];
  }>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api<NonNullable<typeof data>>("/data-health")
      .then((value) => {
        if (active) setData(value);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <>
      <Notice error={error} />
      {data && (
        <>
          <p>
            Live records: {data.records} | Pending file cleanup:{" "}
            {data.cleanupPending}
          </p>
          <ObjectListing
            name="Last safely stored export"
            rows={data.lastExport}
          />
        </>
      )}
    </>
  );
}

export function Evidence({ audit = false }: { audit?: boolean }) {
  return (
    <>
      <h1>{audit ? "Audit trail" : "Sync & data health"}</h1>
      <p>
        {audit
          ? "Append-only actor/action/time evidence. Sensitive payloads are represented by hashes."
          : "Android sync uses durable local outbox and revision-checked push/pull. This web client reads authoritative server data online."}
      </p>
      {audit ? <AuditListing /> : <HealthListing />}
    </>
  );
}
