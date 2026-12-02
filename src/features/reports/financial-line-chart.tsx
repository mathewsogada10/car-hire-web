import { useEffect, useId, useRef, useState } from "react";
import { displayMoney } from "../../utilities/money";
import { financialSeries } from "./monthly-report";
import type { FinancialMonth, FinancialSeriesKey } from "./monthly-report";

export function FinancialLineChart({
  months,
  selectedSeries,
  onSelectedSeriesChange,
}: {
  months: FinancialMonth[];
  selectedSeries: FinancialSeriesKey[];
  onSelectedSeriesChange: (selected: FinancialSeriesKey[]) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [selection, setSelection] = useState<{
    months: FinancialMonth[];
    index: number;
  }>();
  const id = useId();
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const resize = new ResizeObserver(([entry]) =>
      setWidth(Math.max(240, entry.contentRect.width)),
    );
    resize.observe(element);
    return () => resize.disconnect();
  }, []);
  const visibleSeries = financialSeries.filter((series) =>
    selectedSeries.includes(series.key),
  );
  const selectedIndex = selection?.months === months ? selection.index : -1;
  const selectedMonth = months[selectedIndex];
  const selectMonth = (index: number) => setSelection({ months, index });
  const values = months.flatMap((month) =>
    visibleSeries.map((series) => month[series.key]),
  );
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values) || 100;
  const left = 64,
    right = width - 18,
    top = 20,
    bottom = 240;
  const x = (index: number) =>
    months.length === 1
      ? (left + right) / 2
      : left + ((right - left) * index) / (months.length - 1);
  const y = (value: number) =>
    bottom - ((value - low) / (high - low)) * (bottom - top);
  const labelCount = Math.min(months.length, width < 500 ? 3 : 6);
  const labelIndices = new Set(
    Array.from({ length: labelCount }, (_, index) =>
      Math.round((index * (months.length - 1)) / Math.max(1, labelCount - 1)),
    ),
  );
  const axis = new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  return (
    <div className="financial-chart" ref={container}>
      <ul className="chart-legend" aria-label="Chart series">
        {financialSeries.map((series) => (
          <li key={series.key} className={series.className}>
            <label>
              <input
                type="checkbox"
                aria-label={series.label}
                checked={selectedSeries.includes(series.key)}
                onChange={(event) =>
                  onSelectedSeriesChange(
                    event.target.checked
                      ? [...selectedSeries, series.key]
                      : selectedSeries.filter((key) => key !== series.key),
                  )
                }
              />
              <span>
                {series.label} (
                {series.dash === undefined
                  ? "solid"
                  : series.key === "expensesPaidMinor"
                    ? "dashed"
                    : "dotted"}
                )
              </span>
            </label>
          </li>
        ))}
      </ul>
      {visibleSeries.length === 0 ? (
        <p role="status">Select at least one line to display the chart.</p>
      ) : (
        <>
          <p className="chart-hint">
            Tap a point or month to see exact figures.
          </p>
          <svg
            role="group"
            aria-labelledby={`${id}-title ${id}-description`}
            viewBox={`0 0 ${width} 290`}
          >
            <title id={`${id}-title`}>Monthly financial trend</title>
            <desc id={`${id}-description`}>
              {visibleSeries.map((series) => series.label).join(", ")} by month.
              Select a month to show exact figures, or use the table below.
              Amounts in KES.
            </desc>
            <text x="0" y="12" className="chart-axis">
              KES
            </text>
            {[0, 1, 2, 3, 4].map((tick) => {
              const value = low + ((high - low) * tick) / 4;
              return (
                <g key={tick}>
                  <line
                    x1={left}
                    x2={right}
                    y1={y(value)}
                    y2={y(value)}
                    className="chart-grid"
                  />
                  <text
                    x={left - 8}
                    y={y(value) + 4}
                    textAnchor="end"
                    className="chart-axis"
                  >
                    {axis.format(value / 100)}
                  </text>
                </g>
              );
            })}
            <line
              x1={left}
              x2={right}
              y1={y(0)}
              y2={y(0)}
              className="chart-zero"
            />
            {selectedMonth && (
              <line
                x1={x(selectedIndex)}
                x2={x(selectedIndex)}
                y1={top}
                y2={bottom}
                className="chart-selection"
              />
            )}
            {visibleSeries.map((series) => (
              <g key={series.key} className={series.className}>
                <polyline
                  data-testid={`trend-${series.key}`}
                  points={months
                    .map(
                      (month, index) => `${x(index)},${y(month[series.key])}`,
                    )
                    .join(" ")}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeDasharray={series.dash}
                />
                {months.map((month, index) => (
                  <circle
                    key={month.month}
                    cx={x(index)}
                    cy={y(month[series.key])}
                    r={index === selectedIndex ? 5 : 3}
                    fill={
                      index === selectedIndex
                        ? "var(--surface)"
                        : "currentColor"
                    }
                    stroke="currentColor"
                    strokeWidth={index === selectedIndex ? 3 : 0}
                  >
                    <title>
                      {month.month}: {series.label}{" "}
                      {displayMoney(month[series.key])}
                    </title>
                  </circle>
                ))}
              </g>
            ))}
            {months.map(
              (month, index) =>
                labelIndices.has(index) && (
                  <text
                    key={month.month}
                    x={x(index)}
                    y="270"
                    textAnchor={
                      index === 0
                        ? "start"
                        : index === months.length - 1
                          ? "end"
                          : "middle"
                    }
                    className="chart-axis"
                  >
                    {month.month}
                  </text>
                ),
            )}
            {months.map((month, index) => {
              const start =
                index === 0 ? left - 12 : (x(index - 1) + x(index)) / 2;
              const end =
                index === months.length - 1
                  ? right + 12
                  : (x(index) + x(index + 1)) / 2;
              return (
                <rect
                  key={month.month}
                  className="chart-month-target"
                  role="button"
                  tabIndex={index === Math.max(0, selectedIndex) ? 0 : -1}
                  aria-label={`Show figures for ${month.month}`}
                  aria-pressed={index === selectedIndex}
                  x={start}
                  y={top - 12}
                  width={end - start}
                  height={282 - top}
                  onClick={() => selectMonth(index)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      selectMonth(index);
                    }
                    if (
                      event.key === "ArrowLeft" ||
                      event.key === "ArrowRight"
                    ) {
                      event.preventDefault();
                      const next = Math.max(
                        0,
                        Math.min(
                          months.length - 1,
                          index + (event.key === "ArrowRight" ? 1 : -1),
                        ),
                      );
                      selectMonth(next);
                      const targets =
                        event.currentTarget.parentElement?.querySelectorAll<SVGRectElement>(
                          ".chart-month-target",
                        );
                      targets?.[next]?.focus();
                    }
                  }}
                />
              );
            })}
          </svg>
          {selectedMonth && (
            <section
              className="chart-point-details"
              aria-label="Selected month figures"
            >
              <div role="status">
                <strong>{selectedMonth.month} | Monthly totals (KES)</strong>
                <dl>
                  {visibleSeries.map((series) => (
                    <div key={series.key}>
                      <dt>{series.label}</dt>
                      <dd>{displayMoney(selectedMonth[series.key])}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <button className="quiet" onClick={() => setSelection(undefined)}>
                Close point details
              </button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
