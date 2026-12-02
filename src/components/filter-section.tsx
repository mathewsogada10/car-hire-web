import { useId, useState } from "react";
import type { ReactNode } from "react";

export function FilterSection({
  activeFilters,
  onClear,
  clearLabel = "Clear",
  children,
}: {
  activeFilters: string[];
  onClear: () => void;
  clearLabel?: string;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return (
    <section className="filter-section" aria-label="Record filters">
      <div className="filter-section-heading">
        <button
          className="quiet filter-toggle"
          aria-label="Filters"
          aria-expanded={expanded}
          aria-controls={id}
          aria-describedby={`${id}-summary`}
          onClick={() => setExpanded(!expanded)}
        >
          <span>Filters ({activeFilters.length} active)</span>
          <span aria-hidden="true">{expanded ? "Hide -" : "Show +"}</span>
        </button>
        {activeFilters.length > 0 && (
          <button className="quiet" onClick={onClear}>
            {clearLabel}
          </button>
        )}
      </div>
      <p className="filter-summary" id={`${id}-summary`}>
        {activeFilters.join(" | ") || "All records"}
      </p>
      <div id={id} hidden={!expanded}>
        {children}
      </div>
    </section>
  );
}
