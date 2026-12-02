import { test, expect } from "@playwright/test";

test("owner setup saves a configurable sender and verifies the personal recovery inbox", async ({
  page,
}) => {
  const profile = {
    username: "owner",
    recoveryEmail: null as string | null,
    pendingRecoveryEmail: null as string | null,
    senderEmail: "",
    emailDeliveryConfigured: true,
  };
  const updates: { email: string; password: string }[] = [];
  let confirmations = 0;
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/csrf"))
      return route.fulfill({
        json: { token: "csrf", headerName: "X-CSRF-TOKEN" },
      });
    if (path.endsWith("/auth/me"))
      return route.fulfill({
        json: {
          username: "owner",
          recoverySetupRequired: profile.recoveryEmail === null,
        },
      });
    if (path.endsWith("/auth/profile")) return route.fulfill({ json: profile });
    if (
      path.endsWith("/profile/sender") ||
      path.endsWith("/profile/recovery-email")
    ) {
      const update = route.request().postDataJSON();
      updates.push(update);
      if (path.endsWith("/sender")) profile.senderEmail = update.email;
      else profile.pendingRecoveryEmail = update.email;
      return route.fulfill({
        json: {
          message: path.endsWith("/sender")
            ? "Sender saved."
            : "Verification email sent.",
        },
      });
    }
    if (path.endsWith("/recovery-email/confirm")) {
      expect(route.request().postDataJSON()).toEqual({
        token: "email-proof-token",
      });
      confirmations++;
      profile.recoveryEmail = profile.pendingRecoveryEmail;
      profile.pendingRecoveryEmail = null;
      return route.fulfill({
        json: { message: "Your recovery email is verified." },
      });
    }
    return route.fulfill({
      json: {
        items: [],
        references: [],
        total: 0,
        page: 0,
        size: 10,
        amountTotalMinor: 0,
      },
    });
  });
  await page.goto("/?view=customers");
  await page.getByRole("button", { name: "Set up recovery" }).click();
  const settings = page.getByRole("region", {
    name: "Owner profile & recovery",
  });
  await expect(settings).toContainText("No verified recovery email");
  await settings
    .getByLabel("Recovery email", { exact: true })
    .fill("personal@example.test");
  await settings
    .getByLabel("Outgoing sender email")
    .fill("business@example.test");
  await settings
    .getByLabel("Current password for account changes")
    .fill("current-owner-password");
  await settings.getByRole("button", { name: "Save sender address" }).click();
  await expect(settings.getByRole("status")).toHaveText("Sender saved.");
  await expect(
    settings.getByLabel("Current password for account changes"),
  ).toHaveValue("");
  await settings
    .getByLabel("Current password for account changes")
    .fill("current-owner-password");
  await settings.getByRole("button", { name: "Verify recovery email" }).click();
  await expect(settings).toContainText(
    "Awaiting verification: personal@example.test",
  );
  expect(profile.recoveryEmail).toBeNull();
  expect(updates.map((update) => update.email)).toEqual([
    "business@example.test",
    "personal@example.test",
  ]);
  await page.goto("/#verify-recovery-email=email-proof-token");
  await expect(
    page.getByRole("heading", { name: "Verify recovery email" }),
  ).toBeVisible();
  await expect(page).not.toHaveURL(/email-proof-token/);
  expect(confirmations).toBe(0);
  await page.getByRole("button", { name: "Confirm recovery email" }).click();
  await expect(page.getByRole("status")).toContainText("verified");
  expect(profile.recoveryEmail).toBe("personal@example.test");
});

test("forgot password sends only the username and surfaces delivery errors", async ({
  page,
}) => {
  const requests: unknown[] = [];
  let unavailable = false;
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/csrf"))
      return route.fulfill({
        json: { token: "csrf", headerName: "X-CSRF-TOKEN" },
      });
    if (path.endsWith("/password-reset/request")) {
      requests.push(route.request().postDataJSON());
      expect(route.request().headers()["x-csrf-token"]).toBe("csrf");
      return route.fulfill({
        status: unavailable ? 503 : 200,
        json: {
          message: unavailable
            ? "Email recovery is not configured. Contact the server administrator."
            : "If the account matches, a reset link will be sent to its configured recovery email.",
        },
      });
    }
    return route.fulfill({ status: 401 });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Username").fill("owner");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText(
    "If the account matches",
  );
  expect(requests).toEqual([{ username: "owner" }]);
  unavailable = true;
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("alert")).toContainText("not configured");
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.getByRole("button", { name: "Back to sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back." }),
  ).toBeVisible();
});

test("emailed link works even when already signed in, hides its token, and handles expired links", async ({
  page,
}) => {
  let invalid = true;
  const requests: { token: string; password: string }[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/csrf"))
      return route.fulfill({
        json: { token: "csrf", headerName: "X-CSRF-TOKEN" },
      });
    if (path.endsWith("/auth/me"))
      return route.fulfill({ json: { username: "owner" } });
    if (path.endsWith("/password-reset/confirm")) {
      requests.push(route.request().postDataJSON());
      return route.fulfill({
        status: invalid ? 422 : 200,
        json: {
          message: invalid
            ? "This reset link is invalid, expired or already used. Request a new link."
            : "Password updated. Sign in with your new password.",
        },
      });
    }
    return route.fulfill({
      json: {
        items: [],
        references: [],
        total: 0,
        page: 0,
        size: 10,
        amountTotalMinor: 0,
      },
    });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#reset-password=test-reset-token");
  await expect(
    page.getByRole("heading", { name: "Reset password" }),
  ).toBeVisible();
  await expect(page).not.toHaveURL(/reset-password/);
  await page
    .getByLabel("New password", { exact: true })
    .fill("new-owner-password");
  await page.getByLabel("Confirm new password").fill("different-password");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("alert")).toContainText("do not match");
  expect(requests).toHaveLength(0);
  await page.getByLabel("Confirm new password").fill("new-owner-password");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "expired or already used",
  );
  invalid = false;
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("status")).toContainText("Password updated");
  expect(requests[1]).toEqual({
    token: "test-reset-token",
    password: "new-owner-password",
  });
  await page.getByRole("button", { name: "Back to sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back." }),
  ).toBeVisible();
});
