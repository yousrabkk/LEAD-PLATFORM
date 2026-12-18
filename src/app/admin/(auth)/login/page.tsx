import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { login } from "@/lib/actions";
import { Flash, val } from "@/components/admin";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (await getUser()) redirect("/admin");
  const sp = await searchParams;
  return (
    <main className="au-card">
      <h1>Sign in</h1>
      <p className="lede">Lead management for AIESEC in Algeria.</p>
      <Flash msg={val(sp.msg)} err={val(sp.err)} />
      <form action={login} className="ad-form">
        <div className="ad-field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required /></div>
        <div className="ad-field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
        <button className="ad-btn" type="submit">Sign in</button>
      </form>
      <p className="lede" style={{ marginTop: 16 }}>New to the admin portal? <Link href="/admin/signup" style={{ color: "#1c5aa0", fontWeight: 700 }}>Sign up</Link>.</p>
    </main>
  );
}
