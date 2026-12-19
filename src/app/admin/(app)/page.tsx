import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/db";
import { visibleLeads, computeStats } from "@/lib/leads";
import { FUNNEL, STATUS_LABEL, interestLabel, type Status } from "@/lib/constants";
import { Bars, Flash, val } from "@/components/admin";
import { loadDemo, clearDemo } from "@/lib/actions";

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await read();
  const leads = visibleLeads(db, user);
  const st = computeStats(db, leads);
  const lcName = user.lcId ? db.lcs.find((l) => l.id === user.lcId)?.name : null;
  const isAdmin = user.role === "SUPER_ADMIN";
  const hasDemo = db.leads.some((l) => l.demo);
  const today = new Date().toISOString().slice(0, 10);
  const newToday = leads.filter((l) => l.createdAt.slice(0, 10) === today).length;
  const followUp = leads.filter((l) => l.status === "ASSIGNED").length;
  const nowDay = new Date().toISOString().slice(0, 10);
  const dashboardCampaigns = db.campaigns.filter((c) => c.active && (user.role === "SUPER_ADMIN" || c.lcId === user.lcId)).map((c) => {
    const campaignLeads = leads.filter((l) => l.campaignId === c.id); const completed = c.endDate && c.endDate < nowDay; const upcoming = c.startDate && c.startDate > nowDay;
    return { ...c, count: campaignLeads.length, converted: campaignLeads.filter((l) => l.status === "CONVERTED").length, state: completed ? "Completed" : upcoming ? "Upcoming" : "Current" };
  });
  const activeCampaigns = dashboardCampaigns.filter((c) => c.state === "Current").length;

  const kpis: { n: string; l: string; warn?: boolean; link?: [string, string] }[] = [
    { n: String(st.total), l: lcName ? `Leads assigned to ${lcName}` : "Total leads" },
    { n: String(st.converted), l: "EOs gained" },
    { n: st.rates.conversion + "%", l: "Global conversion rate" },
    { n: String(activeCampaigns), l: "Active campaigns" },
    { n: String(newToday), l: "New today" },
    { n: st.rates.contact + "%", l: "Contact rate" },
    { n: st.rates.qualification + "%", l: "Qualification rate" },
    { n: st.rates.application + "%", l: "Application rate" },
    { n: st.rates.conversion + "%", l: "Conversion rate" },
    { n: st.rates.lost + "%", l: "Unresponsive / lost rate" },
    { n: st.medianFirstContactHours === null ? "—" : st.medianFirstContactHours < 1 ? "<1 h" : Math.round(st.medianFirstContactHours) + " h", l: "Median time to first contact" },
  ];

  return (
    <>
      <div className="ad-head">
        <div>
          <h1>{lcName ? `${lcName} dashboard` : "National dashboard"}</h1>
          <p className="lede">{lcName ? "Your assigned leads and how they are moving through the pipeline." : "Every offline interaction, from first form to conversion."}</p>
        </div>
        <Link className="ad-btn ghost" href="/admin/crm">Open Lead CRM</Link>
      </div>
      <Flash msg={val(sp.msg)} err={val(sp.err)} />

      {!user.lcId && st.unassigned > 0 && (
        <div className="ad-flash err" role="status">
          {st.unassigned} lead{st.unassigned === 1 ? " is" : "s are"} in the national queue with no LC. <Link href="/admin/crm?lc=none" style={{ fontWeight: 700 }}>Assign them</Link>
        </div>
      )}

      {st.total === 0 ? (
        <div className="ad-card tile">
          <h2>No leads yet</h2>
          <p className="lede">Share the registration link or QR code at your next activation. Each submission lands here already routed to the right Local Committee.</p>
          <p className="lede">Public form: <Link href="/" style={{ color: "#1c5aa0", fontWeight: 700 }}>{"/"}</Link> &nbsp;·&nbsp; Per-campaign links are on the <Link href="/admin/campaigns" style={{ color: "#1c5aa0", fontWeight: 700 }}>Campaigns</Link> page.</p>
          {isAdmin && (
            <form action={loadDemo} style={{ marginTop: 12 }}>
              <button className="ad-btn" type="submit">Load 70 demo leads to explore the dashboard</button>
            </form>
          )}
        </div>
      ) : (
        <>
          <div className="ad-kpis">
            {kpis.map((k) => (<div className="ad-kpi" key={k.l}><b>{k.n}</b><span>{k.l}</span></div>))}
            {followUp > 0 && (
              <div className="ad-kpi warn"><b>{followUp}</b><span>Waiting for first contact</span><Link href="/admin/leads?status=ASSIGNED" className="small">Review</Link></div>
            )}
          </div>

          <section className="ad-card tile"><h2>Campaign overview</h2><div className="campaign-overview">{dashboardCampaigns.slice(0, 8).map((c) => <div className="campaign-overview-row" key={c.id}><div><b>{c.name}</b><span>{c.startDate ?? "No start"} → {c.endDate ?? "Open ended"}</span></div><span className={`chip ${c.state === "Current" ? "teal" : c.state === "Completed" ? "green" : "gold"}`}>{c.state}</span><strong>{c.count} EPs · {c.converted} EOs</strong></div>)}{!dashboardCampaigns.length && <p className="muted">No campaigns in your scope yet.</p>}</div></section>

          <div className="ad-grid ad-g2">
            <section className="ad-card tile">
              <h2>Pipeline</h2>
              <Bars tone="navy" rows={(FUNNEL as readonly Status[]).map((s) => ({ label: STATUS_LABEL[s], n: s === "NEW" ? st.byStatus.NEW || 0 : st.byStatus[s] || 0 }))} />
              <p className="muted small" style={{ marginTop: 10 }}>
                Other outcomes: {["NOT_INTERESTED", "UNRESPONSIVE", "LOST", "INVALID_DATA"].map((s) => `${STATUS_LABEL[s as Status]} ${st.byStatus[s] || 0}`).join(" · ")}
              </p>
            </section>
            <section className="ad-card tile">
              <h2>Leads in the last 14 days</h2>
              <div className="days" role="img" aria-label="Leads per day, last 14 days">
                {(() => { const m = Math.max(1, ...st.perDay.map((d) => d.n)); return st.perDay.map((d) => (
                  <div key={d.day}><b>{d.n || ""}</b><i style={{ height: (d.n / m) * 100 + "%" }} /><span>{d.day.slice(8)}</span></div>
                )); })()}
              </div>
            </section>
            <section className="ad-card tile">
              <h2>By campaign</h2>
              <Bars tone="gold" rows={st.byCampaign.map((c) => ({ label: c.name, n: c.total, extra: c.converted ? `· ${c.converted} converted` : "" }))} />
            </section>
            {!user.lcId ? (
              <section className="ad-card tile">
                <h2>By Local Committee</h2>
                <Bars rows={st.byLc.map((c) => ({ label: c.name, n: c.total, extra: c.converted ? `· ${c.converted} conv.` : "" }))} />
              </section>
            ) : (
              <section className="ad-card tile">
                <h2>By interest</h2>
                <Bars rows={st.byInterest.map((i) => ({ label: interestLabel(i.key), n: i.total }))} />
              </section>
            )}
            {!user.lcId && (
              <section className="ad-card tile">
                <h2>By interest</h2>
                <Bars tone="navy" rows={st.byInterest.map((i) => ({ label: interestLabel(i.key), n: i.total }))} />
              </section>
            )}
          </div>
          {isAdmin && (hasDemo ? (
            <form action={clearDemo}><button className="ad-btn ghost sm" type="submit">Remove demo data</button></form>
          ) : (
            <form action={loadDemo}><button className="ad-btn ghost sm" type="submit">Load 70 demo leads</button></form>
          ))}
        </>
      )}
    </>
  );
}
