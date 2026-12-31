/** The public demo, where every visitor decides cases in a private copy. It is off by default. */

export const COPY_COOKIE = "__Host-copy";
export const COPY_HOURS = 24;
export const ENDED = "Your copy has ended. Press Start for a new one.";

/** Only server code may call this, because the secret opens the demo's server. */
export function demo(): { origin: string; secret: string } | null {
  const [origin, secret] = [process.env.DEMO_ORIGIN?.trim(), process.env.DEMO_SECRET?.trim()];
  if (!origin && !secret) return null;
  // Half a demo mode would put the page online without its rules.
  if (!origin || !secret) throw new Error("Set both DEMO_ORIGIN and DEMO_SECRET, or neither.");
  return { origin: new URL(origin).origin, secret };
}
