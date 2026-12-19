import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/db";
import { INTERESTS } from "@/lib/constants";
import { saveInterestRoutes, assignQueue } from "@/lib/actions";
import { Flash, val } from "@/components/admin";

export default async function Routing({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["SUPER_ADMIN"]);
  const sp = await searchParams;
  const db = await read();
  const queue = db.leads.filter((l) => !l.lcId).length;
  const uncovered = db.lcs.filter((l) => l.active && l.cities.length === 0).length;
  return (
    <>
      <div className="ad-head"><div><h1>Routing rules</h1><p className="lede">When a lead arrives the engine tries these rules in order and stops at the first match. Every assignment is written to the audit trail.</p></div></div>
      <Flash msg={val(sp.msg)} err={val(sp.err)} />
      <section className="ad-card tile">
        <h2>Priority order</h2>
        <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8, fontSize: 14.5 }}>
          <li><b>Campaign LC</b>: the campaign belongs to one LC (set on <Link href="/admin/campaigns" style={{ color: "#1c5aa0" }}>Campaigns</Link>).</li>
          <li><b>LC chosen by the person</b> on the form, if that LC is active.</li>
          <li><b>City / wilaya</b> mapped to an active LC (set on <Link href="/admin/lcs" style={{ color: "#1c5aa0" }}>Local Committees</Link>).</li>
          <li><b>Interest routing</b>: the table below.</li>
          <li><b>National queue</b>: nothing matched, so someone assigns the lead by hand.</li>
        </ol>
        {uncovered > 0 && <p className="muted small" style={{ marginTop: 10 }}>{uncovered} active LC{uncovered === 1 ? " has" : "s have"} no wilaya assigned yet.</p>}
      </section>
      <section className="ad-card">
        <h2>Interest routing (rule 4)</h2>
        <form action={saveInterestRoutes} className="ad-form">
          <div className="ad-row">
            {INTERESTS.map((i) => (
              <div className="ad-field" key={i.value}><label htmlFor={"i-" + i.value}>{i.label}</label>
                <select id={"i-" + i.value} name={"interest_" + i.value} defaultValue={db.settings.interestRoutes[i.value] ?? ""}>
                  <option value="">No rule</option>{db.lcs.filter((l) => l.active).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select></div>
            ))}
          </div>
          <div><button className="ad-btn" type="submit">Save interest routing</button></div>
        </form>
      </section>
      <section className="ad-card">
        <h2>National queue</h2>
        <p className="lede" style={{ marginTop: 0 }}>{queue} lead{queue === 1 ? "" : "s"} waiting for an LC.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
          <form action={assignQueue}><button className="ad-btn" type="submit" disabled={!queue}>Re-run rules on the queue</button></form>
          <Link className="ad-btn ghost" href="/admin/leads?lc=none">View queued leads</Link>
        </div>
      </section>
    </>
  );
}
