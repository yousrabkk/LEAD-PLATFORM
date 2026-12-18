import { requireUser } from "@/lib/auth";
import LCs from "@/app/admin/(app)/lcs/page";
import Routing from "@/app/admin/(app)/routing/page";
import Users from "@/app/admin/(app)/users/page";
import Content from "@/app/admin/(app)/content/page";
import Audit from "@/app/admin/(app)/audit/page";

export default async function Parameters() {
  await requireUser(["SUPER_ADMIN"]);
  const emptyParams = Promise.resolve({});
  return <>
    <div className="ad-head parameters-header"><div><div className="eyebrow">SYSTEM CONFIGURATION</div><h1>Parameters</h1><p className="lede">Manage national settings, access, routing, content and audit history from one place.</p></div></div>
    <nav className="parameters-nav" aria-label="Parameter sections"><a href="#local-committees">Local Committees</a><a href="#routing">Routing</a><a href="#users">Users</a><a href="#stories">Stories</a><a href="#audit">Audit log</a></nav>
    <section className="parameters-section" id="local-committees"><details open><summary><span><b>Local Committees</b><small>Manage national LC coverage and activation</small></span><i>⌄</i></summary><div className="parameters-content"><LCs searchParams={emptyParams} /></div></details></section>
    <section className="parameters-section" id="routing"><details><summary><span><b>Routing</b><small>Configure lead assignment rules and national queue</small></span><i>⌄</i></summary><div className="parameters-content"><Routing searchParams={emptyParams} /></div></details></section>
    <section className="parameters-section" id="users"><details><summary><span><b>Users</b><small>Create accounts, assign roles and manage access</small></span><i>⌄</i></summary><div className="parameters-content"><Users searchParams={emptyParams} /></div></details></section>
    <section className="parameters-section" id="stories"><details><summary><span><b>Stories</b><small>Manage public story video links</small></span><i>⌄</i></summary><div className="parameters-content"><Content searchParams={emptyParams} /></div></details></section>
    <section className="parameters-section" id="audit"><details><summary><span><b>Audit log</b><small>Review national configuration and activity changes</small></span><i>⌄</i></summary><div className="parameters-content"><Audit /></div></details></section>
  </>;
}
