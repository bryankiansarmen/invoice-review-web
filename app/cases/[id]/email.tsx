"use client";

import { useState } from "react";
import type { Email } from "@/lib/api";

export function EmailDraft({ email }: { email: Email }) {
  const [message, setMessage] = useState("");

  async function copy() {
    // Clear it first, so that a second copy is announced again.
    setMessage("");
    try {
      await navigator.clipboard.writeText(email.body);
      setMessage("Copied.");
    } catch {
      setMessage("The browser did not allow copying. Select the message and copy it yourself.");
    }
  }

  return (
    <section aria-labelledby="email-title" className="email">
      <h2 id="email-title">Email to the supplier</h2>
      <p>Nothing is sent. Copy this into your own email.</p>
      {email.note && <p className="problem">{email.note}</p>}
      <p>
        <b>Subject:</b> <span>{email.subject}</span>
      </p>
      <p className="written">{email.body}</p>
      <p className="copy">
        <button type="button" onClick={copy}>
          Copy message
        </button>
        <span aria-live="polite">{message}</span>
      </p>
    </section>
  );
}
