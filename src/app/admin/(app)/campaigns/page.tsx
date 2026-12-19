import { requireUser } from "@/lib/auth";
import { read } from "@/lib/db";
import { saveCampaign, toggleCampaign } from "@/lib/actions";
import { Flash, fmtDay, val } from "@/components/admin";

function CampaignForm({ c, lcs, fixedLcId }: { c?: { id: string; name: string; slug: string; location: string; startDate: string | null; endDate: string | null; lcId: string | null }; lcs: { id: string; name: string }[]; fixedLcId?: string | null }) {
  return (
    <form action={saveCampaign} className="ad-form">
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="ad-row">
        <div className="ad-field"><label>Name</label><input type="text" name="name" required minLength={3} maxLength={100} defaultValue={c?.name} placeholder="e.g. Campus Week — Oran" /></div>
        <div className="ad-field"><label>Location</label><input type="text" name="location" maxLength={120} defaultValue={c?.location} placeholder="University, venue or city" /></div>
      </div>
      <div className="ad-row">
        <div className="ad-field"><label>Starts</label><input type="date" name="start" defaultValue={c?.startDate ?? ""} /></div>
        <div className="ad-field"><label>Ends</label><input type="date" name="end" defaultValue={c?.endDate ?? ""} /></div>
        <div className="ad-field"><label>Belongs to one LC?</label>
          {fixedLcId ? <><input type="hidden" name="lcId" value={fixedLcId} /><input type="text" value={lcs.find((l) => l.id === fixedLcId)?.name ?? "Your LC"} readOnly /></> : <select name="lcId" defaultValue={c?.lcId ?? ""}><option value="">No: route by city / interest</option>{lcs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>}
          <p className="hint">Every lead from this campaign is assigned to the campaign&rsquo;s LC first.</p></div>
        {!c && <div className="ad-field"><label>Link name (optional)</label><input type="text" name="slug" maxLength={40} placeholder="auto from name" /></div>}
      </div>
      <div><button className="ad-btn" type="submit">{c ? "Save changes" : "Create campaign"}</button></div>
    </form>
  );
}

export default async function Campaigns({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser(["SUPER_ADMIN", "LC_ADMIN"]);
  const sp = await searchParams;
  const db = await read();
  const lcs = db.lcs.filter((l) => l.active && (user.role === "SUPER_ADMIN" || l.id === user.lcId)).map((l) => ({ id: l.id, name: l.name }));
  const campaigns = user.role === "SUPER_ADMIN" ? db.campaigns : db.campaigns.filter((c) => c.lcId === user.lcId);
  return (
    <>
      <div className="ad-head"><div><h1>Campaigns</h1><p className="lede">{user.role === "LC_ADMIN" ? "Create and manage activation campaigns for your LC. Each campaign gets a shareable registration link and its own lead count." : "Every lead is tied to a campaign. Give each activation its own link or QR code so you can compare them later."}</p></div></div>
      <Flash msg={val(sp.msg)} err={val(sp.err)} />
      <section className="ad-card tile"><h2>New campaign</h2><CampaignForm lcs={lcs} fixedLcId={user.role === "LC_ADMIN" ? user.lcId : undefined} /></section>
      <div className="ad-table-wrap">
        <table>
          <thead><tr><th>Campaign</th><th>Registration link</th><th>Owner LC</th><th>Dates</th><th>Leads</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {campaigns.map((c) => {
              const n = db.leads.filter((l) => l.campaignId === c.id).length;
              return (
                <tr key={c.id}>
                  <td><b>{c.name}</b><br /><span className="muted small">{c.location}</span></td>
                  <td className="small"><code>/?c={c.slug}&amp;s=qr</code></td>
                  <td>{db.lcs.find((l) => l.id === c.lcId)?.name ?? <span className="muted">Route by rules</span>}</td>
                  <td className="small">{c.startDate ? fmtDay(c.startDate) : "—"} → {c.endDate ? fmtDay(c.endDate) : "—"}</td>
                  <td>{n}</td>
                  <td><span className={"chip " + (c.active ? "green" : "grey")}>{c.active ? "Active" : "Archived"}</span></td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <details><summary className="ad-btn ghost sm" style={{ listStyle: "none", display: "inline-flex" }}>Edit</summary>
                      <div className="ad-card" style={{ position: "absolute", right: 56, zIndex: 5, width: "min(560px, 90vw)", marginTop: 6 }}><CampaignForm c={c} lcs={lcs} fixedLcId={user.role === "LC_ADMIN" ? user.lcId : undefined} /></div>
                    </details>
                    {c.slug !== "general" && (
                      <form action={toggleCampaign.bind(null, c.id)} style={{ display: "inline", marginLeft: 6 }}>
                        <button className="ad-btn ghost sm" type="submit">{c.active ? "Archive" : "Reactivate"}</button>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
