import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { Row } from "../src/services/api";
import { displayMoney } from "../src/utilities/money";

async function listings(page: Page, count = 21, kind = "customers") {
  const state = {
    rows: Array.from(
      { length: count },
      (_, i): Row => ({
        id: randomUUID(),
        kind,
        revision: 1,
        createdAt: `2026-01-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
        updatedAt: "2030-01-01T00:00:00Z",
        deletedAt: null,
        data: {
          name: `Customer ${i + 1}`,
          phone: "0012345",
          notes: i < 11 ? "chosen" : "other",
          date: `2026-01-${String(i + 1).padStart(2, "0")}`,
          status:
            kind === "hires"
              ? "Booked"
              : kind === "payments"
                ? "Received"
                : "Paid",
        },
      }),
    ).reverse(),
    exports: [] as {
      scope: string | null;
      ids: string | null;
      query: string | null;
      timeZone: string | null;
    }[],
    tables: [] as { headers: string[]; rows: unknown[][] }[],
  };
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace("/api/v1", "");
    if (path === "/auth/me")
      return route.fulfill({ json: { username: "owner" } });
    if (path === "/auth/csrf")
      return route.fulfill({
        json: { token: "test", headerName: "X-CSRF-TOKEN" },
      });
    if (path === `/records/${kind}/export.xlsx`) {
      state.exports.push({
        scope: url.searchParams.get("scope"),
        ids: url.searchParams.get("ids"),
        query: url.searchParams.get("q"),
        timeZone: url.searchParams.get("timeZone"),
      });
      return route.fulfill({
        contentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        body: "download-request-probe",
      });
    }

    if (path === "/spreadsheets") {
      state.tables.push(route.request().postDataJSON());
      return route.fulfill({
        contentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        body: "download-request-probe",
      });
    }
    if (path === "/changes") {
      const change = route.request().postDataJSON();
      const row = state.rows.find((row) => row.id === change.id)!;
      state.rows = state.rows.filter((row) => row.id !== change.id);
      return route.fulfill({
        json: {
          outcome: "Accepted",
          record: { ...row, revision: 2, deletedAt: "2030-01-01T00:00:00Z" },
        },
      });
    }
    if (path.startsWith("/records/")) {
      const current =
        path === `/records/${kind}`
          ? state.rows.filter(
              (row) =>
                !url.searchParams.get("q") ||
                String(row.data.notes).includes(url.searchParams.get("q")!),
            )
          : [];
      const index = Number(url.searchParams.get("page") ?? 0),
        size = Number(url.searchParams.get("size") ?? 10);
      return route.fulfill({
        json: {
          items: current.slice(index * size, (index + 1) * size),
          references: [],
          total: current.length,
          amountTotalMinor: 0,
          page: index,
          size,
        },
      });
    }

    return route.fulfill({
      status: 500,
      json: { message: `Unexpected test request ${path}` },
    });
  });
  return state;
}

for (const kind of [
  "hires",
  "payments",
  "expenses",
  "maintenance",
  "readings",
  "damages",
]) {
  test(`${kind} filters collapse without losing criteria, page or export scope and clear together`, async ({
    page,
  }) => {
    const state = await listings(page, 21, kind);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/?view=${kind}`);
    const toggle = page.getByRole("button", {
      name: "Filters",
      exact: true,
    });
    const search = page.getByRole("textbox", {
      name: "Search",
      exact: true,
    });
    const section = page.getByRole("region", { name: "Record filters" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(search).toBeHidden();
    await expect(page.locator("tbody tr")).toHaveCount(10);
    const collapsedHeight = (await section.boundingBox())!.height;
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect((await section.boundingBox())!.height).toBeGreaterThan(
      collapsedHeight,
    );
    await search.fill("chosen");
    await page.getByLabel("From", { exact: true }).fill("2026-01-01");
    await page.getByLabel("Through", { exact: true }).fill("2026-01-21");
    const status = page.getByRole("combobox", {
      name: "Status",
      exact: true,
    });
    const hasStatus = (await status.count()) > 0;
    if (hasStatus) await status.selectOption({ index: 1 });
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await toggle.click();
    await expect(toggle).toContainText(`${hasStatus ? 4 : 3} active`);
    await expect(section.locator(".filter-summary")).toContainText(
      "Search: chosen",
    );
    await expect(section.locator(".filter-summary")).toContainText(
      "Through: 2026-01-21",
    );
    await expect(search).toBeHidden();
    await expect(page.locator("tbody tr")).toHaveCount(1);
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Export Excel", exact: true })
      .click();
    await download;
    expect(state.exports.at(-1)?.query).toBe("chosen");
    expect(state.exports.at(-1)?.ids).toBe(
      state.rows.filter((row) => row.data.notes === "chosen")[10].id,
    );
    await toggle.click();
    await expect(search).toHaveValue("chosen");
    await expect(page.getByLabel("From", { exact: true })).toHaveValue(
      "2026-01-01",
    );
    await toggle.click();
    await section.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toContainText("0 active");
    await expect(section).toContainText("All records");
    await expect(page.locator("tbody tr")).toHaveCount(10);
    await expect(
      page.getByRole("button", { name: "Previous", exact: true }),
    ).toHaveCount(0);
    await toggle.click();
    await expect(search).toHaveValue("");
    await expect(page.getByLabel("From", { exact: true })).toHaveValue("");
    await expect(page.getByLabel("Through", { exact: true })).toHaveValue("");
    if (hasStatus) await expect(status).toHaveValue("");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
}

for (const kind of ["customers", "vehicles"]) {
  test(`${kind} keeps its one or two filters directly visible`, async ({
    page,
  }) => {
    await listings(page, 5, kind);
    await page.goto(`/?view=${kind}`);
    await expect(
      page.getByRole("textbox", { name: "Search", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Filters", exact: true }),
    ).toHaveCount(0);
  });
}
test("export controls align in light and dark themes on desktop and phone", async ({
  page,
}) => {
  await listings(page, 5);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/?view=customers");
      await expect(page.locator("tbody tr")).toHaveCount(5);
      const select = await page
        .getByLabel("customers export scope")
        .boundingBox();
      const button = await page
        .getByRole("button", { name: "Export Excel", exact: true })
        .boundingBox();
      expect(select).not.toBeNull();
      expect(button).not.toBeNull();
      expect(Math.abs(select!.y - button!.y)).toBeLessThan(1);
      expect(Math.abs(select!.height - button!.height)).toBeLessThan(1);
      expect(button!.x + button!.width).toBeLessThanOrEqual(width);
    }
  }
});

test("record pages use 10 rows, export exact displayed IDs or all active matches, reset and clamp after deletion", async ({
  page,
}) => {
  const state = await listings(page);
  await page.goto("/?view=customers");
  const timeZone = await page.evaluate(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const rows = page.locator("tbody tr");
  const nav = page.getByRole("navigation", { name: "Records pagination" });
  await expect(rows).toHaveCount(10);
  await expect(rows.first()).toContainText("Customer 21");
  await expect(nav.getByRole("button", { name: "Previous" })).toHaveCount(0);
  await nav.getByRole("button", { name: "Next" }).click();
  await expect(rows).toHaveCount(10);
  await expect(rows.first()).toContainText("Customer 11");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Excel", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("car-hire-customers.xlsx");
  expect(state.exports[0]).toEqual({
    scope: "page",
    ids: state.rows
      .slice(10, 20)
      .map((row) => row.id)
      .join(","),
    query: "",
    timeZone,
  });
  await nav.getByRole("button", { name: "Next" }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Customer 1");
  await expect(nav.getByRole("button", { name: "Next" })).toHaveCount(0);
  await rows.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(rows).toHaveCount(10);
  await expect(
    nav.getByRole("button", { name: "Page 2", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page
    .getByRole("textbox", { name: "Search", exact: true })
    .fill("chosen");
  await expect(nav.getByRole("button", { name: "Previous" })).toHaveCount(0);
  await expect(rows).toHaveCount(10);
  await page.getByLabel("customers export scope").selectOption("all");
  const allDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Excel", exact: true }).click();
  await allDownload;
  expect(state.exports.at(-1)).toEqual({
    scope: "all",
    ids: null,
    query: "chosen",
    timeZone,
  });
});

for (const count of [0, 1, 10, 11, 20]) {
  test(`navigation boundaries for ${count} records`, async ({ page }) => {
    await listings(page, count);
    await page.goto("/?view=customers");
    const nav = page.getByRole("navigation", { name: "Records pagination" });
    await expect(nav).toContainText(`of ${count} records`);
    await expect(nav.getByRole("button", { name: "Previous" })).toHaveCount(0);
    await expect(nav.getByRole("button", { name: "Next" })).toHaveCount(
      count > 10 ? 1 : 0,
    );
    if (count > 10) {
      await nav.getByRole("button", { name: "Next" }).click();
      await expect(page.locator("tbody tr")).toHaveCount(count - 10);
      await expect(nav.getByRole("button", { name: "Next" })).toHaveCount(0);
    }
  });
}

test("chart points expose exact signed amounts and overlapping zero figures on phone and desktop", async ({
  page,
}) => {
  await listings(page);
  let months = [
    {
      month: "2026-01",
      paymentsReceivedMinor: 250099,
      expensesPaidMinor: 300000,
      netProfitMinor: -49901,
    },
    {
      month: "2026-02",
      paymentsReceivedMinor: 0,
      expensesPaidMinor: 0,
      netProfitMinor: 0,
    },
    {
      month: "2026-03",
      paymentsReceivedMinor: -125099,
      expensesPaidMinor: 999,
      netProfitMinor: -126098,
    },
  ];
  await page.route("**/api/v1/reports/monthly?**", (route) =>
    route.fulfill({
      json: {
        from: "2026-01-01",
        to: "2026-03-31",
        currency: "KES",
        months,
      },
    }),
  );
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/?view=financial");
    const details = page.getByRole("region", {
      name: "Selected month figures",
      exact: true,
    });
    await expect(details).toHaveCount(0);
    const point = page.locator(".trend-payments circle").first();
    await expect(point).toBeVisible();
    const bounds = (await point.boundingBox())!;
    await page.mouse.click(
      bounds.x + bounds.width / 2,
      bounds.y + bounds.height / 2,
    );
    await expect(details).toContainText("2026-01 | Monthly totals (KES)");
    await expect(details.locator("dd")).toHaveText([
      displayMoney(250099),
      displayMoney(300000),
      displayMoney(-49901),
    ]);
    const zero = page.getByRole("button", {
      name: "Show figures for 2026-02",
      exact: true,
    });
    await zero.focus();
    await page.keyboard.press("Enter");
    await expect(zero).toHaveAttribute("aria-pressed", "true");
    await expect(details.locator("dd")).toHaveText([
      displayMoney(0),
      displayMoney(0),
      displayMoney(0),
    ]);
    await page.keyboard.press("ArrowRight");
    await expect(details).toContainText("2026-03");
    await expect(details.locator("dd")).toHaveText([
      displayMoney(-125099),
      displayMoney(999),
      displayMoney(-126098),
    ]);
    await page
      .getByRole("checkbox", { name: "Paid expenses", exact: true })
      .uncheck();
    await expect(details.locator("dt")).toHaveText([
      "Payments received (net refunds)",
      "Net profit (cash basis)",
    ]);
    await page
      .getByRole("checkbox", {
        name: "Payments received (net refunds)",
        exact: true,
      })
      .uncheck();
    await page
      .getByRole("checkbox", { name: "Net profit (cash basis)", exact: true })
      .uncheck();
    await expect(details).toHaveCount(0);
    await expect(
      page.getByText("Select at least one line to display the chart."),
    ).toBeVisible();
  }
  months = [
    {
      month: "2030-07",
      paymentsReceivedMinor: 12345,
      expensesPaidMinor: 234,
      netProfitMinor: 12111,
    },
  ];
  await page.reload();
  const single = page.getByRole("button", {
    name: "Show figures for 2030-07",
    exact: true,
  });
  await single.focus();
  await page.keyboard.press(" ");
  const details = page.getByRole("region", {
    name: "Selected month figures",
    exact: true,
  });
  await expect(details.locator("dd")).toHaveText([
    displayMoney(12345),
    displayMoney(234),
    displayMoney(12111),
  ]);
  await page
    .getByRole("button", { name: "Close point details", exact: true })
    .click();
  await expect(details).toHaveCount(0);
  await single.click();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("From", { exact: true }).fill("2026-02-01");
  await expect(details).toHaveCount(0);
  await expect(single).toBeVisible();
});

test("monthly table uses newest months, exports current or full matching period, and preserves full chart", async ({
  page,
}) => {
  const state = await listings(page);
  await page.route("**/api/v1/reports/monthly?**", (route) =>
    route.fulfill({
      json: {
        from: "2026-01-01",
        to: "2026-12-31",
        currency: "KES",
        months: Array.from({ length: 12 }, (_, i) => ({
          month: `2026-${String(i + 1).padStart(2, "0")}`,
          paymentsReceivedMinor: 12345,
          expensesPaidMinor: 234,
          netProfitMinor: 12111,
        })),
      },
    }),
  );
  await page.goto("/?view=financial");
  const rows = page
    .getByRole("region", { name: "Monthly financial amounts", exact: true })
    .locator("tbody tr");
  await expect(rows).toHaveCount(10);
  await expect(rows.first()).toContainText("2026-12");
  expect(
    (
      await page.getByTestId("trend-netProfitMinor").getAttribute("points")
    )?.split(" "),
  ).toHaveLength(12);
  await page
    .getByRole("navigation", { name: "Monthly amounts pagination" })
    .getByRole("button", { name: "Next" })
    .click();
  await expect(rows).toHaveCount(2);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Excel", exact: true }).click();
  await download;
  expect(state.tables[0].rows).toEqual([
    ["2026-02", 123.45, 2.34, 121.11],
    ["2026-01", 123.45, 2.34, 121.11],
  ]);
  await page.getByLabel("Monthly amounts export scope").selectOption("all");
  const allDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Excel", exact: true }).click();
  await allDownload;
  expect(state.tables[1].rows).toHaveLength(12);
  expect(state.tables[1].rows[0][0]).toBe("2026-12");
});

test("audit pages and history share pagination and both Excel scopes", async ({
  page,
}) => {
  const state = await listings(page);
  const entries = Array.from({ length: 21 }, (_, i) => ({
    id: randomUUID(),
    action: `Event ${21 - i}`,
    created_at: `2026-01-${String(21 - i).padStart(2, "0")}T00:00:00Z`,
  }));
  let auditExports = 0;
  await page.route("**/api/v1/audit**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("export.xlsx")) {
      auditExports++;
      return route.fulfill({
        contentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        body: "download-request-probe",
      });
    }
    const index = Number(url.searchParams.get("page") ?? 0);
    return route.fulfill({
      json: {
        items: entries.slice(index * 10, (index + 1) * 10),
        total: 21,
        size: 10,
        page: index,
      },
    });
  });
  await page.goto("/?view=audit");
  const auditRows = page
    .getByRole("region", { name: "Audit trail records", exact: true })
    .locator("tbody tr");
  await expect(auditRows).toHaveCount(10);
  await expect(auditRows.first()).toContainText("Event 21");
  await page
    .getByRole("navigation", { name: "Audit trail pagination" })
    .getByRole("button", { name: "Next" })
    .click();
  await expect(auditRows.first()).toContainText("Event 11");
  const auditPage = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Excel", exact: true }).click();
  await auditPage;
  expect(state.tables[0].rows).toHaveLength(10);
  expect(state.tables[0].rows[0][0]).toBe(entries[10].id);
  await page.getByLabel("Audit trail export scope").selectOption("all");
  const auditAll = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Excel", exact: true }).click();
  await auditAll;
  expect(auditExports).toBe(1);

  const batches = entries.map((entry) => ({
    id: entry.id,
    created_at: entry.created_at,
    state: "Locally Verified",
  }));
  await page.route("**/api/v1/exports", (route) =>
    route.fulfill({ json: batches }),
  );
  await page.goto("/?view=data");
  const history = page
    .getByRole("region", { name: "Export history records", exact: true })
    .locator("tbody tr");
  await expect(history).toHaveCount(10);
  await page
    .getByRole("navigation", { name: "Export history pagination" })
    .getByRole("button", { name: "Next" })
    .click();
  await expect(history.first()).toContainText(batches[10].id);
  const panel = page.getByRole("region", {
    name: "Export history",
    exact: true,
  });
  const historyPage = page.waitForEvent("download");
  await panel
    .getByRole("button", { name: "Export Excel", exact: true })
    .click();
  await historyPage;
  expect(state.tables[1].rows).toHaveLength(10);
  await page.getByLabel("Export history export scope").selectOption("all");
  const historyAll = page.waitForEvent("download");
  await panel
    .getByRole("button", { name: "Export Excel", exact: true })
    .click();
  await historyAll;
  expect(state.tables[2].rows).toHaveLength(21);
});

test("numbered pagination remains usable at phone width without overflowing the page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await listings(page);
  await page.goto("/?view=customers");
  const nav = page.getByRole("navigation", { name: "Records pagination" });
  await expect(
    nav.getByRole("button", { name: "Page 1", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
  await nav.getByRole("button", { name: "Page 3", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(nav.getByRole("button", { name: "Next" })).toHaveCount(0);
});
