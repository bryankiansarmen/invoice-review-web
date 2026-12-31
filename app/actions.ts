"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type Action, sendDecision } from "@/lib/api";

/** `action`, `amount` and `reason` are what the person sent, so that a refusal keeps them. */
export type DecisionState = {
  message: string;
  ok: boolean;
  action: string;
  amount: string;
  reason: string;
};

const ACTIONS = ["approve", "edit", "reject"];
// Status 0 is no answer, and 503 is a database problem.
const UNAVAILABLE = [0, 503];

export async function decide(_: DecisionState, form: FormData): Promise<DecisionState> {
  // A form sends each line end as two characters, which would count twice in a reason.
  const text = (name: string) => String(form.get(name) ?? "").replaceAll("\r\n", "\n");
  const [action, amount, reason] = [text("action"), text("amount"), text("reason")];
  const sent = { action, amount, reason };
  if (!ACTIONS.includes(action)) {
    return { ...sent, ok: false, message: "Choose to approve, edit or reject." };
  }

  const proposal_id = Number(text("proposal_id"));
  const body = {
    approve: { proposal_id },
    edit: { proposal_id, amount, reason },
    reject: { proposal_id, reason },
  }[action as Action];
  const answer = await sendDecision(text("case_id"), action as Action, body);

  // This shows the case as it is now, also after a refusal. If it cannot be read, the page would
  // lose the case and the message, so it stays as it is.
  if (answer.ok || !UNAVAILABLE.includes(answer.status)) revalidatePath("/", "layout");
  // Only in the demo. The cookie can end too, so the address says what happened.
  if (!answer.ok && answer.status === 410) redirect("/?ended=1");
  if (!answer.ok) return { ...sent, ok: false, message: answer.message };
  return { ...sent, ok: answer.data.status !== "outdated", message: answer.data.message };
}
