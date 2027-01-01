import { expect, test } from "@playwright/test";

test("each tab counts its cases", async ({ page }) => {
  for (const [address, name] of [["/", "Waiting"], ["/?tab=clean", "Clean, contract not checked"], ["/?tab=done", "Done"]]) {
    await page.goto(address);
    const rows = await page.getByRole("listitem").filter({ has: page.getByRole("link", { name: /^case-/ }) }).count();
    await expect(page.getByRole("link", { name: `${name} (${rows})`, exact: true })).toHaveAttribute("aria-current", "page");
  }
});

test("a case shows what the decision needs", async ({ page, request }) => {
  await page.goto("/cases/case-001");
  await expect(page.getByRole("heading", { name: "case-001" })).toBeVisible();
  for (const text of ["Charge differs", "PHP 1,120.00", "PHP 1,008.00", "Clause 6.3, as changed by Amendment 2"])
    await expect(page.getByText(text).first()).toBeVisible();
  const clause = page.getByRole("group").filter({ hasText: "Show clause" });
  await clause.getByText("Show clause").click();
  await expect(clause.getByText("Freight is owed up to a cap.")).toBeVisible();
  await expect(clause.getByText("In 6.3, the cap is PHP 44.00.")).toBeVisible();
  const pdf = await request.get("/cases/case-001/invoice.pdf");
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
  await page.getByRole("link", { name: "Whole contract" }).click();
  await expect(page.getByRole("heading", { name: "Contract CTR-01" })).toBeVisible();
});

test("text from the model is never HTML", async ({ page }) => {
  await page.goto("/cases/case-001");
  await expect(page.getByText("<b>Capped</b> by 6.3.")).toBeVisible();
});

test("a clean case says that its contract was not checked", async ({ page }) => {
  await page.goto("/cases/case-004");
  await expect(page.getByText("Contract not checked", { exact: true })).toBeVisible();
  await expect(page.getByText("No contract clause applies")).toHaveCount(0);
});

test("a case with a changed order asks for processing", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("listitem").filter({ hasText: "case-006" })).toContainText("Process again");
  await page.goto("/cases/case-006");
  await expect(page.getByText("invoice-agent process case-006")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
});

test("an unknown case is not found", async ({ page }) => {
  expect((await page.goto("/cases/case-999"))?.status()).toBe(404);
});

test("a server that is off is explained", async ({ page }) => {
  await page.goto("http://127.0.0.1:3018/");
  await expect(page.getByText("The server is not running.")).toContainText("invoice-agent-server");
});

test("other websites are refused", async ({ request }) => {
  expect((await request.get("/", { headers: { Host: "evil.example" } })).status()).toBe(403);
  for (const Origin of ["http://evil.example", "null"])
    expect((await request.post("/cases/case-001", { headers: { Origin } })).status()).toBe(403);
  expect((await request.get("/")).headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
});

test("text that nobody here wrote is labelled", async ({ page }) => {
  await page.goto("/cases/case-001");
  const why = page.getByText("<b>Capped</b> by 6.3.").locator("..");
  await expect(why).toContainText("Written by the AI, not checked");
  await expect(page.getByRole("rowheader", { name: "Freight" })).toContainText("Copied from the invoice");
  await expect(page.getByRole("rowheader", { name: "Unit price SKU-1" })).toHaveText("Unit price SKU-1");
});

test("a reason that code wrote has no AI label", async ({ page }) => {
  await page.goto("/cases/case-009");
  await expect(page.getByText("The invoice lists SKU-1 more than once.").first()).toBeVisible();
  await expect(page.getByText("Written by the AI")).toHaveCount(0);
});

test("a case shows what the agent looked up", async ({ page }) => {
  await page.goto("/cases/case-001");
  const section = page.getByRole("group").filter({ hasText: "What the agent looked up" });
  const title = section.getByText("What the agent looked up (3)", { exact: true });
  await expect(title).toBeVisible();
  await expect(section.getByText("In 6.3, the cap is PHP 44.00.")).toBeHidden();
  await title.click();
  const [fuel, diesel, missing] = await section.getByRole("listitem").all();
  for (const text of ["search_contract", '"fuel surcharge"', "6.3", "A2.1", "In 6.3, the cap is PHP 44.00."])
    await expect(fuel.getByText(text, { exact: true })).toBeVisible();
  await expect(diesel).toContainText('"diesel"');
  await expect(diesel).toContainText("Nothing found.");
  await expect(missing).toContainText("get_clause");
  await expect(missing).toContainText("No clause 99.");
});

test("text that the agent looked up is never HTML", async ({ page }) => {
  await page.goto("/cases/case-001");
  const section = page.getByRole("group").filter({ hasText: "What the agent looked up" });
  await section.getByText("What the agent looked up (3)", { exact: true }).click();
  await expect(section.getByText('<b>Fuel</b> <a href="https://example.com">link</a>')).toBeVisible();
  await expect(section.getByRole("link")).toHaveCount(0);
});

test("a case without steps has no empty section", async ({ page }) => {
  await page.goto("/cases/case-002");
  await expect(page.getByRole("heading", { name: "case-002" })).toBeVisible();
  await expect(page.getByText("What the agent looked up")).toHaveCount(0);
});

test("a case for a person shows what the agent looked up", async ({ page }) => {
  await page.goto("/cases/case-010");
  await expect(page.getByText("The model gave no usable answer.").first()).toBeVisible();
  await expect(page.getByText("Show clause")).toHaveCount(0);
  const section = page.getByRole("group").filter({ hasText: "What the agent looked up" });
  await section.getByText("What the agent looked up (3)", { exact: true }).click();
  const [order, receipt, missing] = await section.getByRole("listitem").all();
  // A reviewer reads these, so they are words and not JSON. None of it is HTML.
  await expect(order).toContainText("Order PO-1 from supplier SUP-01, 2026-02-01");
  await expect(order).toContainText("SKU-1 <i>Bolts</i>: 10 at PHP 90.00");
  await expect(receipt).toContainText("Receipt for order PO-1, 2026-02-15");
  await expect(receipt).toContainText("SKU-1: 10");
  await expect(missing.getByText('"<u>99</u>"', { exact: true })).toBeVisible();
  await expect(missing).toContainText("No clause <u>99</u>.");
  await expect(section.locator("i, u")).toHaveCount(0);
});
