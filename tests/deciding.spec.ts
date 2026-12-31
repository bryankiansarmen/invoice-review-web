import { createServer } from "node:http";
import { expect, test } from "@playwright/test";

test("approve, edit and reject", async ({ page }) => {
  await page.goto("/cases/case-001");
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("status")).toHaveText("case-001: posted PHP 1,008.00");
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  const email = page.getByRole("region", { name: "Email to the supplier" });
  await expect(email).toContainText("Invoice INV-1: PHP 1,008.00 approved");
  await expect(email).toContainText("Contract: Clause 6.3, as changed by Amendment 2");
  await expect(email).not.toContainText("you decided otherwise");

  await page.goto("/cases/case-002");
  await page.getByText("Edit amount").click();
  await page.getByLabel("Amount").fill("1,000.50");
  await page.getByLabel("Reason (required)").first().fill("Agreed by phone.");
  await page.getByRole("button", { name: "Post this amount" }).click();
  await expect(page.getByRole("status")).toHaveText("case-002: posted PHP 1,000.50");
  await expect(email).toContainText("Reason: Agreed by phone.");
  await expect(email).toContainText("you decided otherwise");

  await page.goto("/cases/case-003");
  await page.getByText("Reject", { exact: true }).click();
  await page.getByLabel("Reason (required)").last().fill("Not ours.");
  await page.getByRole("button", { name: "Reject invoice" }).click();
  await expect(page.getByRole("status")).toHaveText("case-003: rejected, nothing was posted");

  await page.goto("/?tab=done");
  await expect(page.getByRole("listitem").filter({ hasText: "case-002" })).toContainText("PHP 1,000.50");
  await page.getByRole("link", { name: "case-003" }).click();
  await expect(page.getByText("Not ours.").first()).toBeVisible();
  await expect(page.getByText("Ana").first()).toBeVisible();
});

test("a clean case is approved from its row", async ({ page }) => {
  await page.goto("/?tab=clean");
  await expect(page.getByRole("button", { name: /all/i })).toHaveCount(0);
  await page.getByRole("button", { name: "Approve case-008" }).click();
  await expect(page.getByRole("status")).toHaveText("case-008: posted PHP 1,120.00");
  await expect(page.getByRole("link", { name: "case-008" })).toHaveCount(0);
  await page.goto("/cases/case-008");
  await expect(page.getByRole("heading", { name: "Decision" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Email to the supplier" })).toHaveCount(0);
});

test("a decision from an old tab is refused and explained", async ({ page, context }) => {
  const old = await context.newPage();
  await old.goto("/cases/case-007");
  await page.goto("/cases/case-007");
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("status")).toContainText("posted");
  await old.getByRole("button", { name: "Approve" }).click();
  await expect(old.getByRole("status")).toHaveText("case-007 is already posted.");
  await expect(old.getByRole("button", { name: "Approve" })).toHaveCount(0);
});

test("a refused edit keeps what was typed", async ({ page }) => {
  await page.goto("/cases/case-009");
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await page.getByText("Edit amount").click();
  await page.getByLabel("Amount").fill("1000.5");
  await page.getByLabel("Reason (required)").first().fill("Agreed by phone.");
  await page.getByRole("button", { name: "Post this amount" }).click();
  await expect(page.getByRole("status")).toContainText("Write it like 1,000.50.");
  await expect(page.getByLabel("Amount")).toHaveValue("1000.5");
  await expect(page.getByLabel("Reason (required)").first()).toHaveValue("Agreed by phone.");
});

test("an unreadable invoice can only be rejected", async ({ page }) => {
  await page.goto("/cases/case-005");
  await expect(page.getByText("Edit amount")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await expect(page.getByText("Reject", { exact: true })).toBeVisible();
});

test("a refused edit does not fill in the reason for a rejection", async ({ page }) => {
  await page.goto("/cases/case-009");
  await page.getByText("Edit amount").click();
  await page.getByLabel("Amount").fill("1000.5");
  await page.getByLabel("Reason (required)").first().fill("Agreed by phone.");
  await page.getByRole("button", { name: "Post this amount" }).click();
  await expect(page.getByRole("status")).toContainText("Write it like 1,000.50.");
  await expect(page.getByLabel("Reason (required)").last()).toHaveValue("");
});

test("a decision without an answer is not called unsaved", async ({ page, request }) => {
  const view = await (await request.get("http://127.0.0.1:8017/api/cases/case-009")).json();
  view.actions = ["approve"];
  // A server that shows the case, then stops as soon as a decision arrives.
  const server = createServer((asked, answer) => {
    if (asked.method === "GET") {
      answer.setHeader("Content-Type", "application/json").end(JSON.stringify(view));
      return;
    }
    server.close();
    server.closeAllConnections();
  });
  await new Promise<void>((ready) => server.listen(8019, "127.0.0.1", ready));
  try {
    await page.goto("http://127.0.0.1:3018/cases/case-009");
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByRole("status")).toContainText("may or may not have been saved");
    await expect(page.getByRole("heading", { name: "case-009" })).toBeVisible();
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test("the email can be copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/cases/case-001");
  await page.getByRole("button", { name: "Copy message" }).click();
  await expect(page.getByText("Copied.", { exact: true })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  // Windows may change the line ends.
  expect(copied.replaceAll("\r\n", "\n")).toMatch(/^Hello Acme,\n\n[^]*\nAccounts Payable$/);
});

test("a refused copy is explained", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("refused"));
  });
  await page.goto("/cases/case-001");
  await page.getByRole("button", { name: "Copy message" }).click();
  await expect(page.getByText("Select the message and copy it yourself.")).toBeVisible();
  await expect(page.getByText("Copied.", { exact: true })).toHaveCount(0);
});

test("the forms say that the supplier may read the reason", async ({ page }) => {
  await page.goto("/cases/case-009");
  await page.getByText("Edit amount").click();
  await expect(page.getByLabel("Reason (required)").first()).toHaveAccessibleDescription(
    "If you approve less than was billed, this goes in the draft email to the supplier.",
  );
  await page.getByText("Reject", { exact: true }).click();
  await expect(page.getByLabel("Reason (required)").last()).toHaveAccessibleDescription(
    "This goes in the draft email to the supplier.",
  );
});
