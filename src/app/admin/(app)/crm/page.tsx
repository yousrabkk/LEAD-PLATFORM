import { requireUser } from "@/lib/auth";
import { read } from "@/lib/db";
import { visibleLeads } from "@/lib/leads";
import { ALL_STATUSES, STATUS_LABEL, INTERESTS, type Status } from "@/lib/constants";
import CrmBoard from "@/components/CrmBoard";
import Link from "next/link";

export default async function CrmPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser(["SUPER_ADMIN", "LC_ADMIN"]); const db = await read(); const sp = await searchParams;
  const q = String(sp.q ?? "").toLowerCase(); const status = String(sp.status ?? ""); const campaign = String(sp.campaign ?? "");
  let leads = visibleLeads(db, user);
  if (q) leads = leads.filter((l) => `${l.firstName} ${l.lastName} ${l.email} ${l.phone} ${l.ref}`.toLowerCase().includes(q));
  if (status) leads = leads.filter((l) => l.status === status);
  if (campaign) leads = leads.filter((l) => l.campaignId === campaign);
  const epms = db.users.filter((u) => u.active && u.role === "LC_ADMIN" && (user.role === "SUPER_ADMIN" || u.lcId === user.lcId));
  const cards = leads.map((lead) => ({ ...lead, campaignName: db.campaigns.find((c) => c.id === lead.campaignId)?.name ?? "Unknown campaign", epmName: db.users.find((u) => u.id === lead.assignedEpmId)?.name ?? null, lcName: db.lcs.find((l) => l.id === lead.lcId)?.name.replace("AIESEC in ", "") ?? null, note: db.interactions.filter((i) => i.leadId === lead.id).at(-1)?.notes ?? null }));
  return <><div className="ad-head"><div><h1>EP CRM</h1><p className="lede">Manage EPs through the national pipeline. {user.role === "LC_ADMIN" ? "Your view is restricted to your LC." : "National visibility across every LC and campaign."}</p></div><Link className="ad-btn ghost" href="/admin/analytics">View campaign analytics</Link></div>
    <form className="ad-card ad-filters" method="get"><div className="ad-field"><label htmlFor="q">Search EPs</label><input id="q" name="q" type="search" defaultValue={q} placeholder="Name, email, phone or ref" /></div><div className="ad-field"><label htmlFor="status">Status</label><select id="status" name="status" defaultValue={status}><option value="">All statuses</option>{ALL_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></div><div className="ad-field"><label htmlFor="campaign">Campaign</label><select id="campaign" name="campaign" defaultValue={campaign}><option value="">All campaigns</option>{db.campaigns.filter((c) => user.role === "SUPER_ADMIN" || c.lcId === user.lcId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div><button className="ad-btn" type="submit">Filter</button><Link className="ad-btn ghost" href="/admin/crm">Reset</Link></form>
    <CrmBoard leads={cards} campaigns={db.campaigns} users={epms} />
  </>;
}
