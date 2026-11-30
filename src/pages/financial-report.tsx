import { useState } from "react";
import { useMemo } from "react";
import { Pagination } from "../components/pagination";
import { usePagination } from "../components/use-pagination";
import { ExcelExport, exportTable } from "../components/excel-export";
import { Notice } from "../components/notice";
import { displayMoney } from "../utilities/money";
import { FinancialLineChart } from "../features/reports/financial-line-chart";
import { ReportVehicleFilter } from "../features/reports/report-vehicle-filter";
import { useMonthlyReport } from "../features/reports/use-monthly-report";
import { financialSeries } from "../features/reports/monthly-report";
import type { FinancialSeriesKey } from "../features/reports/monthly-report";
import "../styles/financial-report.css";

export function FinancialReport() {
  const [selectedSeries, setSelectedSeries] = useState<FinancialSeriesKey[]>(
    () => financialSeries.map((series) => series.key),
  );
  const { from, setFrom, to, setTo, vehicleId, setVehicle, report, error } =
    useMonthlyReport();
  const months = useMemo(() => [...(report?.months ?? [])].reverse(), [report]);
  const page = usePagination(months, `${from}|${to}|${vehicleId}`);
  return (
    <>
      <h1>Financial report</h1>
      <p>
        Monthly cash-basis trend in KES. Payments received are net of refunds;
        security deposits and deposit applications are excluded. Net profit =
        payments received - paid expenses. This is not recognized-revenue
        profit.
      </p>
      <p className="muted">
        Choose any financial year or other period. Empty months show zero, and
        partial months include only the selected dates. Expenses use paid date,
        falling back to business date when absent.
      </p>
      <div className="filters">
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Through
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <ReportVehicleFilter value={vehicleId} onChange={setVehicle} />
      </div>
      <Notice error={error} />
      {!report && !error && (
        <p role="status">Loading monthly financial trend...</p>
      )}
      {report && (
        <>
          <section className="panel" aria-label="Monthly financial chart">
            <FinancialLineChart
              months={report.months}
              selectedSeries={selectedSeries}
              onSelectedSeriesChange={setSelectedSeries}
            />
          </section>
          <h2>Monthly amounts (KES)</h2>
          <ExcelExport
            name="Monthly amounts"
            total={months.length}
            pageCount={page.items.length}
            onExport={(all) =>
              exportTable(
                "monthly-financials",
                [
                  "Month",
                  "Payments received (KES)",
                  "Paid expenses (KES)",
                  "Net profit (KES)",
                ],
                (all ? months : page.items).map((month) => [
                  month.month,
                  month.paymentsReceivedMinor / 100,
                  month.expensesPaidMinor / 100,
                  month.netProfitMinor / 100,
                ]),
              )
            }
          />
          <div
            className="table-wrap"
            role="region"
            aria-label="Monthly financial amounts"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  {financialSeries.map((s) => (
                    <th key={s.key}>{s.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {page.items.map((month) => (
                  <tr key={month.month}>
                    <th scope="row">{month.month}</th>
                    {financialSeries.map((s) => (
                      <td key={s.key}>{displayMoney(month[s.key])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...page} label="Monthly amounts" />
        </>
      )}
    </>
  );
}
