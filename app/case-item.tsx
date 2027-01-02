import Link from "next/link";
import type { CaseRow, Status } from "@/lib/api";

const STATUSES: Record<Status, string> = {
  waiting: "Waiting",
  outdated: "Outdated",
  approved: "Approved, not posted yet",
  posted: "Posted",
  closed: "Closed, nothing posted",
  rejected: "Rejected",
};

export function Amount({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="amount">
      <dt>{label}</dt>
      <dd>{value ?? "None"}</dd>
    </div>
  );
}

export function Notes({ row }: { row: CaseRow }) {
  return (
    <>
      {row.tab === "done" && <span className="note">{STATUSES[row.status]}</span>}
      {row.needs_processing && <span className="note warn">Process again</span>}
      {row.contract_not_checked && <span className="note warn">Contract not checked</span>}
    </>
  );
}

export function CaseItem({ row, children }: { row: CaseRow; children?: React.ReactNode }) {
  return (
    <li className="case">
      <div className="what">
        <Link href={`/cases/${row.case_id}`}>{row.case_id}</Link>
        <span className="title">{row.title}</span>
        {row.supplier && <span className="supplier">{row.supplier}</span>}
        <Notes row={row} />
      </div>
      <dl className="amounts">
        <Amount label="Billed" value={row.billed ?? "Not read"} />
        <Amount label="Proposed" value={row.proposed} />
        {row.approved && <Amount label="Approved" value={row.approved} />}
      </dl>
      {children}
    </li>
  );
}
