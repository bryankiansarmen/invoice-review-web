import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// The tests start the real server, which is in the invoice-exception-agent repository.
const agent = path.resolve(
  process.env.INVOICE_AGENT_DIR ?? path.join(__dirname, "..", "invoice-exception-agent"),
);
const venv = process.platform === "win32" ? ".venv/Scripts/python.exe" : ".venv/bin/python";
const python = process.env.PYTHON ?? path.join(agent, venv);

function demoPage(port: number, server: number) {
  const origin = `http://127.0.0.1:${port}`;
  return {
    command: `npx next start -H 127.0.0.1 -p ${port}`,
    url: origin,
    env: {
      INVOICE_API_URL: `http://127.0.0.1:${server}`,
      DEMO_ORIGIN: origin,
      // The test server has the same one. The real one exists only in the hosts' settings.
      DEMO_SECRET: "page-secret-for-tests-only-000000",
    },
    reuseExistingServer: false,
  };
}

export default defineConfig({
  testDir: "tests",
  // The tests share one database, and a decision is final.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:3017",
    // For a computer that already has a Chromium.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  // Never reuse a running program, because it could show real cases.
  webServer: [
    {
      command: `"${python}" "${path.join(agent, "tests", "browser_server.py")}"`,
      url: "http://127.0.0.1:8017/api/cases",
      reuseExistingServer: false,
    },
    {
      command: "npx next start -H 127.0.0.1 -p 3017",
      url: "http://127.0.0.1:3017",
      env: { INVOICE_API_URL: "http://127.0.0.1:8017" },
      reuseExistingServer: false,
    },
    {
      command: `"${python}" "${path.join(agent, "tests", "demo_browser_server.py")}"`,
      // It refuses this request, which shows that it runs.
      url: "http://127.0.0.1:8018/api/cases",
      reuseExistingServer: false,
    },
    {
      // Nothing listens on 8019, except while a test does.
      command: "npx next start -H 127.0.0.1 -p 3018",
      url: "http://127.0.0.1:3018",
      env: { INVOICE_API_URL: "http://127.0.0.1:8019" },
      reuseExistingServer: false,
    },
    demoPage(3019, 8018),
    demoPage(3020, 8019),
  ],
});
