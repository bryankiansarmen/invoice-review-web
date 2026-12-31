/** Talks to the review server. Only the Next.js server uses this; the browser needs its types. */
import { connection } from "next/server";

const SERVER = process.env.INVOICE_API_URL ?? "http://127.0.0.1:8000";
const OFF =
  "The server is not running. Start it with `invoice-agent-server`, then reload the page.";

const NO_ANSWER =
  "The server did not answer, so the decision may or may not have been saved. " +
  "Check that `invoice-agent-server` is running, then reload the page.";

export type Answer<T> = { ok: true; data: T } | { ok: false; status: number; message: string };

export type Tab = "waiting" | "clean" | "done";
export type Action = "approve" | "edit" | "reject";
export type Status = "waiting" | "outdated" | "posted" | "closed" | "rejected";
export type Clause = { clause_id: string; text: string };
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
  reason: string;
  contract: { contract_id: string; supplier_id: string; clauses: Clause[] };
  decision: { action: string; amount: string | null; reason: string; reviewer: string } | null;
  email: Email | null;
  log: string[];
};

export async function readCases(): Promise<Answer<CaseRow[]>> {
  return read("/api/cases");
}

export async function readCase(id: string): Promise<Answer<CaseView>> {
  return read(`/api/cases/${encodeURIComponent(id)}`);
}

export async function readInvoice(id: string): Promise<Response> {
  const response = await get(`/api/cases/${encodeURIComponent(id)}/invoice.pdf`);
  if (response === null) return new Response(OFF, { status: 502 });
  if (!response.ok) return new Response(await refusal(response), { status: response.status });
  return response;
}

export async function sendDecision(
  id: string,
  action: Action,
  body: object,
): Promise<Answer<{ status: string; message: string }>> {
  const response = await fetch(`${SERVER}/api/cases/${encodeURIComponent(id)}/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  }).catch(() => null);
  return toAnswer(response, NO_ANSWER);
}

async function read<T>(path: string): Promise<Answer<T>> {
  return toAnswer(await get(path), OFF);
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

async function get(path: string): Promise<Response | null> {
  // Without this, a build would ask the server and keep its answer.
  await connection();
  try {
    return await fetch(SERVER + path, { cache: "no-store" });
  } catch {
    return null;
  }
}

async function refusal(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  if (typeof body?.detail === "string") return body.detail;
  return `The server answered with error ${response.status}. Its terminal window shows why.`;
}
