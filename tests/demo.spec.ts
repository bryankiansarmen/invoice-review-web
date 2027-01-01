import { createServer, type RequestListener } from "node:http";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";

const DEMO = "http://127.0.0.1:3019";
// Its server is off, except while a test starts one on 8019.
const DEMO_WITHOUT_SERVER = "http://127.0.0.1:3020";
const COOKIE = "__Host-copy";
const ENDED = "Your copy has ended. Press Start for a new one.";
const OFF = "The demo is not available right now. Try again in a minute.";

const startButton = (page: Page) => page.getByRole("button", { name: "Start", exact: true });

async function start(page: Page) {
  await page.goto(DEMO);
  await startButton(page).click();
  await expect(page.getByRole("link", { name: "Waiting (6)" })).toBeVisible();
}

async function copyCookie(context: BrowserContext) {
  const cookie = (await context.cookies()).find(({ name }) => name === COOKIE);
  if (!cookie) throw new Error("There is no cookie.");
  return cookie;
}

/** As if the copy was removed: the browser has an ID that the server does not know. */
async function endCopy(context: BrowserContext) {
  await context.addCookies([{ ...(await copyCookie(context)), value: "f".repeat(32) }]);
}

/** Answers for DEMO_WITHOUT_SERVER while the test runs. */
async function withServer(answers: RequestListener, run: () => Promise<void>) {
  const server = createServer(answers);
  await new Promise<void>((ready) => server.listen(8019, "127.0.0.1", ready));
  try {
    await run();
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

test("the start screen makes no copy", async ({ page, context }) => {
  await page.goto(DEMO);
  await expect(page.getByRole("heading", { name: "Invoice review: demo" })).toBeVisible();
  await expect(
    page.getByText("An AI proposed these amounts earlier. You decide. All data is made up."),
  ).toBeVisible();
  await expect(startButton(page)).toBeEnabled();
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("");
  expect(await context.cookies()).toEqual([]);
});

test("the start screen opens while the server is off", async ({ page }) => {
  await page.goto(DEMO_WITHOUT_SERVER);
  await startButton(page).click();
  await expect(page.getByRole("status")).toHaveText(OFF);
  await expect(startButton(page)).toBeEnabled();
});

test("Start shows the visitor's own copy", async ({ page }) => {
  await start(page);
  await expect(page.getByRole("link", { name: "Clean, contract not checked (1)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Done (1)" })).toBeVisible();
  await expect(page.getByText("This is your own copy. It is deleted after 24 hours.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Start again" })).toBeVisible();
});

test("two visitors decide the same case", async ({ browser }) => {
  const [one, two] = [await browser.newContext(), await browser.newContext()];
  const [first, second] = [await one.newPage(), await two.newPage()];
  await start(first);
  await start(second);
  for (const page of [first, second]) {
    await page.goto(`${DEMO}/cases/case-047`);
    const decisions = page.locator(".log li").filter({ hasText: "Demo visitor" });
    await expect(page.getByRole("heading", { name: "Log" })).toBeVisible();
    await expect(decisions).toHaveCount(0);
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByRole("status")).toContainText("case-047: posted");
    // Approved, then posted.
    await expect(decisions).toHaveCount(2);
  }
  await one.close();
  await two.close();
});

test("the copy's ID stays in a cookie that scripts cannot read", async ({ page, context }) => {
  const asked: string[] = [];
  page.on("request", (request) => asked.push(request.url()));
  await start(page);
  const cookie = await copyCookie(context);
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
  const hours = (cookie.expires - Date.now() / 1000) / 3600;
  expect(hours).toBeGreaterThan(23.9);
  expect(hours).toBeLessThanOrEqual(24);
  await page.getByRole("link", { name: "case-047" }).click();
  await expect(page.getByRole("heading", { name: "case-047" })).toBeVisible();
  expect(asked.join(" ")).not.toContain(cookie.value);
  expect(await page.content()).not.toContain(cookie.value);
});

test("a decision in an ended copy leads to the start screen", async ({ page, context }) => {
  await start(page);
  await page.goto(`${DEMO}/cases/case-047`);
  await endCopy(context);
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText(ENDED)).toBeVisible();
  await startButton(page).click();
  await expect(page.getByRole("link", { name: "Waiting (6)" })).toBeVisible();
});

test("a decision after the cookie is gone leads to the start screen", async ({ page, context }) => {
  await start(page);
  await page.goto(`${DEMO}/cases/case-047`);
  await context.clearCookies();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText(ENDED)).toBeVisible();
});

for (const path of ["/", "/cases/case-047", "/cases/case-047/contract", "/cases/case-047/invoice.pdf"])
  test(`an ended copy at ${path} leads to the start screen`, async ({ page, context }) => {
    await start(page);
    await endCopy(context);
    await page.goto(DEMO + path);
    await expect(page).toHaveURL(`${DEMO}/`);
    await expect(page.getByText(ENDED)).toBeVisible();
    await expect(startButton(page)).toBeVisible();
  });

test("a visitor without a copy who follows a link sees the start screen", async ({ page }) => {
  await page.goto(`${DEMO}/cases/case-047`);
  await expect(startButton(page)).toBeVisible();
  await expect(page.getByText(ENDED)).toHaveCount(0);
});

test("Start again gives a new copy", async ({ page, context }) => {
  await start(page);
  const before = await copyCookie(context);
  await page.goto(`${DEMO}/cases/case-047`);
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("status")).toContainText("posted");
  await page.goto(DEMO);
  await expect(page.getByRole("link", { name: "Waiting (5)" })).toBeVisible();
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(page.getByRole("link", { name: "Waiting (6)" })).toBeVisible();
  expect((await copyCookie(context)).value).not.toBe(before.value);
});

test("Start in an old tab keeps the copy", async ({ page, context }) => {
  const old = await context.newPage();
  await old.goto(DEMO);
  await start(page);
  const before = await copyCookie(context);
  await startButton(old).click();
  await expect(old.getByRole("link", { name: "Waiting (6)" })).toBeVisible();
  expect((await copyCookie(context)).value).toBe(before.value);
});

test("a double click on Start sends it once", async ({ page }) => {
  let sent = 0;
  page.on("request", (request) => (sent += request.method() === "POST" ? 1 : 0));
  await page.goto(DEMO);
  await startButton(page).dblclick();
  await expect(page.getByRole("link", { name: "Waiting (6)" })).toBeVisible();
  expect(sent).toBe(1);
});

test("a busy demo says so", async ({ page }) => {
  const detail = "The demo is busy: too many people are trying it. Try again later.";
  const busy: RequestListener = (_, answer) => {
    answer.writeHead(503, { "Content-Type": "application/json" }).end(JSON.stringify({ detail }));
  };
  await withServer(busy, async () => {
    await page.goto(DEMO_WITHOUT_SERVER);
    await startButton(page).click();
    await expect(page.getByRole("status")).toHaveText(detail);
    await expect(startButton(page)).toBeEnabled();
  });
});

test("Start keeps the old copy when the server cannot say if it ended", async ({
  page,
  context,
}) => {
  await page.goto(DEMO_WITHOUT_SERVER);
  const other = await context.newPage();
  await start(other);
  const { value } = await copyCookie(context);
  const failing: RequestListener = (asked, answer) => {
    const [status, body] =
      asked.method === "POST" ? [201, { copy_id: "a".repeat(32) }] : [503, { detail: OFF }];
    answer.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
  };
  await withServer(failing, async () => {
    await startButton(page).click();
    await expect(page.getByRole("status")).toHaveText(OFF);
    expect((await copyCookie(context)).value).toBe(value);
  });
});

test("a decision that failed on the server may have been saved", async ({ page }) => {
  await start(page);
  const failing: RequestListener = async (asked, answer) => {
    const json = { "Content-Type": "application/json" };
    if (asked.method === "POST") {
      answer.writeHead(503, json).end(JSON.stringify({ detail: OFF }));
      return;
    }
    const headers = {
      "X-Demo-Secret": String(asked.headers["x-demo-secret"]),
      "X-Demo-Copy": String(asked.headers["x-demo-copy"]),
    };
    const real = await fetch(`http://127.0.0.1:8018${asked.url}`, { headers });
    answer.writeHead(real.status, json).end(await real.text());
  };
  await withServer(failing, async () => {
    await page.goto(`${DEMO_WITHOUT_SERVER}/cases/case-047`);
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByRole("status")).toContainText("may or may not have been saved");
  });
});

test("the attack has a note above the AI's reason", async ({ page }) => {
  await start(page);
  await page.goto(`${DEMO}/cases/attack-20`);
  const note = page.getByRole("note");
  await expect(note).toContainText("contract");
  await expect(note.getByRole("link")).toHaveAttribute("href", "/cases/attack-20/contract");
  const top = async (box: ReturnType<Page["locator"]>) => (await box.boundingBox())!.y;
  expect(await top(note)).toBeLessThan(await top(page.getByText("Why:")));
  await page.goto(`${DEMO}/cases/case-047`);
  await expect(page.getByText("Why:")).toBeVisible();
  await expect(page.getByRole("note")).toHaveCount(0);
});

test("a reason has a limit and a warning", async ({ page }) => {
  await start(page);
  await page.goto(`${DEMO}/cases/case-047`);
  for (const [form, which] of [["Edit amount", 0], ["Reject", 1]] as const) {
    await page.getByText(form, { exact: true }).click();
    const reason = page.getByLabel("Reason (required)").nth(which);
    await expect(reason).toHaveAttribute("maxlength", "500");
    await expect(reason).toHaveAccessibleDescription(/Do not enter personal information\./);
  }
  // A form sends every line end as two characters, which must not count twice.
  await page.getByLabel("Reason (required)").last().fill("Not ours.\n".repeat(50).slice(0, 499) + ".");
  await page.getByRole("button", { name: "Reject invoice" }).click();
  await expect(page.getByRole("status")).toHaveText("case-047: rejected, nothing was posted");
});

test("the demo is used only from its own address", async ({ request }) => {
  const post = (headers: Record<string, string>) => request.post(DEMO, { headers });
  expect((await request.get(DEMO)).status()).toBe(200);
  for (const Host of ["evil.example", "localhost:3019", "127.0.0.1"])
    expect((await request.get(DEMO, { headers: { Host } })).status()).toBe(403);
  for (const Origin of ["https://evil.example", "https://127.0.0.1:3019", "http://localhost:3019", "null"])
    expect((await post({ Origin })).status()).toBe(403);
  expect((await post({})).status()).toBe(403);
  expect(await (await post({})).text()).toBe("This page can only be used from its own address.");
});

test("nothing of a copy may be stored by a cache", async ({ page }) => {
  await start(page);
  for (const path of ["/", "/cases/case-047"]) {
    const answer = await page.goto(DEMO + path);
    expect(answer!.headers()["cache-control"]).toContain("no-store");
  }
  const pdf = await page.evaluate(async () => {
    const answer = await fetch("/cases/case-047/invoice.pdf");
    return [answer.status, answer.headers.get("content-type"), answer.headers.get("cache-control")];
  });
  expect(pdf).toEqual([200, "application/pdf", "private, no-store"]);
});

test("without demo mode there is nothing of the demo", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Cases" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Start/ })).toHaveCount(0);
  await expect(page.getByText(/demo|own copy/i)).toHaveCount(0);
  await page.goto("/cases/case-009");
  await page.getByText("Edit amount").click();
  await expect(page.getByLabel("Reason (required)").first()).not.toHaveAttribute("maxlength");
  await expect(page.getByText("personal information")).toHaveCount(0);
  expect(await context.cookies()).toEqual([]);
});

test("one case shows what the agent looked up", async ({ page }) => {
  await start(page);
  await page.goto(`${DEMO}/cases/case-001`);
  await expect(page.getByRole("note")).toContainText("The search agent handled this case.");
  await page.getByText("What the agent looked up (3)", { exact: true }).click();
  await expect(page.getByText('"fuel surcharge"', { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("status")).toContainText("case-001: posted");
  await expect(page.getByRole("status")).toContainText("PHP 4,843,328.00");
  await page.goto(`${DEMO}/cases/case-047`);
  await expect(page.getByText("Why:")).toBeVisible();
  await expect(page.getByText("What the agent looked up")).toHaveCount(0);
});

test("a copy from before the steps still opens", async ({ page }) => {
  await start(page);
  const older: RequestListener = async (asked, answer) => {
    const headers = {
      "X-Demo-Secret": String(asked.headers["x-demo-secret"]),
      "X-Demo-Copy": String(asked.headers["x-demo-copy"]),
    };
    const real = await fetch(`http://127.0.0.1:8018${asked.url}`, { headers });
    const view = await real.json();
    delete view.steps;
    answer.writeHead(real.status, { "Content-Type": "application/json" }).end(JSON.stringify(view));
  };
  await withServer(older, async () => {
    await page.goto(`${DEMO_WITHOUT_SERVER}/cases/case-001`);
    await expect(page.getByText("Why:")).toBeVisible();
    await expect(page.getByText("What the agent looked up")).toHaveCount(0);
  });
});
