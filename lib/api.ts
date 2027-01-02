/** Talks to the review server. Only the Next.js server uses this; the browser needs its types. */
import { cookies } from "next/headers";
import { connection } from "next/server";
import { COPY_COOKIE, demo, ENDED } from "./demo";

const SERVER = process.env.INVOICE_API_URL ?? "http://127.0.0.1:8000";
const OFF =
  "The server is not running. Start it with `invoice-agent-server`, then reload the page.";

const NO_ANSWER =
  "The server did not answer, so the decision may or may not have been saved. " +
  "Check that `invoice-agent-server` is running, then reload the page.";

// A visitor of the demo cannot start a server.
const DEMO_OFF = "The demo is not available right now. Try again in a minute.";
const DEMO_NO_ANSWER = `${DEMO_OFF} Your decision may or may not have been saved.`;

export type Answer<T> = { ok: true; data: T } | { ok: false; status: number; message: string };

export type Tab = "waiting" | "clean" | "done";
export type Action = "approve" | "edit" | "reject";
export type Status = "waiting" | "outdated" | "approved" | "posted" | "closed" | "rejected";
export type Clause = { clause_id: string; text: string };
// `text` is set if there are no clauses: orders, receipts, an error, or that nothing was found.
export type Step = { tool: string; asked: string; clauses: Clause[]; text: string };
// `note` is for the reviewer, not the supplier.
export type Email = { subject: string; body: string; note: string };

export type CaseRow = {
  case_id: string;
  proposal_id: number;
  tab: Tab;
  status: Status;
  title: string;
  supplier: string | null;
  invoice_number: string | null;
  billed: string | null;
  proposed: string | null;
  approved: string | null;
  needs_processing: boolean;
  contract_not_checked: boolean;
};

export type CaseView = {
  row: CaseRow;
  actions: Action[];
  // `label_copied` is true for the name of a charge, which the supplier chose.
  differences: { label: string; label_copied: boolean; billed: string; allowed: string }[];
  // Null if the AI did not write the reason.
  clause_title: string | null;
  clauses: Clause[];
  // Missing if the server is older than this page.
  steps?: Step[];
  reason: string;
  contract: { contract_id: string; supplier_id: string; clauses: Clause[] };
  decision: { action: string; amount: string | null; reason: string; reviewer: string } | null;
  email: Email | null;
  log: string[];
  // About the case, for a visitor of the demo.
  note?: string | null;
};

export async function readCases(): Promise<Answer<CaseRow[]>> {
  return read("/api/cases");
}

export async function readCase(id: string): Promise<Answer<CaseView>> {
  return read(`/api/cases/${encodeURIComponent(id)}`);
}

export async function readInvoice(id: string): Promise<Response> {
  const response = await call(`/api/cases/${encodeURIComponent(id)}/invoice.pdf`);
  if (response === null) return new Response(demo() ? DEMO_OFF : OFF, { status: 502 });
  if (!response.ok) return new Response(await refusal(response), { status: response.status });
  return response;
}

export async function sendDecision(
  id: string,
  action: Action,
  body: object,
): Promise<Answer<{ status: string; message: string }>> {
  const response = await call(`/api/cases/${encodeURIComponent(id)}/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!demo()) return toAnswer(response, NO_ANSWER);
  // The demo's server can fail after it saved a decision.
  return toAnswer(response && response.status < 500 ? response : null, DEMO_NO_ANSWER);
}

/** The ID of the visitor's copy of the demo. The copy itself may have ended. */
export async function copyId(): Promise<string | null> {
  const id = (await cookies()).get(COPY_COOKIE)?.value;
  return id && /^[0-9a-f]{32}$/.test(id) ? id : null;
}

/** A new copy of the demo, in place of the visitor's old one. */
export async function createCopy(): Promise<Answer<{ copy_id: string }>> {
  const response = await send("/api/demo/copies", { method: "POST" }, await copyId());
  return toAnswer(response, DEMO_OFF);
}

async function read<T>(path: string): Promise<Answer<T>> {
  return toAnswer(await call(path), demo() ? DEMO_OFF : OFF);
}

async function toAnswer<T>(response: Response | null, noAnswer: string): Promise<Answer<T>> {
  if (response === null) return { ok: false, status: 0, message: noAnswer };
  if (!response.ok) {
    return { ok: false, status: response.status, message: await refusal(response) };
  }
  try {
    return { ok: true, data: await response.json() };
  } catch {
    return { ok: false, status: 0, message: noAnswer };
  }
}

async function call(path: string, options: RequestInit = {}): Promise<Response | null> {
  // Without this, a build would ask the server and keep its answer.
  await connection();
  const copy = demo() ? await copyId() : null;
  if (demo() && copy === null) return Response.json({ detail: ENDED }, { status: 410 });
  return send(path, options, copy);
}

/** Null if there is no answer. */
async function send(path: string, options: RequestInit, copy: string | null) {
  const headers = new Headers(options.headers);
  const shown = demo();
  if (shown) headers.set("X-Demo-Secret", shown.secret);
  if (shown && copy) headers.set("X-Demo-Copy", copy);
  return fetch(SERVER + path, { ...options, headers, cache: "no-store" }).catch(() => null);
}

async function refusal(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  if (typeof body?.detail === "string") return body.detail;
  if (demo()) return DEMO_OFF;
  return `The server answered with error ${response.status}. Its terminal window shows why.`;
}
