import { useMemo, useState } from "react";
import { FilterSection } from "../../components/filter-section";
import { Notice } from "../../components/notice";
import { useReportVehicles } from "./use-report-vehicles";

export function ReportFilters({
  from,
  to,
  onFrom,
  onTo,
  value,
  onChange,
}: {
  from: string;
  to: string;
  onFrom: (date: string) => void;
  onTo: (date: string) => void;
  value: string;
  onChange: (id: string) => void;
}) {
  const [defaults] = useState({ from, to });
  const { vehicles, loading, error } = useReportVehicles();
  const options = useMemo(
    () =>
      [...vehicles].sort((a, b) =>
        String(a.data.registration).localeCompare(String(b.data.registration)),
      ),
    [vehicles],
  );
  return (
    <>
      <FilterSection
        activeFilters={[
          `From: ${from}`,
          `Through: ${to}`,
          ...(value
            ? [
                String(
                  options.find((row) => row.id === value)?.data.registration ??
                    "Vehicle unavailable",
                ),
              ]
            : []),
        ]}
        clearLabel="Reset"
        onClear={() => {
          onFrom(defaults.from);
          onTo(defaults.to);
          onChange("");
        }}
      >
        <div className="filters">
          <label>
            From
            <input
              type="date"
              value={from}
              onChange={(e) => onFrom(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={to}
              onChange={(e) => onTo(e.target.value)}
            />
          </label>
          <div className="reference report-vehicle-filter">
            <label>
              Search vehicle
              <select
                aria-label="Search vehicle"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                disabled={loading || !!error}
              >
                <option value="">
                  {loading ? "Loading vehicles..." : "All vehicles"}
                </option>
                {options.map((row) => (
                  <option key={row.id} value={row.id}>
                    {String(row.data.registration)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </FilterSection>
      <Notice error={error} />
    </>
  );
}
