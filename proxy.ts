import { type NextRequest, NextResponse } from "next/server";
import { demo } from "@/lib/demo";

const LOCAL = ["127.0.0.1", "localhost"];

/** Nobody signs in, so another website in the same browser must not reach the page. */
export function proxy(request: NextRequest) {
  const shown = demo();
  const host = request.headers.get("host") ?? "";
  const known = shown
    ? host === new URL(shown.origin).host
    : LOCAL.includes(host.replace(/:\d+$/, ""));
  const where = shown ? "" : " on this computer";
  if (!known) return refuse(where);
  // Next.js lets an action without an Origin header through, so it is checked here.
  const reading = request.method === "GET" || request.method === "HEAD";
  const origin = shown ? shown.origin : `http://${host}`;
  if (!reading && request.headers.get("origin") !== origin) return refuse(where);

  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  return response;
}

function refuse(where: string) {
  return new NextResponse(`This page can only be used from its own address${where}.`, {
    status: 403,
  });
}
