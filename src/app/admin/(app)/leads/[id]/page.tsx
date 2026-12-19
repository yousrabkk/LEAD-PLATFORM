import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/db";
import { canSeeLead } from "@/lib/leads";
import { ALL_STATUSES, STATUS_LABEL, INTERACTION_TYPES, interestLabel, sourceLabel } from "@/lib/constants";
import { Flash, StatusChip, fmt, val } from "@/components/admin";
import { updateLead, reassignLead } from "@/lib/actions";

export default async function LeadPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser(["SUPER_ADMIN", "LC_ADMIN"]);
  const { id } = await params;
  const sp = await searchParams;
  const db = await read();
  const lead = db.leads.find((l) => l.id === id);
  if (!lead || !canSeeLead(user, lead)) notFound();
  const lc = db.lcs.find((l) => l.id === lead.lcId);
  const camp = db.campaigns.find((c) => c.id === lead.campaignId);
  const inter = db.interactions.filter((x) => x.leadId === id);
  const hist = db.statusHistory.filter((x) => x.leadId === id);
  const assigns = db.assignments.filter((x) => x.leadId === id);
  const events = [
    ...inter.map((x) => ({ at: x.createdAt, kind: "i" as const, x })),
    ...hist.map((x) => ({ at: x.at, kind: "s" as const, x })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const national = user.role === "SUPER_ADMIN";

  return (
    <>
      <div className="ad-head">
        <div>
          <p className="muted small" style={{ margin: "0 0 4px" }}><Link href="/admin/leads" style={{ color: "#1c5aa0" }}>← All leads</Link></p>
          <h1>{lead.firstName} {lead.lastName}</h1>
          <p className="lede">{lead.ref} · received {fmt(lead.createdAt)}</p>
        </div>
        <StatusChip s={lead.status} />
      </div>
      <Flash msg={val(sp.msg)} err={val(sp.err)} />

      <div className="ad-grid ad-g2" style={{ alignItems: "start" }}>
        <div>
          <section className="ad-card tile">
            <h2>Details</h2>
            <dl className="dl">
              <dt>Phone</dt><dd><a href={`tel:${lead.phone}`}>{lead.phone}</a> · <a href={`https://wa.me/${lead.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></dd>
              <dt>Email</dt><dd><a href={`mailto:${lead.email}`}>{lead.email}</a></dd>
              <dt>Age</dt><dd>{lead.age ?? "—"}</dd>
              <dt>City / Wilaya</dt><dd>{lead.city}</dd>
              <dt>Interests</dt><dd>{lead.interests.map(interestLabel).join(", ")}</dd>
              <dt>Heard about us</dt><dd>{lead.heardFrom}</dd>
              <dt>Campaign</dt><dd>{camp?.name} · {sourceLabel(lead.source)}</dd>
              <dt>Local Committee</dt><dd>{lc?.name ?? <span className="chip gold">National queue</span>}<br /><span className="muted small">Routed by: {lead.routedBy}</span></dd>
              <dt>First contact</dt><dd>{lead.firstContactAt ? fmt(lead.firstContactAt) : "Not yet"}</dd>
              <dt>Assigned EPM</dt><dd>{db.users.find((u) => u.id === lead.assignedEpmId)?.name ?? "Unassigned"}</dd>
              <dt>Follow-up date</dt><dd>{lead.followUpAt ? fmt(lead.followUpAt) : "Not scheduled"}</dd>
              <dt>Consent</dt><dd>Given {fmt(lead.consentAt)}</dd>
            </dl>
          </section>

          {national && (
            <section className="ad-card">
              <h2>Assignment</h2>
              <form action={reassignLead.bind(null, id)} className="ad-form">
                <div className="ad-field"><label htmlFor="lcId">Assign to Local Committee</label>
                  <select id="lcId" name="lcId" defaultValue={lead.lcId ?? ""}>
                    <option value="">National queue (unassigned)</option>
                    {db.lcs.filter((l) => l.active || l.id === lead.lcId).map((l) => <option key={l.id} value={l.id}>{l.name}{l.active ? "" : " (inactive)"}</option>)}
                  </select></div>
                <div><button className="ad-btn" type="submit">Save assignment</button></div>
              </form>
              {assigns.length > 0 && <p className="muted small" style={{ marginTop: 12 }}>History: {assigns.map((a) => `${db.lcs.find((l) => l.id === a.lcId)?.name.replace("AIESEC in ", "") ?? "National queue"} (${a.rule})`).join(" → ")}</p>}
            </section>
          )}
        </div>

        <div>
          <section className="ad-card tile">
            <h2>Follow up</h2>
            <form action={updateLead.bind(null, id)} className="ad-form">
              <div className="ad-row">
                <div className="ad-field"><label htmlFor="status">Status</label>
                  <select id="status" name="status" defaultValue={lead.status}>{ALL_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></div>
                <div className="ad-field"><label htmlFor="type">Interaction</label>
                  <select id="type" name="type" defaultValue="NOTE">{INTERACTION_TYPES.map((t) => <option key={t} value={t}>{t[0] + t.slice(1).toLowerCase()}</option>)}</select></div>
                <div className="ad-field"><label htmlFor="epmId">Assigned EPM</label>
                  <select id="epmId" name="epmId" defaultValue={lead.assignedEpmId ?? ""}><option value="">Select EPM</option>{db.users.filter((u) => u.active && u.role === "LC_ADMIN" && (national || u.lcId === user.lcId)).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
                <div className="ad-field"><label htmlFor="followUpAt">Follow-up date</label><input id="followUpAt" name="followUpAt" type="date" defaultValue={lead.followUpAt?.slice(0, 10) ?? ""} /></div>
              </div>
              <div className="ad-field"><label htmlFor="note">Notes</label><textarea id="note" name="note" maxLength={2000} placeholder="What happened? What is the next step?" /></div>
              <div><button className="ad-btn" type="submit">Save update</button></div>
            </form>
          </section>
          <section className="ad-card">
            <h2>Activity</h2>
            <ul className="timeline">
              {events.map((e) =>
                e.kind === "i" ? (
                  <li key={e.x.id} className={e.x.type === "SYSTEM" ? "sys" : ""}>
                    <time>{fmt(e.at)} · {e.x.userName}</time>
                    <b>{e.x.type === "SYSTEM" ? "System" : e.x.type[0] + e.x.type.slice(1).toLowerCase()}</b>: {e.x.notes}
                  </li>
                ) : (
                  <li key={e.x.id} className="sys">
                    <time>{fmt(e.at)} · {e.x.by}</time>
                    Status {e.x.from ? <><StatusChip s={e.x.from} /> → </> : "set to "}<StatusChip s={e.x.to} />
                  </li>
                )
              )}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
