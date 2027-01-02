# Invoice review page

A page where a person approves, edits or rejects the amounts that an AI agent proposes for supplier
invoices. It is built with Next.js.

This repository is only the page. The agent, the rules, the database and the server are in
[invoice-exception-agent](https://github.com/bryankiansarmen/invoice-exception-agent). The page asks that
server for everything it shows, and the server decides whether a decision is allowed.

The page has three tabs:

- **Waiting:** the exceptions. Each one opens with the billed and proposed amounts, the reason, the
  contract clause, the invoice PDF and the log. If the search agent handled the case, it also shows what
  the agent looked up.
- **Clean, contract not checked:** invoices that match their records. They can be approved from the list.
- **Done:** the cases that are approved, posted, closed or rejected.

If less than the billed total was approved, or the invoice was rejected, the case also shows a draft email
to the supplier, with a copy button. The page never sends it.

**[Try the demo](https://invoice-exception-agent.vercel.app).** All data is made up.

Nobody signs in, so the page can only be opened on the computer it runs on. Don't put it online without
[demo mode](#as-a-public-demo).

## Setup

The simplest way is Docker Compose in invoice-exception-agent, which builds and starts this page with
everything it needs. The steps below run the page without Docker.

You need Node.js 24. First set up invoice-exception-agent, save some cases with
`invoice-agent process`, and start `invoice-agent-server`. Its README explains each step.

Then, in this folder:

```
npm ci
npm run build
npm start
```

Open http://127.0.0.1:3000.

The page looks for the server at `http://127.0.0.1:8000`. For another address, set `INVOICE_API_URL` before
`npm start`.

### As a public demo

[The demo](https://invoice-exception-agent.vercel.app) is this page in demo mode, which is off by default. Each
visitor presses Start and gets a private copy of 8 made-up cases for 24 hours. The README of
[invoice-exception-agent](https://github.com/bryankiansarmen/invoice-exception-agent#try-it) says more about it.

Demo mode needs the demo server from that repository, not `invoice-agent-server`, and these settings:

| Variable | Use |
| --- | --- |
| `INVOICE_API_URL` | The address of the demo server, with no slash at the end |
| `DEMO_ORIGIN` | The address of this page, such as `https://example.com`. Changes sent from other sites are refused |
| `DEMO_SECRET` | The same value as on the demo server. It never reaches the browser |

The page must use HTTPS, because the cookie that holds the visitor's copy needs it. `vercel.json` sets the region
for Vercel.

## Tests

The browser tests start the real server with test cases, in a database of their own. They need:

- invoice-exception-agent in a folder next to this one, installed in its `.venv`. For another place, set
  `INVOICE_AGENT_DIR` to its full path. For another Python, set `PYTHON`.
- its PostgreSQL database running (`docker compose up -d --wait db` in its folder), with the
  address in `TEST_DATABASE_URL`. In PowerShell:

```
$env:TEST_DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5433/postgres"
```

Then:

```
npx playwright install chromium
npm run lint
npm test
```

To use a Chromium that you already have, set `CHROMIUM_PATH` to its program file and skip the first line.

GitHub runs the same tests against one fixed commit of the server, set as `AGENT_COMMIT` in
`.github/workflows/ci.yml`. When the page needs a newer server, change that commit in the same pull request.
