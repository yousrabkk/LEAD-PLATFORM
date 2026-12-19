import { requireUser } from "@/lib/auth";
import { read } from "@/lib/db";
import { fmt } from "@/components/admin";

export default async function Audit() {
  await requireUser(["SUPER_ADMIN"]);
  const rows = [...(await read()).audit].reverse().slice(0, 300);
  return (
    <>
      <div className="ad-head"><div><h1>Audit log</h1><p className="lede">Assignments, status changes and configuration changes. Showing the latest {rows.length}.</p></div></div>
      <div className="ad-table-wrap">
        <table>
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Item</th><th>Detail</th></tr></thead>
          <tbody>
            {rows.map((a) => (<tr key={a.id}><td className="small">{fmt(a.at)}</td><td>{a.actor}</td><td><code>{a.action}</code></td><td>{a.entity}</td><td className="small">{a.detail}</td></tr>))}
            {!rows.length && <tr><td colSpan={5} className="empty">Nothing recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
