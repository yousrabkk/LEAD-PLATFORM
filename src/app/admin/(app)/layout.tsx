import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { logout } from "@/lib/actions";
import { roleLabel } from "@/lib/constants";
import { read } from "@/lib/db";
import AdminNav from "@/components/AdminNav";

export const metadata = { title: "Admin | AIESEC in Algeria", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const lc = user.lcId ? (await read()).lcs.find((l) => l.id === user.lcId)?.name : null;
  return (
    <div className="ad">
      <header className="ad-top">
        <Link href="/admin" aria-label="Dashboard">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ad-brand" src="/assets/admin-brand.jpeg" alt="AIESEC in Algeria — Facilitating Leadership" width={579} height={214} />
        </Link>
        <AdminNav role={user.role} />
        {user.role === "SUPER_ADMIN" && <Link className="ad-parameters-link" href="/admin/parameters">⚙ Parameters</Link>}
        <div className="ad-user">
          <div className="who">{user.name}<small>{roleLabel(user.role)}{lc ? " · " + lc : ""}</small></div>
          <form action={logout}><button type="submit">Sign out</button></form>
        </div>
      </header>
      <i className="ad-band" aria-hidden="true" />
      <main className="ad-main">{children}</main>
    </div>
  );
}
