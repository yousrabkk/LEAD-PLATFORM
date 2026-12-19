"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { mutate, read, uid, now, audit } from "./db";
import { createSession, destroySession, getUser, hashPassword, requireUser, verifyPassword } from "./auth";
import { changeStatus, logContact, canSeeLead, rateLimit, resetLimit } from "./leads";
import { addDemoLeads, removeDemo } from "./demo";
import { ALL_STATUSES, INTERACTION_TYPES, ROLES, WILAYAS, INTEREST_VALUES, type Role, type Status } from "./constants";
import type { ActivationStatus } from "./types";

const s = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const go = (path: string, kind: "msg" | "err", text: string): never =>
  redirect(`${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(text)}`);
const slugify = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "local").trim();
}

// ---------- auth ----------
export async function signupAdmin(f: FormData) {
  const name = s(f, "name", 100), email = s(f, "email", 160).toLowerCase();
  const pw = String(f.get("password") ?? ""), pw2 = String(f.get("confirm") ?? "");
  const back = (e: string) => go("/admin/signup", "err", e);
  if ((await read()).users.length > 0) back("An administrator already exists. Ask the National Admin to create your account.");
  if (name.length < 2) back("Enter your full name.");
  if (!EMAIL.test(email)) back("Enter a valid email address.");
  if (pw.length < 10) back("Use a password with at least 10 characters.");
  if (pw !== pw2) back("The two passwords don't match.");
  if (!rateLimit("signup:" + (await clientIp()), 10, 600000)) back("Too many attempts. Try again in a few minutes.");
  const id = uid();
  const created = await mutate((db) => {
    if (db.users.length > 0) return false; // lost a race
    db.users.push({ id, name, email, passwordHash: hashPassword(pw), role: "SUPER_ADMIN", lcId: null, active: true, createdAt: now() });
    audit(db, name, "user.created", email, "First National Admin (self sign-up)");
    return true;
  });
  if (!created) back("An administrator already exists. Ask the National Admin to create your account.");
  await createSession(id);
  redirect("/admin?msg=" + encodeURIComponent("Welcome! Your administrator account is ready."));
}

export async function login(f: FormData) {
  const email = s(f, "email", 160).toLowerCase(), pw = String(f.get("password") ?? "");
  const key = "login:" + email + ":" + (await clientIp());
  if (!rateLimit(key, 8, 10 * 60000)) go("/admin/login", "err", "Too many failed attempts. Try again in 10 minutes.");
  const u = (await read()).users.find((x) => x.email === email);
  // run a hash either way to keep timing similar
  const ok = u ? verifyPassword(pw, u.passwordHash) : (verifyPassword(pw, "scrypt$00$00"), false);
  if (!u || !ok || !u.active) go("/admin/login", "err", "That email and password don't match an active account.");
  resetLimit(key);
  await createSession(u!.id);
  await mutate((db) => audit(db, u!.name, "auth.login", u!.email));
  redirect("/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}

// ---------- leads ----------
export async function updateLead(leadId: string, f: FormData) {
  const user = await requireUser();
  const back = `/admin/leads/${leadId}`;
  const to = s(f, "status", 40) as Status, note = s(f, "note", 2000), type = s(f, "type", 20);
  const epmId = s(f, "epmId", 60), followUpAt = s(f, "followUpAt", 10);
  await mutate((db) => {
    const lead = db.leads.find((l) => l.id === leadId);
    if (!lead || !canSeeLead(user, lead)) return;
    if (f.has("epmId")) {
      if (!epmId) {
        lead.assignedEpmId = null;
      } else {
      const epm = db.users.find((u) => u.id === epmId && u.active && u.role === "LC_ADMIN");
      if (!epm || (user.role === "LC_ADMIN" && epm.lcId !== user.lcId)) return;
      lead.assignedEpmId = epm.id;
      audit(db, user.name, "lead.epm_assigned", lead.ref, epm.name);
      }
    }
    if (f.has("followUpAt")) lead.followUpAt = followUpAt || null;
    const t = (INTERACTION_TYPES as readonly string[]).includes(type) ? type : "NOTE";
    if (note || t !== "NOTE") {
      db.interactions.push({ id: uid(), leadId, userId: user.id, userName: user.name, type: t as never, notes: note || "(no notes)", createdAt: now() });
      logContact(lead, t);
    }
    if ((ALL_STATUSES as readonly string[]).includes(to) && to !== lead.status) {
      const from = lead.status;
      changeStatus(db, lead, to, user.name);
      audit(db, user.name, "lead.status", lead.ref, `${from} → ${to}`);
    }
    lead.updatedAt = now();
  });
  revalidatePath("/admin", "layout");
  go(back, "msg", "Lead updated.");
}

export async function updateLeadStatus(leadId: string, status: string) {
  const user = await requireUser(["SUPER_ADMIN", "LC_ADMIN"]);
  await mutate((db) => {
    const lead = db.leads.find((l) => l.id === leadId);
    const to = status as Status;
    if (!lead || !canSeeLead(user, lead) || !(ALL_STATUSES as readonly string[]).includes(to)) return;
    const from = lead.status;
    changeStatus(db, lead, to, user.name);
    audit(db, user.name, "lead.status", lead.ref, `${from} → ${to}`);
  });
  revalidatePath("/admin", "layout");
}

export async function assignEpm(leadId: string, epmId: string) {
  const user = await requireUser(["SUPER_ADMIN", "LC_ADMIN"]);
  await mutate((db) => {
    const lead = db.leads.find((l) => l.id === leadId);
    const epm = db.users.find((u) => u.id === epmId && u.active && u.role === "LC_ADMIN");
    if (!lead || !canSeeLead(user, lead) || !epm || (user.role === "LC_ADMIN" && epm.lcId !== user.lcId)) return;
    lead.assignedEpmId = epm.id;
    lead.updatedAt = now();
    audit(db, user.name, "lead.epm_assigned", lead.ref, epm.name);
  });
  revalidatePath("/admin", "layout");
}

export async function reassignLead(leadId: string, f: FormData) {
  const user = await requireUser(["SUPER_ADMIN"]);
  const lcId = s(f, "lcId", 60);
  await mutate((db) => {
    const lead = db.leads.find((l) => l.id === leadId);
    if (!lead) return;
    const lc = db.lcs.find((l) => l.id === lcId);
    lead.lcId = lc ? lc.id : null;
    lead.routedBy = "Manual assignment";
    db.assignments.push({ id: uid(), leadId, lcId: lead.lcId, rule: "Manual assignment", by: user.name, at: now() });
    if (lc && lead.status === "NEW") changeStatus(db, lead, "ASSIGNED", user.name);
    lead.updatedAt = now();
    audit(db, user.name, "lead.reassigned", lead.ref, lc ? lc.name : "National queue");
  });
  revalidatePath("/admin", "layout");
  go(`/admin/leads/${leadId}`, "msg", "Lead reassigned.");
}

// ---------- campaigns ----------
export async function saveCampaign(f: FormData) {
  const user = await requireUser(["SUPER_ADMIN", "LC_ADMIN"]);
  const id = s(f, "id", 60), name = s(f, "name", 100);
  if (name.length < 3) go("/admin/campaigns", "err", "Give the campaign a name (at least 3 characters).");
  const requestedLcId = s(f, "lcId", 60) || null;
  const lcId = user.role === "LC_ADMIN" ? user.lcId : requestedLcId;
  if (user.role === "LC_ADMIN" && !lcId) go("/admin/campaigns", "err", "Your account is not assigned to an LC.");
  const res = await mutate((db) => {
    let slug = slugify(s(f, "slug", 60) || name) || "campaign";
    const existing = id ? db.campaigns.find((c) => c.id === id) : undefined;
    if (!existing) { let base = slug, n = 2; while (db.campaigns.some((c) => c.slug === slug)) slug = base + "-" + n++; }
    const data = {
      name, location: s(f, "location", 120), lcId: lcId && db.lcs.some((l) => l.id === lcId) ? lcId : null,
      startDate: s(f, "start", 10) || null, endDate: s(f, "end", 10) || null,
    };
    if (existing) {
      if (user.role === "LC_ADMIN" && existing.lcId !== user.lcId) return "forbidden";
      Object.assign(existing, data);
      const event = db.events.find((item) => item.campaignId === existing.id);
      if (event) Object.assign(event, { title: name, date: data.startDate ?? event.date, location: data.location, lcId: data.lcId, updatedAt: now() });
      audit(db, user.name, "campaign.updated", existing.slug); return "updated";
    }
    db.campaigns.push({ id: uid(), slug, active: true, createdAt: now(), ...data });
    const createdCampaign = db.campaigns[db.campaigns.length - 1];
    db.events.push({ id: uid(), title: name, date: data.startDate ?? now().slice(0, 10), location: data.location, university: data.location, campaignId: createdCampaign.id, lcId: data.lcId, status: "PLANNED", organizers: [], participants: [], documentLinks: [], expectedAttendance: 0, confirmedAttendance: 0, actualAttendance: 0, universityClub: "", representativeName: "", representativeContact: "", communicationOwnerId: null, checklist: [], tasks: [], coordinationUpdates: [], notes: "", createdAt: now(), updatedAt: now() });
    audit(db, user.name, "campaign.created", slug);
    return "created";
  });
  revalidatePath("/admin/campaigns");
  if (res === "forbidden") go("/admin/campaigns", "err", "You can only manage campaigns owned by your LC.");
  go("/admin/campaigns", "msg", res === "created" ? "Campaign created." : "Campaign updated.");
}
export async function toggleCampaign(id: string) {
  const user = await requireUser(["SUPER_ADMIN", "LC_ADMIN"]);
  await mutate((db) => {
    const c = db.campaigns.find((x) => x.id === id);
    if (!c || c.slug === "general" || (user.role === "LC_ADMIN" && c.lcId !== user.lcId)) return;
    c.active = !c.active;
    audit(db, user.name, c.active ? "campaign.activated" : "campaign.archived", c.slug);
  });
  revalidatePath("/admin/campaigns");
  redirect("/admin/campaigns");
}

export async function saveActivation(f: FormData) {
  const user = await requireUser(["SUPER_ADMIN", "LC_ADMIN"]);
  const id = s(f, "id", 60), title = s(f, "title", 120), date = s(f, "date", 10);
  const status = s(f, "status", 30) as ActivationStatus;
  if (title.length < 3 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) go("/admin/activations", "err", "Add an activation title and valid date.");
  if (!["PLANNED", "IN_PROGRESS", "READY", "COMPLETED", "CANCELLED"].includes(status)) go("/admin/activations", "err", "Choose a valid activation status.");
  await mutate((db) => {
    const requestedLc = s(f, "lcId", 60) || null;
    const lcId = user.role === "LC_ADMIN" ? user.lcId : requestedLc;
    const existing = id ? db.events.find((e) => e.id === id) : undefined;
    if (existing && user.role === "LC_ADMIN" && existing.lcId !== user.lcId) return;
    const csv = (key: string, max: number) => s(f, key, max).split(",").map((x) => x.trim()).filter(Boolean);
    let campaignId = s(f, "campaignId", 60) || null;
    if (!campaignId) {
      let slug = slugify(`${title}-${date}`) || "offline-activation"; const base = slug; let n = 2;
      while (db.campaigns.some((c) => c.slug === slug)) slug = `${base}-${n++}`;
      const campaign = { id: uid(), name: title, slug, location: s(f, "location", 160), startDate: date, endDate: date, lcId, active: true, createdAt: now() };
      db.campaigns.push(campaign); campaignId = campaign.id;
      audit(db, user.name, "campaign.created", slug, "Created from offline activation");
    }
    const data = {
      title, date, location: s(f, "location", 160), university: s(f, "university", 160), campaignId,
      lcId, status, organizers: csv("organizers", 500), participants: csv("participants", 1000), documentLinks: csv("documentLinks", 1000),
      expectedAttendance: Math.max(0, Number(s(f, "expectedAttendance", 10)) || 0), confirmedAttendance: Math.max(0, Number(s(f, "confirmedAttendance", 10)) || 0), actualAttendance: Math.max(0, Number(s(f, "actualAttendance", 10)) || 0),
      universityClub: s(f, "universityClub", 160), representativeName: s(f, "representativeName", 120), representativeContact: s(f, "representativeContact", 160), communicationOwnerId: s(f, "communicationOwnerId", 60) || null,
      checklist: csv("checklist", 1000), tasks: csv("tasks", 1000), coordinationUpdates: s(f, "coordinationUpdates", 2000).split("\n").map((x) => x.trim()).filter(Boolean), notes: s(f, "notes", 2000), updatedAt: now(),
    };
    if (existing) Object.assign(existing, data);
    else db.events.push({ id: uid(), createdAt: now(), ...data });
    audit(db, user.name, existing ? "activation.updated" : "activation.created", title);
  });
  revalidatePath("/admin", "layout");
  go("/admin/activations", "msg", id ? "Activation updated." : "Activation created.");
}

export async function updateActivationDate(eventId: string, date: string) {
  const user = await requireUser(["SUPER_ADMIN", "LC_ADMIN"]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  await mutate((db) => {
    const event = db.events.find((item) => item.id === eventId);
    if (!event || (user.role === "LC_ADMIN" && event.lcId !== user.lcId)) return;
    const previousDate = event.date;
    event.date = date; event.updatedAt = now();
    const campaign = db.campaigns.find((item) => item.id === event.campaignId);
    if (campaign && campaign.startDate === previousDate) campaign.startDate = date;
    if (campaign && campaign.endDate === previousDate) campaign.endDate = date;
    audit(db, user.name, "activation.rescheduled", event.title, `${previousDate} → ${date}`);
  });
  revalidatePath("/admin/activations");
}

// ---------- LCs ----------
export async function saveLC(f: FormData) {
  const user = await requireUser(["SUPER_ADMIN"]);
  const id = s(f, "id", 60), name = s(f, "name", 100), city = s(f, "city", 60);
  if (name.length < 3) go("/admin/lcs", "err", "Give the LC a name.");
  const cities = f.getAll("cities").map(String).filter((c) => (WILAYAS as readonly string[]).includes(c));
  if (city && (WILAYAS as readonly string[]).includes(city) && !cities.includes(city)) cities.push(city);
  await mutate((db) => {
    const data = { name, city, cities, email: s(f, "email", 160) };
    const ex = id ? db.lcs.find((l) => l.id === id) : undefined;
    if (ex) { Object.assign(ex, data); audit(db, user.name, "lc.updated", name); }
    else { db.lcs.push({ id: uid(), active: true, ...data }); audit(db, user.name, "lc.created", name); }
  });
  revalidatePath("/admin", "layout");
  go("/admin/lcs", "msg", "Local Committee saved.");
}
export async function toggleLC(id: string) {
  const user = await requireUser(["SUPER_ADMIN"]);
  await mutate((db) => {
    const l = db.lcs.find((x) => x.id === id);
    if (!l) return;
    l.active = !l.active;
    audit(db, user.name, l.active ? "lc.activated" : "lc.deactivated", l.name);
  });
  revalidatePath("/admin", "layout");
  redirect("/admin/lcs");
}

// ---------- routing ----------
export async function saveInterestRoutes(f: FormData) {
  const user = await requireUser(["SUPER_ADMIN"]);
  await mutate((db) => {
    const m: Record<string, string> = {};
    for (const i of INTEREST_VALUES) {
      const v = s(f, "interest_" + i, 60);
      if (v && db.lcs.some((l) => l.id === v)) m[i] = v;
    }
    db.settings.interestRoutes = m;
    audit(db, user.name, "routing.updated", "interest routes");
  });
  go("/admin/routing", "msg", "Interest routing saved.");
}
export async function assignQueue() {
  const user = await requireUser(["SUPER_ADMIN"]);
  const { routeLead } = await import("./routing");
  const n = await mutate((db) => {
    let n = 0;
    for (const l of db.leads.filter((x) => !x.lcId)) {
      const r = routeLead(db, { campaignId: l.campaignId, city: l.city, lcPref: l.lcPref, interests: l.interests });
      if (r.lcId) {
        l.lcId = r.lcId; l.routedBy = r.rule + " (re-run)";
        db.assignments.push({ id: uid(), leadId: l.id, lcId: r.lcId, rule: r.rule + " (re-run)", by: user.name, at: now() });
        if (l.status === "NEW") changeStatus(db, l, "ASSIGNED", user.name);
        n++;
      }
    }
    audit(db, user.name, "routing.rerun", "national queue", `${n} leads assigned`);
    return n;
  });
  revalidatePath("/admin", "layout");
  go("/admin/routing", "msg", n ? `${n} lead${n === 1 ? "" : "s"} moved out of the national queue.` : "No queued lead matched a rule. Assign them by hand from the lead page.");
}

// ---------- users ----------
export async function createUser(f: FormData) {
  const admin = await requireUser(["SUPER_ADMIN"]);
  const name = s(f, "name", 100), email = s(f, "email", 160).toLowerCase(), pw = String(f.get("password") ?? "");
  const role = s(f, "role", 30) as Role, lcId = s(f, "lcId", 60) || null;
  if (name.length < 2) go("/admin/users", "err", "Enter the person's name.");
  if (!EMAIL.test(email)) go("/admin/users", "err", "Enter a valid email address.");
  if (pw.length < 10) go("/admin/users", "err", "Use a password with at least 10 characters.");
  if (!ROLES.some((r) => r.value === role)) go("/admin/users", "err", "Choose a role.");
  if (role === "LC_ADMIN" && !lcId) go("/admin/users", "err", "Choose the LC this person belongs to.");
  const ok = await mutate((db) => {
    if (db.users.some((u) => u.email === email)) return false;
    db.users.push({ id: uid(), name, email, passwordHash: hashPassword(pw), role, lcId: role === "LC_ADMIN" ? lcId : null, active: true, createdAt: now() });
    audit(db, admin.name, "user.created", email, role);
    return true;
  });
  if (!ok) go("/admin/users", "err", "A user with that email already exists.");
  revalidatePath("/admin/users");
  go("/admin/users", "msg", `Account created for ${name}.`);
}
export async function toggleUser(id: string) {
  const admin = await requireUser(["SUPER_ADMIN"]);
  if (id === admin.id) go("/admin/users", "err", "You can't deactivate your own account.");
  await mutate((db) => {
    const u = db.users.find((x) => x.id === id);
    if (!u) return;
    u.active = !u.active;
    audit(db, admin.name, u.active ? "user.activated" : "user.deactivated", u.email);
  });
  revalidatePath("/admin/users");
  redirect("/admin/users");
}

// ---------- content ----------
export async function saveStories(f: FormData) {
  const user = await requireUser(["SUPER_ADMIN"]);
  const url = (k: string) => {
    const v = s(f, k, 500);
    return /^https:\/\//i.test(v) ? v : "";
  };
  await mutate((db) => {
    db.settings.stories = { main: url("main"), volunteering: url("volunteering"), teaching: url("teaching"), talent: url("talent") };
    audit(db, user.name, "content.updated", "story videos");
  });
  revalidatePath("/");
  go("/admin/content", "msg", "Story videos saved. Only https:// links are kept.");
}

// ---------- demo ----------
export async function loadDemo() {
  const user = await requireUser(["SUPER_ADMIN"]);
  await mutate((db) => addDemoLeads(db, 70));
  void user;
  revalidatePath("/admin", "layout");
  go("/admin", "msg", "70 demo leads added. Remove them any time from Settings → Demo data.");
}
export async function clearDemo() {
  await requireUser(["SUPER_ADMIN"]);
  await mutate((db) => removeDemo(db));
  revalidatePath("/admin", "layout");
  go("/admin", "msg", "Demo leads removed.");
}

export async function currentUser() { return getUser(); }
