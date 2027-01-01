import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Decide } from "./decide";
import { EmailDraft } from "./email";
import { Steps } from "./steps";
import { Amount, Notes } from "@/app/case-item";
import { Message } from "@/app/message";
import { readCase } from "@/lib/api";
import { demo } from "@/lib/demo";

export async function generateMetadata({ params }: PageProps<"/cases/[id]">): Promise<Metadata> {
  return { title: (await params).id };
}

export default async function Page({ params }: PageProps<"/cases/[id]">) {
  const { id } = await params;
  const answer = await readCase(id);
  if (!answer.ok) {
    if (answer.status === 404) notFound();
    if (answer.status === 410) redirect("/");
    return (
      <p className="problem">
        <Message text={answer.message} />
      </p>
    );
  }
  const view = answer.data;
  const { row, decision } = view;
  const from = [row.supplier, row.invoice_number && `invoice ${row.invoice_number}`];
  return (
    <article>
      <p>
        <Link href={row.tab === "waiting" ? "/" : `/?tab=${row.tab}`}>Back to the list</Link>
      </p>
      <h1>{row.case_id}</h1>
      <p className="lead">{row.title}</p>
      <p className="supplier">{from.filter(Boolean).join(", ")}</p>
      <p>
        <Notes row={row} />
      </p>
      {row.needs_processing && (
        <p className="problem">
          <Message
            text={
              "The records changed after this proposal, so it cannot be decided. " +
              `Run \`invoice-agent process ${row.case_id}\` to get a new one.`
            }
          />
        </p>
      )}
      <dl className="amounts large">
        <Amount label="Billed" value={row.billed ?? "Not read"} />
        <Amount label="Proposed" value={row.proposed} />
      </dl>

      {view.differences.length > 0 && (
        <table>
          <caption>Differences</caption>
          <thead>
            <tr>
              <th scope="col">What</th>
              <th scope="col">Billed</th>
              <th scope="col">Allowed</th>
            </tr>
          </thead>
          <tbody>
            {view.differences.map((difference, index) => (
              <tr key={index}>
                <th scope="row">
                  {difference.label}
                  {difference.label_copied && (
                    <span className="source"> Copied from the invoice</span>
                  )}
                </th>
                <td>{difference.billed}</td>
                <td>{difference.allowed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {view.clause_title && <p className="clause">{view.clause_title}</p>}
      {view.clauses.length > 0 && (
        <details>
          <summary>Show clause</summary>
          {view.clauses.map((clause) => (
            <blockquote key={clause.clause_id}>
              <b>{clause.clause_id}</b> <span>{clause.text}</span>
            </blockquote>
          ))}
        </details>
      )}
      <Steps steps={view.steps} />
      {view.note && (
        <p role="note" className="about">
          {view.note} <Link href={`/cases/${row.case_id}/contract`}>Read the contract</Link>
        </p>
      )}
      {view.reason && (
        <p className="written">
          <b>Why:</b> <span>{view.reason}</span>
          {view.clause_title && <span className="source"> Written by the AI, not checked</span>}
        </p>
      )}
      <p className="links">
        <a href={`/cases/${row.case_id}/invoice.pdf`} target="_blank" rel="noreferrer">
          Invoice PDF (new tab)
        </a>
        <Link href={`/cases/${row.case_id}/contract`}>Whole contract</Link>
      </p>

      <Decide view={view} demo={demo() !== null} />

      {decision && (
        <section>
          <h2>Decision</h2>
          <p>
            {decision.action} by {decision.reviewer}
            {decision.amount && `, ${decision.amount}`}
          </p>
          {decision.reason && <p className="written">{decision.reason}</p>}
        </section>
      )}

      {view.email && <EmailDraft email={view.email} />}

      <section>
        <h2>Log</h2>
        <ol className="log">
          {view.log.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ol>
      </section>
    </article>
  );
}
