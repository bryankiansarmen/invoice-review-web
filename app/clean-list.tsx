"use client";

import { CaseItem } from "./case-item";
import { DecisionForm, DecisionMessage, useDecision } from "./decision-form";
import type { CaseRow } from "@/lib/api";

export function CleanList({ rows }: { rows: CaseRow[] }) {
  const { state, send, sending } = useDecision();
  return (
    <>
      <DecisionMessage state={state} />
      <ul className="cases">
        {rows.map((row) => (
          <CaseItem key={row.case_id} row={row}>
            <DecisionForm row={row} action="approve" send={send}>
              <button disabled={sending} aria-label={`Approve ${row.case_id}`}>
                Approve
              </button>
            </DecisionForm>
          </CaseItem>
        ))}
      </ul>
    </>
  );
}
