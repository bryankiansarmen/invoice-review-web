"use client";

import { DecisionForm, DecisionMessage, useDecision } from "@/app/decision-form";
import type { CaseView } from "@/lib/api";

export function Decide({ view }: { view: CaseView }) {
  const { state, send, sending } = useDecision();
  const { row, actions } = view;
  // React empties a form after it is sent, so what was typed comes back from the answer.
  const reason = (action: string) => (state.action === action ? state.reason : "");
  return (
    <div className="decide">
      <DecisionMessage state={state} />
      {actions.includes("approve") && (
        <DecisionForm row={row} action="approve" send={send}>
          <button disabled={sending}>Approve</button>
        </DecisionForm>
      )}
      {actions.includes("edit") && (
        <details>
          <summary>Edit amount</summary>
          <DecisionForm row={row} action="edit" send={send}>
            <label>
              Amount (up to {row.billed})
              <input name="amount" defaultValue={state.amount} autoComplete="off" />
            </label>
            <label>
              Reason (required)
              <textarea
                name="reason"
                rows={3}
                defaultValue={reason("edit")}
                aria-describedby="edit-hint"
              />
            </label>
            <p id="edit-hint" className="hint">
              If you approve less than was billed, this goes in the draft email to the supplier.
            </p>
            <button disabled={sending}>Post this amount</button>
          </DecisionForm>
        </details>
      )}
      {actions.includes("reject") && (
        <details>
          <summary>Reject</summary>
          <DecisionForm row={row} action="reject" send={send}>
            <label>
              Reason (required)
              <textarea
                name="reason"
                rows={3}
                defaultValue={reason("reject")}
                aria-describedby="reject-hint"
              />
            </label>
            <p id="reject-hint" className="hint">
              This goes in the draft email to the supplier.
            </p>
            <button disabled={sending}>Reject invoice</button>
          </DecisionForm>
        </details>
      )}
    </div>
  );
}
