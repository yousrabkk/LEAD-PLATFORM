import { read } from "@/lib/db";
import { WILAYAS, INTERESTS, HEARD_FROM } from "@/lib/constants";
import LeadForm from "@/components/LeadForm";
import Stories from "@/components/Stories";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const db = await read();
  const wanted = one(sp.c).toLowerCase().slice(0, 60);
  const campaign = db.campaigns.find((c) => c.slug === wanted && c.active)?.slug ?? "general";
  const srcRaw = one(sp.s);
  const source = ["direct", "qr", "promoter", "event"].includes(srcRaw) ? srcRaw : "direct";
  const lcs = db.lcs.filter((l) => l.active).map((l) => ({ id: l.id, name: l.name }));

  return (
    <main className="lp">
      <header className="lp-top">
        <a className="lp-brand" href="#hero-title" aria-label="AIESEC in Algeria home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="lp-brand-mark" src="/assets/header-icon.png" alt="" width={29} height={29} />
          <span><strong>AIESEC <em>in Algeria</em></strong><small>FACILITATING LEADERSHIP</small></span>
        </a>
        <nav className="lp-nav" aria-label="Main navigation">
          <a href="#hero-title">HOME</a>
          <a href="#stories">WHO WE ARE</a>
          <a href="#stories">TESTIMONIALS</a>
          <a href="#application">EXCHANGE EXPLAINED</a>
          <a className="lp-register" href="#application">REGISTER</a>
        </nav>
      </header>

      <section className="lp-hero" aria-labelledby="hero-title">
        <div className="lp-hero-copy">
          <h1 className="lp-title" id="hero-title">Lead Your<br />Journey</h1>
          <p className="lp-sub">Discover global exchange and leadership<br />opportunities with AIESEC in Algeria.</p>
          <a className="lp-hero-cta" href="#application">GET STARTED <span aria-hidden="true">↓</span></a>
        </div>
      </section>

      <div className="lp-body">
        <div className="lp-panel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="lp-ptop" src="/assets/panel-top.png" alt="" aria-hidden="true" />
          <div className="lp-ribbon">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/ribbon.png" alt="" aria-hidden="true" />
            {[
              { x: 26.9, n: "8,500+", l: ["Life-changing", "experiences"] },
              { x: 49.8, n: "18+", l: ["Years in", "Algeria"] },
              { x: 72.8, n: "600+", l: ["Active", "members"] },
            ].map((s) => (
              <div className="lp-stat" key={s.n} style={{ left: s.x + "%" }}>
                <b>{s.n}</b>
                <span>{s.l[0]}<br />{s.l[1]}</span>
              </div>
            ))}
          </div>

          <div id="stories"><Stories stories={db.settings.stories} /></div>

          <div id="application">
            <LeadForm
              wilayas={[...WILAYAS]}
              lcs={lcs}
              interests={INTERESTS.map((i) => ({ ...i }))}
              heard={[...HEARD_FROM]}
              campaign={campaign}
              source={source}
            />
          </div>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="lp-bottom" src="/assets/bottom-band.png" alt="" aria-hidden="true" />
      <footer className="lp-foot">AIESEC in Algeria &bull; Offline Lead Capture Portal &bull; &copy; 2026 AIESEC in Algeria</footer>
    </main>
  );
}
