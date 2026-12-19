import { mutate, read, uid, now, audit } from "./db";
import { routeLead } from "./routing";
import {
  WILAYAS, INTEREST_VALUES, HEARD_FROM, FUNNEL, STATUS_LABEL, CONTACT_TYPES,
  type Status,
} from "./constants";
import type { DB, Lead, User } from "./types";

// ---------- helpers ----------
export function normalizePhone(raw: string): string {
  let p = raw.replace(/[\s().-]/g, "");
  if (p.startsWith("00")) p = "+" + p.slice(2);
  if (/^0[5-7]\d{8}$/.test(p)) p = "+213" + p.slice(1);          // 05/06/07 mobile
  else if (/^0\d{8}$/.test(p)) p = "+213" + p.slice(1);           // landline
  else if (/^[5-7]\d{8}$/.test(p)) p = "+213" + p;
  return p;
}
export const phoneKey = (p: string) => p.replace(/\D/g, "").replace(/^213/, "").replace(/^0/, "");
const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

export interface LeadInput {
  name?: unknown; email?: unknown; phone?: unknown; age?: unknown; city?: unknown; lc?: unknown;
  interests?: unknown; heardFrom?: unknown; consent?: unknown;
  campaign?: unknown; source?: unknown; clientId?: unknown;
}
export type Validation =
  | { ok: true; value: { firstName: string; lastName: string; email: string; phone: string; age: number | null; city: string; lcPref: string | null; interests: string[]; heardFrom: string; campaign: string; source: string; clientId: string | null } }
  | { ok: false; errors: Record<string, string> };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function validateLead(b: LeadInput): Validation {
  const errors: Record<string, string> = {};
  const name = str(b.name, 120).replace(/\s+/g, " ");
  if (name.length < 2) errors.name = "Enter your full name.";
  const email = str(b.email, 160).toLowerCase();
  if (!EMAIL.test(email)) errors.email = "Enter a valid email address, like name@example.com.";
  const phone = normalizePhone(str(b.phone, 40));
  if (!/^\+?\d{8,15}$/.test(phone)) errors.phone = "Enter a valid phone number.";
  else if (phone.startsWith("+213") && !/^\+213[567]\d{8}$/.test(phone) && !/^\+213[234]\d{7,8}$/.test(phone))
    errors.phone = "Enter a valid Algerian phone number.";
  let age: number | null = null;
  if (b.age !== undefined && b.age !== null && String(b.age).trim() !== "") {
    const n = Number(b.age);
    if (!Number.isInteger(n) || n < 14 || n > 99) errors.age = "Enter an age between 14 and 99.";
    else age = n;
  }
  const city = str(b.city, 60);
  if (!(WILAYAS as readonly string[]).includes(city)) errors.city = "Select your city / wilaya.";
  const interests = Array.isArray(b.interests)
    ? Array.from(new Set(b.interests.filter((x): x is string => typeof x === "string" && INTEREST_VALUES.includes(x))))
    : [];
  if (!interests.length) errors.interests = "Select at least one option.";
  const heardFrom = str(b.heardFrom, 60);
  if (!(HEARD_FROM as readonly string[]).includes(heardFrom)) errors.heardFrom = "Tell us how you heard about us.";
  if (b.consent !== true) errors.consent = "Please agree to be contacted so we can follow up.";
  if (Object.keys(errors).length) return { ok: false, errors };

  const parts = name.split(" ");
  return {
    ok: true,
    value: {
      firstName: parts[0], lastName: parts.slice(1).join(" "), email, phone, age, city,
      lcPref: str(b.lc, 60) || null, interests, heardFrom,
      campaign: str(b.campaign, 60) || "general",
      source: ["direct", "qr", "promoter", "event"].includes(str(b.source, 20)) ? str(b.source, 20) : "direct",
      clientId: /^[0-9a-f-]{20,40}$/i.test(str(b.clientId, 40)) ? str(b.clientId, 40) : null,
    },
  };
}

const refCode = (n: number) => "ALG-" + String(n).padStart(5, "0");

export interface SubmitResult { ok: true; ref: string; duplicate: boolean; firstName: string; lcName: string | null }

/** Creates the lead, applies duplicate rule + routing, writes audit trail. */
export function submitLead(v: Extract<Validation, { ok: true }>["value"]): Promise<SubmitResult> {
  return mutate((db) => {
    // idempotency for offline-queue retries
    if (v.clientId) {
      const same = db.leads.find((l) => l.clientId === v.clientId);
      if (same) return { ok: true as const, ref: same.ref, duplicate: false, firstName: same.firstName, lcName: db.lcs.find((l) => l.id === same.lcId)?.name ?? null };
    }
    const key = phoneKey(v.phone);
    // Duplicate rule: same phone OR same email => never overwrite; log a re-submission on the original.
    const dup = db.leads.find((l) => l.phoneKey === key || l.email === v.email);
    const campaign = db.campaigns.find((c) => c.slug === v.campaign && c.active) ?? db.campaigns.find((c) => c.slug === "general") ?? db.campaigns[0];
    if (dup) {
      db.interactions.push({
        id: uid(), leadId: dup.id, userId: null, userName: "System", type: "SYSTEM", createdAt: now(),
        notes: `Submitted the form again (campaign: ${campaign.name}, interests: ${v.interests.join(", ")}). Existing record kept.`,
      });
      dup.updatedAt = now();
      return { ok: true as const, ref: dup.ref, duplicate: true, firstName: dup.firstName, lcName: db.lcs.find((l) => l.id === dup.lcId)?.name ?? null };
    }
    const route = routeLead(db, { campaignId: campaign.id, city: v.city, lcPref: v.lcPref, interests: v.interests });
    const t = now();
    const lead: Lead = {
      id: uid(), ref: refCode(db.leads.length + 1), clientId: v.clientId,
      firstName: v.firstName, lastName: v.lastName, email: v.email, phone: v.phone, phoneKey: key,
      age: v.age, city: v.city, lcPref: v.lcPref, interests: v.interests, heardFrom: v.heardFrom,
      campaignId: campaign.id, source: v.source, lcId: route.lcId, routedBy: route.rule,
      status: route.lcId ? "ASSIGNED" : "NEW", createdAt: t, updatedAt: t, firstContactAt: null, consentAt: t,
    };
    // keep refs unique even after deletions
    while (db.leads.some((l) => l.ref === lead.ref)) lead.ref = refCode(parseInt(lead.ref.slice(4)) + 1);
    db.leads.push(lead);
    db.statusHistory.push({ id: uid(), leadId: lead.id, from: null, to: "NEW", by: "System", at: t });
    if (route.lcId) db.statusHistory.push({ id: uid(), leadId: lead.id, from: "NEW", to: "ASSIGNED", by: "Routing engine", at: t });
    db.assignments.push({ id: uid(), leadId: lead.id, lcId: route.lcId, rule: route.rule, by: "Routing engine", at: t });
    audit(db, "Routing engine", "lead.assigned", lead.ref, route.rule + (route.lcId ? " → " + db.lcs.find((l) => l.id === route.lcId)?.name : ""));
    return { ok: true as const, ref: lead.ref, duplicate: false, firstName: lead.firstName, lcName: db.lcs.find((l) => l.id === route.lcId)?.name ?? null };
  });
}

// ---------- scoped access ----------
export function visibleLeads(db: DB, user: User): Lead[] {
  return user.role === "LC_ADMIN" ? db.leads.filter((l) => l.lcId === user.lcId) : db.leads;
}
export const canSeeLead = (user: User, lead: Lead) => user.role === "SUPER_ADMIN" || lead.lcId === user.lcId;

// ---------- status transitions ----------
export function changeStatus(db: DB, lead: Lead, to: Status, by: string) {
  if (lead.status === to) return;
  const t = now();
  db.statusHistory.push({ id: uid(), leadId: lead.id, from: lead.status, to, by, at: t });
  const reachedContact = !["NEW", "ASSIGNED", "INVALID_DATA"].includes(to);
  if (reachedContact && !lead.firstContactAt) lead.firstContactAt = t;
  lead.status = to;
  lead.updatedAt = t;
}
export const logContact = (lead: Lead, type: string) => {
  if (CONTACT_TYPES.includes(type) && !lead.firstContactAt) lead.firstContactAt = now();
};

// ---------- analytics ----------
export interface Stats {
  total: number; valid: number; unassigned: number;
  contacted: number; responded: number; qualified: number; applied: number; converted: number; lost: number;
  rates: { contact: number; response: number; qualification: number; application: number; conversion: number; lost: number };
  medianFirstContactHours: number | null;
  byStatus: Record<string, number>;
  byCampaign: { id: string; name: string; total: number; converted: number }[];
  byLc: { id: string; name: string; total: number; contacted: number; converted: number }[];
  byInterest: { key: string; total: number }[];
  perDay: { day: string; n: number }[];
}
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);

export function computeStats(db: DB, leads: Lead[]): Stats {
  const stageOf = new Map<string, number>();
  for (const h of db.statusHistory) {
    const i = (FUNNEL as readonly string[]).indexOf(h.to);
    if (i >= 0) stageOf.set(h.leadId, Math.max(stageOf.get(h.leadId) ?? 0, i));
  }
  const valid = leads.filter((l) => l.status !== "INVALID_DATA");
  const st = (l: Lead) => stageOf.get(l.id) ?? 0;
  const idx = (s: string) => (FUNNEL as readonly string[]).indexOf(s);
  const contacted = valid.filter((l) => l.firstContactAt || st(l) >= idx("CONTACTED")).length;
  const responded = valid.filter((l) => st(l) >= idx("RESPONDED")).length;
  const qualified = valid.filter((l) => st(l) >= idx("QUALIFIED")).length;
  const applied = valid.filter((l) => st(l) >= idx("APPLICATION_STARTED")).length;
  const converted = valid.filter((l) => l.status === "CONVERTED" || st(l) >= idx("CONVERTED")).length;
  const lost = valid.filter((l) => l.status === "LOST" || l.status === "UNRESPONSIVE").length;
  const assignedValid = valid.filter((l) => l.lcId).length;

  const hours = valid.filter((l) => l.firstContactAt).map((l) => (+new Date(l.firstContactAt!) - +new Date(l.createdAt)) / 36e5).sort((a, b) => a - b);
  const median = hours.length ? hours[Math.floor(hours.length / 2)] : null;

  const byStatus: Record<string, number> = {};
  leads.forEach((l) => (byStatus[l.status] = (byStatus[l.status] || 0) + 1));

  const byCampaign = db.campaigns.map((c) => {
    const ls = valid.filter((l) => l.campaignId === c.id);
    return { id: c.id, name: c.name, total: ls.length, converted: ls.filter((l) => l.status === "CONVERTED").length };
  }).filter((x) => x.total > 0).sort((a, b) => b.total - a.total);

  const byLc = db.lcs.map((c) => {
    const ls = valid.filter((l) => l.lcId === c.id);
    return {
      id: c.id, name: c.name.replace("AIESEC in ", ""), total: ls.length,
      contacted: ls.filter((l) => l.firstContactAt).length, converted: ls.filter((l) => l.status === "CONVERTED").length,
    };
  }).filter((x) => x.total > 0).sort((a, b) => b.total - a.total);

  const ik: Record<string, number> = {};
  valid.forEach((l) => l.interests.forEach((i) => (ik[i] = (ik[i] || 0) + 1)));
  const byInterest = Object.entries(ik).map(([key, total]) => ({ key, total })).sort((a, b) => b.total - a.total);

  const perDay: { day: string; n: number }[] = [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    perDay.push({ day: key, n: valid.filter((l) => l.createdAt.slice(0, 10) === key).length });
  }
  return {
    total: leads.length, valid: valid.length, unassigned: leads.filter((l) => !l.lcId).length,
    contacted, responded, qualified, applied, converted, lost,
    rates: {
      contact: pct(contacted, assignedValid), response: pct(responded, contacted), qualification: pct(qualified, valid.length),
      application: pct(applied, valid.length), conversion: pct(converted, valid.length), lost: pct(lost, valid.length),
    },
    medianFirstContactHours: median, byStatus, byCampaign, byLc, byInterest, perDay,
  };
}

/** A lead is valid once and campaign attribution is retained from the original record. */
export function uniqueValidLeads(leads: Lead[]): Lead[] {
  const seen = new Set<string>();
  return leads.filter((lead) => {
    if (lead.status === "INVALID_DATA") return false;
    const key = lead.phoneKey || lead.email.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const statusLabel = (s: string) => STATUS_LABEL[s as Status] ?? s;

// ---------- simple in-memory rate limiter ----------
const buckets = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max: number, windowMs: number) {
  const t = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < t) { buckets.set(key, { n: 1, reset: t + windowMs }); return true; }
  b.n++;
  return b.n <= max;
}
export function resetLimit(key: string) { buckets.delete(key); }

export { read };
