"use client";
import { useEffect, useRef, useState } from "react";
import { enqueue, flushQueue, newId, readQueue } from "./queue";

type Opt = { value: string; label: string; hint: string };
interface Props {
  wilayas: string[]; lcs: { id: string; name: string }[]; interests: Opt[]; heard: string[];
  campaign: string; source: string;
}
type Done = { kind: "online" | "duplicate" | "offline"; first: string; ref?: string; lcName?: string | null };

const Flag = () => (
  <svg viewBox="0 0 16 11" aria-hidden="true">
    <rect width="8" height="11" fill="#0a7a3d" /><rect x="8" width="8" height="11" fill="#fff" />
    <circle cx="8.3" cy="5.5" r="2.6" fill="#d21034" /><circle cx="9.1" cy="5.5" r="2.1" fill="#fff" /><circle cx="9.2" cy="5.5" r="1.75" fill="#fff" />
    <path d="M8.9 5.5l1.7-.55-1.05 1.45V4.6l1.05 1.45z" fill="#d21034" />
  </svg>
);

const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

export default function LeadForm({ wilayas, lcs, interests, heard, campaign, source }: Props) {
  const [v, setV] = useState({ name: "", email: "", phone: "", age: "", city: "", lc: "", heardFrom: "", website: "" });
  const [picked, setPicked] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [banner, setBanner] = useState("");
  const [waiting, setWaiting] = useState(0);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = async () => {
      if (!readQueue().length) { setWaiting(0); return; }
      setWaiting(await flushQueue());
    };
    setWaiting(readQueue().length);
    sync();
    window.addEventListener("online", sync);
    const t = setInterval(sync, 30000);
    return () => { window.removeEventListener("online", sync); clearInterval(t); };
  }, []);

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setV((s) => ({ ...s, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: "" }));
  };
  const toggle = (val: string) => {
    setPicked((p) => (p.includes(val) ? p.filter((x) => x !== val) : [...p, val]));
    if (errors.interests) setErrors((x) => ({ ...x, interests: "" }));
  };

  function check() {
    const e: Record<string, string> = {};
    if (v.name.trim().length < 2) e.name = "Enter your full name.";
    if (!EMAIL.test(v.email.trim())) e.email = "Enter a valid email address, like name@example.com.";
    if (v.phone.replace(/\D/g, "").length < 8) e.phone = "Enter a valid phone number.";
    if (v.age.trim() && !(Number(v.age) >= 14 && Number(v.age) <= 99)) e.age = "Enter an age between 14 and 99.";
    if (!v.city) e.city = "Select your city / wilaya.";
    if (!picked.length) e.interests = "Select at least one option.";
    if (!v.heardFrom) e.heardFrom = "Tell us how you heard about us.";
    if (!consent) e.consent = "Please agree to be contacted so we can follow up.";
    return e;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (busy) return;
    setBanner("");
    const e = check();
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0];
      document.getElementById("f-" + first)?.focus();
      return;
    }
    const raw = v.phone.trim();
    const payload = {
      name: v.name, email: v.email, phone: raw.startsWith("+") || raw.startsWith("00") ? raw : "+213" + raw.replace(/\D/g, "").replace(/^0/, ""),
      age: v.age, city: v.city, lc: v.lc, interests: picked, heardFrom: v.heardFrom, consent,
      campaign, source, clientId: newId(), website: v.website,
    };
    setBusy(true);
    const first = v.name.trim().split(" ")[0];
    try {
      const r = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (r.status === 422) {
        const j = await r.json();
        setErrors(j.errors || {});
        setBanner("Some details need another look. Check the highlighted fields.");
      } else if (r.status === 429) {
        setBanner("Too many submissions from this connection. Please wait a minute and try again.");
      } else if (!r.ok) {
        throw new Error("server");
      } else {
        const j = await r.json();
        setDone({ kind: j.duplicate ? "duplicate" : "online", first, ref: j.ref, lcName: j.lcName });
        reset();
      }
    } catch {
      // network or server problem: keep it on the device and sync later
      enqueue(payload);
      setWaiting(readQueue().length);
      setDone({ kind: "offline", first });
      reset();
    } finally {
      setBusy(false);
      requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
    }
  }
  function reset() {
    setV({ name: "", email: "", phone: "", age: "", city: "", lc: "", heardFrom: "", website: "" });
    setPicked([]); setConsent(false); setErrors({});
  }

  const E = ({ k }: { k: string }) => (errors[k] ? <p className="lp-err" id={"e-" + k} role="alert">{errors[k]}</p> : null);
  const inv = (k: string) => (errors[k] ? true : undefined);

  if (done) {
    return (
      <div className="lp-form" ref={top}>
        <div className="lp-done" role="status">
          <div className="tick" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </div>
          {done.kind === "offline" ? (
            <>
              <h2>Saved on this device</h2>
              <p>Thank you, {done.first}! There is no connection right now, so your details are stored safely on this device and will be sent automatically as soon as it is back online.</p>
            </>
          ) : done.kind === "duplicate" ? (
            <>
              <h2>You&rsquo;re already with us</h2>
              <p>Welcome back, {done.first}! We found your earlier registration and added this request to it.{done.lcName ? ` The team at ${done.lcName} will be in touch.` : " The team will be in touch."}</p>
              <div className="ref">{done.ref}</div>
            </>
          ) : (
            <>
              <h2>Thank you, {done.first}!</h2>
              <p>Your details are in. {done.lcName ? `The team at ${done.lcName} will contact you soon.` : "The AIESEC in Algeria team will contact you soon."}</p>
              <div className="ref">{done.ref}</div>
            </>
          )}
          <button type="button" className="lp-submit" onClick={() => setDone(null)}>Add another person</button>
          {waiting > 0 && <p className="lp-pending">{waiting} {waiting === 1 ? "registration is" : "registrations are"} waiting on this device to sync.</p>}
        </div>
      </div>
    );
  }

  return (
    <form className="lp-form" onSubmit={submit} noValidate ref={top as never} aria-labelledby="f-title">
      <h2 id="f-title">Offline Registration</h2>
      <p className="lp-req-note">Fields marked <span className="lp-star">*</span> are required.</p>
      {banner && <div className="lp-alert" role="alert">{banner}</div>}

      <div className="lp-field">
        <label htmlFor="f-name">Full name <span className="lp-star">*</span></label>
        <input id="f-name" className="lp-input" autoComplete="name" placeholder="Your full name" value={v.name} onChange={set("name")} aria-invalid={inv("name")} aria-describedby={errors.name ? "e-name" : undefined} maxLength={120} />
        <E k="name" />
      </div>
      <div className="lp-field">
        <label htmlFor="f-email">Email address <span className="lp-star">*</span></label>
        <input id="f-email" className="lp-input" type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={v.email} onChange={set("email")} aria-invalid={inv("email")} aria-describedby={errors.email ? "e-email" : undefined} maxLength={160} />
        <E k="email" />
      </div>
      <div className="lp-field">
        <label htmlFor="f-phone">Phone number <span className="lp-star">*</span></label>
        <div className="lp-phone" data-invalid={errors.phone ? "true" : undefined}>
          <span className="pre"><Flag />+213</span><span className="bar" aria-hidden="true" />
          <input id="f-phone" className="lp-input" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="Phone number" value={v.phone} onChange={set("phone")} aria-invalid={inv("phone")} aria-describedby={errors.phone ? "e-phone" : undefined} maxLength={24} />
        </div>
        <E k="phone" />
      </div>
      <div className="lp-field">
        <label htmlFor="f-age">Age</label>
        <input id="f-age" className="lp-input" type="number" inputMode="numeric" min={14} max={99} placeholder="Your age" value={v.age} onChange={set("age")} aria-invalid={inv("age")} aria-describedby={errors.age ? "e-age" : undefined} />
        <E k="age" />
      </div>
      <div className="lp-field">
        <label htmlFor="f-city">City / Wilaya <span className="lp-star">*</span></label>
        <select id="f-city" className="lp-select" value={v.city} onChange={set("city")} aria-invalid={inv("city")} aria-describedby={errors.city ? "e-city" : undefined}>
          <option value="">Select your city / wilaya</option>
          {wilayas.map((w) => <option key={w}>{w}</option>)}
        </select>
        <E k="city" />
      </div>
      <div className="lp-field">
        <label htmlFor="f-lc">Local Committee (if known)</label>
        <select id="f-lc" className="lp-select" value={v.lc} onChange={set("lc")}>
          <option value="">Select / Help me find my LC</option>
          {lcs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </div>
      <fieldset className="lp-field" aria-describedby={errors.interests ? "e-interests" : undefined}>
        <legend className="lp-legend">What are you interested in? <span className="lp-star">*</span></legend>
        {interests.map((o, i) => (
          <label className="lp-opt" key={o.value}>
            <input id={i === 0 ? "f-interests" : undefined} type="checkbox" checked={picked.includes(o.value)} onChange={() => toggle(o.value)} />
            <span>{o.label} &mdash; {o.hint}</span>
          </label>
        ))}
        <E k="interests" />
      </fieldset>
      <div className="lp-field">
        <label htmlFor="f-heardFrom">How did you hear about us? <span className="lp-star">*</span></label>
        <select id="f-heardFrom" className="lp-select" value={v.heardFrom} onChange={set("heardFrom")} aria-invalid={inv("heardFrom")} aria-describedby={errors.heardFrom ? "e-heardFrom" : undefined}>
          <option value="">Select an option</option>
          {heard.map((h) => <option key={h}>{h}</option>)}
        </select>
        <E k="heardFrom" />
      </div>

      {/* honeypot: real people never see or fill this */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", height: 0, overflow: "hidden" }}>
        <label>Website<input tabIndex={-1} autoComplete="off" value={v.website} onChange={set("website")} /></label>
      </div>

      <div className="lp-consent">
        <label className="lp-opt">
          <input id="f-consent" type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); if (errors.consent) setErrors((x) => ({ ...x, consent: "" })); }} aria-invalid={inv("consent")} />
          <span>I agree to be contacted by AIESEC in Algeria about relevant opportunities.</span>
        </label>
        <E k="consent" />
        <p className="lp-fineprint">If you are offline, your details stay on this device and are sent automatically once you reconnect.</p>
      </div>

      <button className="lp-submit" type="submit" disabled={busy}>{busy ? "Sending…" : "Submit your application →"}</button>
      {waiting > 0 && <p className="lp-pending" role="status">{waiting} {waiting === 1 ? "registration is" : "registrations are"} waiting on this device to sync.</p>}
    </form>
  );
}
