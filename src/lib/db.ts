import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { DB, LC, Campaign, OfflineEvent, ActivationStatus } from "./types";

/**
 * MVP persistence layer: a single JSON file written atomically.
 * Everything in the app goes through read()/write() so it can be swapped for
 * PostgreSQL + Prisma (see prisma/schema.prisma) without touching pages.
 */
const DIR = process.env.DATA_DIR || path.join(process.cwd(), ".data");
const FILE = path.join(DIR, "db.json");

export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();

function seed(): DB {
  const mk = (name: string, city: string, cities: string[] = [city]): LC => ({
    id: uid(), name, city, cities, email: "", active: true,
  });
  const lcs = [
    mk("AIESEC in Babez", "Algiers"),
    mk("AIESEC in Ben Aknoun", "Algiers"),
    mk("AIESEC in Béjaïa", "Béjaïa"),
    mk("AIESEC in Constantine", "Constantine"),
    mk("AIESEC in Oran", "Oran"),
    mk("AIESEC in Sétif", "Sétif"),
    mk("AIESEC in Tlemcen", "Tlemcen"),
    mk("AIESEC Extension Sidi Bel Abbes", "Sidi Bel Abbes"),
    mk("AIESEC in Blida", "Blida"),
  ];
  const general: Campaign = {
    id: uid(), name: "General (direct link)", slug: "general", location: "Online / Offline",
    startDate: null, endDate: null, lcId: null, active: true, createdAt: now(),
  };
  return {
    meta: { secret: crypto.randomBytes(32).toString("hex"), version: 1 },
    users: [], lcs, campaigns: [general], leads: [], interactions: [], statusHistory: [],
    assignments: [], audit: [], events: [],
    settings: { interestRoutes: {}, stories: { main: "", volunteering: "", teaching: "", talent: "" } },
  };
}

function migrateLcs(db: any) {
  if ((db.meta?.version ?? 1) >= 2) return;
  const oldLcs = Array.isArray(db.lcs) ? db.lcs as LC[] : [];
  const target = [
    ["AIESEC in Babez", "Algiers"],
    ["AIESEC in Ben Aknoun", "Algiers"],
    ["AIESEC in B\u00e9ja\u00efa", "B\u00e9ja\u00efa"],
    ["AIESEC in Constantine", "Constantine"],
    ["AIESEC in Oran", "Oran"],
    ["AIESEC in Tlemcen", "Tlemcen"],
    ["AIESEC Extension Sidi Bel Abb\u00e8s", "Sidi Bel Abb\u00e8s"],
  ] as const;
  const used = new Set<string>();
  const oldToNew = new Map<string, string>();
  const next = target.map(([name, city]) => {
    const old = oldLcs.find((lc) => !used.has(lc.id) && (lc.city === city || (city === "Algiers" && lc.city === "Algiers")));
    const id = old?.id ?? uid();
    if (old) { used.add(old.id); oldToNew.set(old.id, id); }
    return { id, name, city, cities: [city], email: old?.email ?? "", active: old?.active ?? true };
  });
  for (const lead of db.leads ?? []) lead.lcId = lead.lcId ? (oldToNew.get(lead.lcId) ?? null) : null;
  for (const user of db.users ?? []) if (user.lcId) user.lcId = oldToNew.get(user.lcId) ?? null;
  for (const campaign of db.campaigns ?? []) if (campaign.lcId) campaign.lcId = oldToNew.get(campaign.lcId) ?? null;
  for (const assignment of db.assignments ?? []) if (assignment.lcId) assignment.lcId = oldToNew.get(assignment.lcId) ?? null;
  db.lcs = next;
  db.meta.version = 2;
  write(db);
}

function migrateLcNames(db: any) {
  if ((db.meta?.version ?? 1) >= 3) return;
  const babez = (db.lcs ?? []).find((lc: LC) => lc.name === "AIESEC in Bab Ezzouar");
  if (babez) babez.name = "AIESEC in Babez";
  if (!(db.lcs ?? []).some((lc: LC) => lc.name === "AIESEC in Blida")) {
    db.lcs.push({ id: uid(), name: "AIESEC in Blida", city: "Blida", cities: ["Blida"], email: "", active: true });
  }
  db.meta.version = 3;
  write(db);
}

function migrateDemoBabez(db: any) {
  if ((db.meta?.version ?? 1) >= 4) return;
  const babez = (db.lcs ?? []).find((lc: LC) => lc.name === "AIESEC in Babez");
  if (!babez) return;
  let campaign = (db.campaigns ?? []).find((c: Campaign) => c.slug === "demo-babez-ep-drive");
  if (!campaign) {
    campaign = { id: uid(), name: "Babez EP Drive (demo)", slug: "demo-babez-ep-drive", location: "Babez / Algiers", startDate: null, endDate: null, lcId: babez.id, active: true, createdAt: now() };
    db.campaigns.push(campaign);
  }
  const demoLeads = (db.leads ?? []).filter((lead: any) => lead.demo);
  for (const lead of demoLeads.slice(0, Math.max(20, Math.ceil(demoLeads.length * 0.35)))) {
    lead.campaignId = campaign.id;
    lead.lcId = babez.id;
    lead.routedBy = "Demo Babez campaign";
  }
  db.meta.version = 4;
  write(db);
}

function migrateBabezCampaigns(db: any) {
  if ((db.meta?.version ?? 1) >= 6) return;
  const babez = (db.lcs ?? []).find((lc: LC) => lc.name === "AIESEC in Babez");
  if (!babez) return;
  const definitions = [
    ["demo-babez-campus", "Babez Campus Activation", "Babez campus"],
    ["demo-babez-social", "Babez Social Sprint", "Babez / Social media"],
    ["demo-babez-university", "Babez University Fair", "Babez university fair"],
  ];
  const campaigns = definitions.map(([slug, name, location]) => {
    const existing = (db.campaigns ?? []).find((c: Campaign) => c.slug === slug);
    if (existing) return existing;
    const campaign = { id: uid(), name: `${name} (demo)`, slug, location, startDate: null, endDate: null, lcId: babez.id, active: true, createdAt: now() };
    db.campaigns.push(campaign);
    return campaign;
  });
  const babezDemo = (db.leads ?? []).filter((lead: any) => lead.demo && lead.lcId === babez.id);
  const drive = (db.campaigns ?? []).find((c: Campaign) => c.slug === "demo-babez-ep-drive") ?? campaigns[0];
  const distribution = [drive, drive, drive, drive, drive, drive, drive, drive, drive, drive, drive, drive, campaigns[0], campaigns[0], campaigns[0], campaigns[0], campaigns[0], campaigns[0], campaigns[0], campaigns[1], campaigns[1], campaigns[1], campaigns[1], campaigns[2], campaigns[2]];
  for (let i = 0; i < babezDemo.length; i++) babezDemo[i].campaignId = (distribution[i] ?? campaigns[i % campaigns.length]).id;
  db.meta.version = 6;
  write(db);
}

function restoreCampaignEvents(db: any) {
  const existingCampaignIds = new Set<string>((db.events ?? []).map((event: OfflineEvent) => event.campaignId).filter(Boolean));
  const today = now().slice(0, 10);
  for (const campaign of (db.campaigns ?? []) as Campaign[]) {
    if (campaign.slug === "general" || existingCampaignIds.has(campaign.id)) continue;
    const date = campaign.startDate ?? campaign.createdAt.slice(0, 10) ?? today;
    const status: ActivationStatus = campaign.endDate && campaign.endDate < today ? "COMPLETED" : campaign.startDate && campaign.startDate > today ? "PLANNED" : "READY";
    db.events.push({
      id: uid(), title: campaign.name, date, location: campaign.location, university: campaign.location,
      campaignId: campaign.id, lcId: campaign.lcId, status, organizers: [], participants: [], documentLinks: [],
      expectedAttendance: 0, confirmedAttendance: 0, actualAttendance: 0, universityClub: "", representativeName: "", representativeContact: "", communicationOwnerId: null,
      checklist: [], tasks: [], coordinationUpdates: [], notes: "Restored from the existing campaign record.", createdAt: campaign.createdAt, updatedAt: now(),
    } satisfies OfflineEvent);
  }
}

export function read(): DB {
  try {
    const db = JSON.parse(fs.readFileSync(FILE, "utf8")) as any;
    if (!Array.isArray(db.events)) db.events = [];
    for (const event of db.events) { event.participants ??= []; event.documentLinks ??= []; event.organizers ??= []; event.checklist ??= []; event.tasks ??= []; event.coordinationUpdates ??= []; }
    // Migrate accounts from the previous role names without invalidating sessions/data.
    for (const user of db.users) {
      if (user.role === "NATIONAL_ADMIN" || user.role === "NATIONAL_MARKETING") user.role = "SUPER_ADMIN";
      else if (user.role === "LC_MARKETING" || user.role === "VIEWER") user.role = "LC_ADMIN";
    }
    migrateLcs(db);
    migrateLcNames(db);
    migrateDemoBabez(db);
    migrateBabezCampaigns(db);
    restoreCampaignEvents(db);
    return db as DB;
  } catch {
    const db = seed();
    migrateLcs(db);
    migrateLcNames(db);
    migrateDemoBabez(db);
    migrateBabezCampaigns(db);
    restoreCampaignEvents(db);
    return db;
  }
}

export function write(db: DB) {
  fs.mkdirSync(DIR, { recursive: true });
  const tmp = FILE + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
}

/** Read-modify-write in one synchronous step (no interleaving inside one Node process). */
export function mutate<T>(fn: (db: DB) => T): T {
  const db = read();
  const out = fn(db);
  write(db);
  return out;
}

export function audit(db: DB, actor: string, action: string, entity: string, detail = "") {
  db.audit.push({ id: uid(), actor, action, entity, detail, at: now() });
  if (db.audit.length > 5000) db.audit.splice(0, db.audit.length - 5000);
}
