import { NextResponse } from "next/server";
import { validateLead, submitLead, rateLimit } from "@/lib/leads";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] || req.headers.get("x-real-ip") || "local").trim();
  if (!rateLimit("lead:" + ip, 40, 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many submissions. Please wait a minute and try again." }, { status: 429 });
  }
  const len = Number(req.headers.get("content-length") || 0);
  if (len > 10_000) return NextResponse.json({ ok: false, error: "Request too large." }, { status: 413 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  if (typeof body.website === "string" && body.website) {
    // honeypot: pretend success so bots don't retry
    return NextResponse.json({ ok: true, ref: "ALG-00000", duplicate: false, firstName: "", lcName: null });
  }
  const v = validateLead(body);
  if (!v.ok) return NextResponse.json({ ok: false, errors: v.errors }, { status: 422 });
  const res = await submitLead(v.value);
  return NextResponse.json(res);
}
