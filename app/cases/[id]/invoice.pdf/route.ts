import { redirect } from "next/navigation";
import { readInvoice } from "@/lib/api";

export async function GET(_: Request, { params }: RouteContext<"/cases/[id]/invoice.pdf">) {
  const invoice = await readInvoice((await params).id);
  if (invoice.status === 410) redirect("/");
  return new Response(invoice.body, {
    status: invoice.status,
    headers: {
      "Content-Type": invoice.ok ? "application/pdf" : "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
