import { requireUser } from "@/lib/auth";
import { read } from "@/lib/db";
import { ROLES, roleLabel } from "@/lib/constants";
import { createUser, toggleUser } from "@/lib/actions";
import { Flash, fmtDay, val } from "@/components/admin";

export default async function Users({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser(["SUPER_ADMIN"]);
  const sp = await searchParams;
  const db = await read();
  return (
    <>
      <div className="ad-head"><div><h1>Users</h1><p className="lede">Create Super Admin accounts or assign an LC Admin to one Local Committee. LC Admins only see their own leads.</p></div></div>
      <Flash msg={val(sp.msg)} err={val(sp.err)} />
      <section className="ad-card tile">
        <h2>Add a user</h2>
        <form action={createUser} className="ad-form" autoComplete="off">
          <div className="ad-row">
            <div className="ad-field"><label>Full name</label><input type="text" name="name" required minLength={2} maxLength={100} /></div>
            <div className="ad-field"><label>Email</label><input type="email" name="email" required maxLength={160} /></div>
            <div className="ad-field"><label>Temporary password</label><input type="password" name="password" required minLength={10} autoComplete="new-password" /><p className="hint">At least 10 characters. Share it privately.</p></div>
          </div>
          <div className="ad-row">
            <div className="ad-field"><label>Role</label>
              <select name="role" defaultValue="LC_ADMIN">{ROLES.map((r) => <option key={r.value} value={r.value}>{r.label} — {r.hint}</option>)}</select></div>
            <div className="ad-field"><label>Local Committee (for LC users)</label>
              <select name="lcId" defaultValue=""><option value="">Not applicable</option>{db.lcs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
          </div>
          <div><button className="ad-btn" type="submit">Create account</button></div>
        </form>
      </section>
      <div className="ad-table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>LC</th><th>Created</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {db.users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}{u.id === me.id && <span className="muted small"> (you)</span>}</td><td>{u.email}</td><td>{roleLabel(u.role)}</td>
                <td>{db.lcs.find((l) => l.id === u.lcId)?.name ?? "—"}</td><td className="small">{fmtDay(u.createdAt)}</td>
                <td><span className={"chip " + (u.active ? "green" : "grey")}>{u.active ? "Active" : "Disabled"}</span></td>
                <td>{u.id !== me.id && <form action={toggleUser.bind(null, u.id)}><button className="ad-btn ghost sm" type="submit">{u.active ? "Disable" : "Enable"}</button></form>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
