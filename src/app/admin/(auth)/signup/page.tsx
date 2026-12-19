import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { read } from "@/lib/db";
import { signupAdmin } from "@/lib/actions";
import { Flash, val } from "@/components/admin";

export const dynamic = "force-dynamic";

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (await getUser()) redirect("/admin");
  const sp = await searchParams;
  const taken = (await read()).users.length > 0;
  if (taken) {
    return (
      <main className="au-card">
        <h1>Administrator already set up</h1>
        <p className="lede">Self sign-up is only open for the very first administrator. To get an account, ask the National Admin to create one for you under Users.</p>
        <Link className="ad-btn" href="/admin/login">Go to sign in</Link>
      </main>
    );
  }
  return (
    <main className="au-card">
      <h1>Create the administrator account</h1>
      <p className="lede">This first account becomes the Super Admin. It can manage every Local Committee, campaign and user.</p>
      <Flash msg={val(sp.msg)} err={val(sp.err)} />
      <form action={signupAdmin} className="ad-form">
        <div className="ad-field"><label htmlFor="name">Full name</label><input id="name" name="name" type="text" autoComplete="name" required minLength={2} /></div>
        <div className="ad-field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required /></div>
        <div className="ad-field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} /><p className="hint">At least 10 characters.</p></div>
        <div className="ad-field"><label htmlFor="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={10} /></div>
        <button className="ad-btn" type="submit">Create administrator account</button>
      </form>
      <p className="lede" style={{ marginTop: 14 }}>Already have an account? <Link href="/admin/login" style={{ color: "#1c5aa0", fontWeight: 700 }}>Sign in</Link></p>
    </main>
  );
}
