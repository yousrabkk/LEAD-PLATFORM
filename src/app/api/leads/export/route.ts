import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { read, mutate, audit } from "@/lib/db";
import { visibleLeads } from "@/lib/leads";
import { interestLabel, STATUS_LABEL, sourceLabel } from "@/lib/constants";

export const dynamic = "force-dynamic";

// Spreadsheet formula injection guard
const cell = (v: unknown) => {
  let t = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
  return `"${t.replace(/"/g, '""')}"`;
};

export async function GET() {
  const user = await getUser();
  if (!user) return new NextResponse("Forbidden", { status: 403 });
  const db = await read();
  await mutate((d) => audit(d, user.name, "leads.exported", "CSV", user.role));
  const rows = visibleLeads(db, user).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const head = ["Reference","Created","First name","Last name","Email","Phone","Age","City","Interests","Heard from","Campaign","Source","LC","Routed by","Status"];
  const lines = [head.map(cell).join(",")];
  for (const l of rows) {
    lines.push([
      l.ref, l.createdAt, l.firstName, l.lastName, l.email, l.phone, l.age ?? "", l.city,
      l.interests.map(interestLabel).join("; "), l.heardFrom,
      db.campaigns.find((c) => c.id === l.campaignId)?.name ?? "", sourceLabel(l.source),
      db.lcs.find((c) => c.id === l.lcId)?.name ?? "National queue", l.routedBy, STATUS_LABEL[l.status],
    ].map(cell).join(","));
  }
  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="aiesec-algeria-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
