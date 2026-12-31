import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Message } from "@/app/message";
import { readCase } from "@/lib/api";

export const metadata: Metadata = { title: "Contract" };

export default async function Page({ params }: PageProps<"/cases/[id]/contract">) {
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
  const { row, contract } = answer.data;
  return (
    <article>
      <p>
        <Link href={`/cases/${row.case_id}`}>Back to {row.case_id}</Link>
      </p>
      <h1>Contract {contract.contract_id}</h1>
      <p className="supplier">Supplier {contract.supplier_id}</p>
      <dl className="contract">
        {contract.clauses.map((clause) => (
          <div key={clause.clause_id}>
            <dt>{clause.clause_id}</dt>
            <dd>{clause.text}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
