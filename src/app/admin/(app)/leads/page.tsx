import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/db";
import { visibleLeads } from "@/lib/leads";
import { ALL_STATUSES, STATUS_LABEL, INTERESTS, interestLabel, sourceLabel } from "@/lib/constants";
import { Flash, StatusChip, fmt, val } from "@/components/admin";

const PER = 25;

export default async function Leads({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  redirect("/admin/crm");
/*
  const user = await requireUser(["SUPER_ADMIN", "LC_ADMIN"]);
  const sp = await searchParams;
  const db = await read();
  const q = val(sp.q).trim().toLowerCase(), status = val(sp.status), lc = val(sp.lc), camp = val(sp.campaign), interest = val(sp.interest);
  const from = val(sp.from), to = val(sp.to);
  const page = Math.max(1, parseInt(val(sp.page)) || 1);

  let rows = visibleLeads(db, user);
  if (q) rows = rows.filter((l) => `${l.firstName} ${l.lastName} ${l.email} ${l.phone} ${l.ref} ${l.city}`.toLowerCase().includes(q));
  if (status) rows = rows.filter((l) => l.status === status);
  if (lc === "none") rows = rows.filter((l) => !l.lcId); else if (lc) rows = rows.filter((l) => l.lcId === lc);
  if (camp) rows = rows.filter((l) => l.campaignId === camp);
  if (interest) rows = rows.filter((l) => l.interests.includes(interest));
  if (from) rows = rows.filter((l) => l.createdAt.slice(0, 10) >= from);
  if (to) rows = rows.filter((l) => l.createdAt.slice(0, 10) <= to);
  rows = [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const total = rows.length, pages = Math.max(1, Math.ceil(total / PER));
  const cur = Math.min(page, pages);
  const slice = rows.slice((cur - 1) * PER, cur * PER);

  const qs = (n: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: val(sp.q), status, lc, campaign: camp, interest, from, to })) if (v) p.set(k, v);
    p.set("page", String(n));
    return "?" + p.toString();
  };
  const lcOf = (id: string | null) => db.lcs.find((l) => l.id === id)?.name.replace("AIESEC in ", "") ?? null;

  return (
    <>
      <div className="ad-head">
        <div><h1>Leads</h1><p className="lede">{user.role === "LC_ADMIN" ? "Leads assigned to your Local Committee." : "All leads across Algeria."} {total} match{total === 1 ? "" : "es"}.</p></div>
        <a className="ad-btn ghost" href="/api/leads/export" download>Export CSV</a>
      </div>
      <Flash msg={val(sp.msg)} err={val(sp.err)} />
      <form className="ad-card ad-filters" method="get">
        <div className="ad-field"><label htmlFor="q">Search</label><input id="q" type="search" name="q" defaultValue={val(sp.q)} placeholder="Name, email, phone, reference" /></div>
        <div className="ad-field"><label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={status}><option value="">All statuses</option>{ALL_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></div>
        {user.role !== "LC_ADMIN" && (
          <div className="ad-field"><label htmlFor="lc">Local Committee</label>
            <select id="lc" name="lc" defaultValue={lc}><option value="">All</option><option value="none">National queue (unassigned)</option>{db.lcs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
        )}
        <div className="ad-field"><label htmlFor="campaign">Campaign</label>
          <select id="campaign" name="campaign" defaultValue={camp}><option value="">All</option>{db.campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="ad-field"><label htmlFor="interest">Interest</label>
          <select id="interest" name="interest" defaultValue={interest}><option value="">All</option>{INTERESTS.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}</select></div>
        <div className="ad-field"><label htmlFor="from">From</label><input id="from" type="date" name="from" defaultValue={from} /></div>
        <div className="ad-field"><label htmlFor="to">To</label><input id="to" type="date" name="to" defaultValue={to} /></div>
        <div style={{ display: "flex", gap: 8 }}><button className="ad-btn" type="submit">Filter</button><Link className="ad-btn ghost" href="/admin/leads">Reset</Link></div>
      </form>

      <div className="ad-table-wrap">
        <table>
          <thead><tr><th>Reference</th><th>Name</th><th>Contact</th><th>City</th><th>Interest</th><th>Campaign</th><th>LC</th><th>Status</th><th>Received</th></tr></thead>
          <tbody>
            {slice.map((l) => (
              <tr key={l.id}>
                <td><Link href={`/admin/leads/${l.id}`}>{l.ref}</Link></td>
                <td>{l.firstName} {l.lastName}</td>
                <td className="small">{l.phone}<br /><span className="muted">{l.email}</span></td>
                <td>{l.city}</td>
                <td className="small">{l.interests.map(interestLabel).join(", ")}</td>
                <td className="small">{db.campaigns.find((c) => c.id === l.campaignId)?.name}<br /><span className="muted">{sourceLabel(l.source)}</span></td>
                <td>{lcOf(l.lcId) ?? <span className="chip gold">Unassigned</span>}</td>
                <td><StatusChip s={l.status} /></td>
                <td className="small">{fmt(l.createdAt)}</td>
              </tr>
            ))}
            {!slice.length && <tr><td colSpan={9} className="empty">No leads match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="pager">
          {cur > 1 && <Link className="ad-btn ghost sm" href={qs(cur - 1)}>Previous</Link>}
          <span>Page {cur} of {pages}</span>
          {cur < pages && <Link className="ad-btn ghost sm" href={qs(cur + 1)}>Next</Link>}
        </div>
      )}
    </>
  );
} */
}
