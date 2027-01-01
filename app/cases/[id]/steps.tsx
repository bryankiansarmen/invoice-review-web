import type { Step } from "@/lib/api";

/** What the agent looked up. Its text is the supplier's, so it is only ever shown as text. */
export function Steps({ steps }: { steps?: Step[] }) {
  if (!steps?.length) return null;
  return (
    <details>
      <summary>What the agent looked up ({steps.length})</summary>
      <ol className="steps">
        {steps.map((step, index) => (
          <li key={index}>
            <code>{step.tool}</code> {step.asked && <span>&quot;{step.asked}&quot;</span>}
            {step.clauses.map((clause, place) => (
              <blockquote key={place}>
                <b>{clause.clause_id}</b> <span>{clause.text}</span>
              </blockquote>
            ))}
            {step.text && <p className="written">{step.text}</p>}
          </li>
        ))}
      </ol>
    </details>
  );
}
