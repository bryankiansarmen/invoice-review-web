"use client";

import { useActionState } from "react";
import { decide, type DecisionState } from "./actions";
import { Message } from "./message";
import type { Action, CaseRow } from "@/lib/api";

const NOTHING_SENT: DecisionState = { message: "", ok: true, action: "", amount: "", reason: "" };

export function useDecision() {
  const [state, send, sending] = useActionState(decide, NOTHING_SENT);
  return { state, send, sending };
}

/** It stays on the page when the forms go away, so that the message is read out and kept. */
export function DecisionMessage({ state }: { state: DecisionState }) {
  return (
    <p role="status" className={state.ok ? "status" : "status problem"}>
      <Message text={state.message} />
    </p>
  );
}

export function DecisionForm(props: {
  row: CaseRow;
  action: Action;
  send: (form: FormData) => void;
  children: React.ReactNode;
}) {
  return (
    <form action={props.send}>
      <input type="hidden" name="case_id" value={props.row.case_id} />
      <input type="hidden" name="proposal_id" value={props.row.proposal_id} />
      <input type="hidden" name="action" value={props.action} />
      {props.children}
    </form>
  );
}
