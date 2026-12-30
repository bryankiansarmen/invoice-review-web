import { type NextRequest, NextResponse } from "next/server";

const LOCAL = ["127.0.0.1", "localhost"];

/** Nobody signs in, so another website in the same browser must not reach the page. */
export function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  if (!LOCAL.includes(host.replace(/:\d+$/, ""))) return refuse();
  // Next.js lets an action without an Origin header through, so it is checked here.
  const reading = request.method === "GET" || request.method === "HEAD";
  if (!reading && request.headers.get("origin") !== `http://${host}`) return refuse();

  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  return response;
}

function refuse() {
  return new NextResponse("This page can only be used from its own address on this computer.", {
    status: 403,
  });
}
