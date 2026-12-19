import { requireUser } from "@/lib/auth";
import { read } from "@/lib/db";
import { WILAYAS } from "@/lib/constants";
import { saveLC, toggleLC } from "@/lib/actions";
import { Flash, val } from "@/components/admin";

function LCForm({ lc }: { lc?: { id: string; name: string; city: string; cities: string[]; email: string } }) {
  return (
    <form action={saveLC} className="ad-form">
      {lc && <input type="hidden" name="id" value={lc.id} />}
      <div className="ad-row">
        <div className="ad-field"><label>Name</label><input type="text" name="name" required minLength={3} maxLength={100} defaultValue={lc?.name} placeholder="AIESEC in …" /></div>
        <div className="ad-field"><label>Home city</label>
          <select name="city" defaultValue={lc?.city ?? ""}><option value="">Select</option>{WILAYAS.map((w) => <option key={w}>{w}</option>)}</select></div>
        <div className="ad-field"><label>Contact email</label><input type="email" name="email" maxLength={160} defaultValue={lc?.email} /></div>
      </div>
      <div className="ad-field"><span className="lbl">Wilayas this LC covers</span>
        <div className="ad-checks">{WILAYAS.map((w) => (<label key={w}><input type="checkbox" name="cities" value={w} defaultChecked={lc?.cities.includes(w)} />{w}</label>))}</div>
        <p className="hint">Leads from these wilayas are routed here automatically. A wilaya should belong to one LC only; if two overlap, the first LC in the list wins.</p></div>
      <div><button className="ad-btn" type="submit">{lc ? "Save changes" : "Add Local Committee"}</button></div>
    </form>
  );
}

export default async function LCs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["SUPER_ADMIN"]);
  const sp = await searchParams;
  const db = await read();
  return (
    <>
      <div className="ad-head"><div><h1>Local Committees</h1><p className="lede">The directory the routing engine assigns leads to. Inactive LCs never receive new leads.</p></div></div>
      <Flash msg={val(sp.msg)} err={val(sp.err)} />
      <section className="ad-card tile"><h2>Add a Local Committee</h2><LCForm /></section>
      {db.lcs.map((l) => (
        <section className="ad-card" key={l.id}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            <div>
              <h3 style={{ margin: 0 }}>{l.name} <span className={"chip " + (l.active ? "green" : "grey")}>{l.active ? "Active" : "Inactive"}</span></h3>
              <p className="muted small" style={{ margin: "4px 0 0" }}>{db.leads.filter((x) => x.lcId === l.id).length} leads · covers {l.cities.length ? l.cities.join(", ") : "no wilaya yet"}</p>
            </div>
            <form action={toggleLC.bind(null, l.id)}><button className="ad-btn ghost sm" type="submit">{l.active ? "Deactivate" : "Activate"}</button></form>
          </div>
          <details style={{ marginTop: 10 }}><summary style={{ cursor: "pointer", color: "#1c5aa0", fontWeight: 700, fontSize: 14 }}>Edit</summary><div style={{ marginTop: 12 }}><LCForm lc={l} /></div></details>
        </section>
      ))}
    </>
  );
}
