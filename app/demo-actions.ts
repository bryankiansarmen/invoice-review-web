"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createCopy, readCases } from "@/lib/api";
import { COPY_COOKIE, COPY_HOURS, demo } from "@/lib/demo";

/** Both return a message if there is no new copy. */
export async function start(): Promise<string> {
  // Someone who pressed Start in another tab keeps that copy.
  if (demo()) {
    const answer = await readCases();
    if (answer.ok) redirect("/");
    // The copy may still be there, so a new one must not replace it.
    if (answer.status !== 410) return answer.message;
  }
  return startAgain();
}

export async function startAgain(): Promise<string> {
  if (!demo()) return "This page is not a demo.";
  const answer = await createCopy();
  if (!answer.ok) return answer.message;
  (await cookies()).set({
    name: COPY_COOKIE,
    value: answer.data.copy_id,
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: COPY_HOURS * 60 * 60,
  });
  revalidatePath("/", "layout");
  redirect("/");
}
