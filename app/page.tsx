import Link from "next/link";
import { CaseItem } from "./case-item";
import { CleanList } from "./clean-list";
import { Message } from "./message";
import { OwnCopy, Start } from "./start";
import { copyId, readCases, type Tab } from "@/lib/api";
import { demo, ENDED } from "@/lib/demo";

const TABS: { tab: Tab; name: string; empty: string }[] = [
  { tab: "waiting", name: "Waiting", empty: "No case is waiting for a decision." },
  {
    tab: "clean",
    name: "Clean, contract not checked",
    empty: "No clean case is waiting for approval.",
  },
  { tab: "done", name: "Done", empty: "No case is decided yet." },
];

export default async function Page({ searchParams }: PageProps<"/">) {
  const { tab: asked, ended } = await searchParams;
  const answer = await readCases();
  if (!answer.ok && answer.status === 410) {
    // A first visit has no copy that could have ended.
    return <Start message={ended || (await copyId()) ? ENDED : ""} />;
  }
  if (!answer.ok) {
    return (
      <p className="problem">
        <Message text={answer.message} />
      </p>
    );
  }
  if (answer.data.length === 0) {
    return (
      <p>
        <Message text="No cases are saved yet. Run `invoice-agent process` first." />
      </p>
    );
  }
  const current = TABS.find(({ tab }) => tab === asked) ?? TABS[0];
  const rows = answer.data.filter((row) => row.tab === current.tab);
  return (
    <>
      <h1 className="hidden">Cases</h1>
      {demo() && <OwnCopy />}
      <nav className="tabs" aria-label="Cases">
        {TABS.map(({ tab, name }) => (
          <Link
            key={tab}
            href={tab === "waiting" ? "/" : `/?tab=${tab}`}
            aria-current={tab === current.tab ? "page" : undefined}
          >
            {`${name} (${answer.data.filter((row) => row.tab === tab).length})`}
          </Link>
        ))}
      </nav>
      {rows.length === 0 && <p>{current.empty}</p>}
      {current.tab === "clean" ? (
        <CleanList rows={rows} />
      ) : (
        <ul className="cases">
          {rows.map((row) => (
            <CaseItem key={row.case_id} row={row} />
          ))}
        </ul>
      )}
    </>
  );
}
