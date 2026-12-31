"use client";

import { useActionState } from "react";
import { start, startAgain } from "./demo-actions";

const WAIT = "Making your copy. This can take a few seconds.";

export function Start({ message }: { message: string }) {
  const [refusal, send, sending] = useActionState(start, message);
  return (
    <>
      <h1>Invoice review: demo</h1>
      <p>An AI proposed these amounts earlier. You decide. All data is made up.</p>
      <form action={send}>
        <button disabled={sending}>Start</button>
      </form>
      <p role="status" className={sending ? "status" : "status problem"}>
        {sending ? WAIT : refusal}
      </p>
    </>
  );
}

export function OwnCopy() {
  const [refusal, send, sending] = useActionState(startAgain, "");
  return (
    <form action={send} className="own-copy">
      <span>This is your own copy. It is deleted after 24 hours.</span>
      <button className="plain" disabled={sending}>
        Start again
      </button>
      <span role="status" className={sending ? "" : "problem"}>
        {sending ? WAIT : refusal}
      </span>
    </form>
  );
}
