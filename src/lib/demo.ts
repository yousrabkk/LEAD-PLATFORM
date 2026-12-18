import { uid, audit } from "./db";
import { routeLead } from "./routing";
import { FUNNEL, WILAYAS, INTEREST_VALUES, HEARD_FROM, type Status } from "./constants";
import type { DB, Lead } from "./types";

const FIRST = ["Amine","Yasmine","Sofiane","Lina","Walid","Imane","Riad","Nour","Karim","Meriem","Anis","Sara","Bilal","Ikram","Fares","Rania","Hamza","Amel","Mehdi","Selma"];
const LAST = ["Benali","Bouzid","Hamidi","Cherif","Mansouri","Khelifi","Saadi","Belkacem","Taleb","Merabet","Zerrouki","Haddad","Lounis","Boudiaf","Amrani"];
let seedN = 7;
const rnd = () => { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646; };
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];

export function addDemoLeads(db: DB, n = 70) {
  const campaigns = [
    ...db.campaigns,
  ];
  if (!db.campaigns.some((c) => c.slug === "demo-campus-week")) {
    db.campaigns.push({ id: uid(), name: "Campus Week — Oran (demo)", slug: "demo-campus-week", location: "University of Oran", startDate: null, endDate: null, lcId: db.lcs.find((l) => l.city === "Oran")?.id ?? null, active: true, createdAt: new Date().toISOString() });
    db.campaigns.push({ id: uid(), name: "Algiers Open Day (demo)", slug: "demo-algiers-open-day", location: "Algiers", startDate: null, endDate: null, lcId: null, active: true, createdAt: new Date().toISOString() });
  }
  if (!db.campaigns.some((c) => c.slug === "demo-babez-ep-drive")) {
    db.campaigns.push({ id: uid(), name: "Babez EP Drive (demo)", slug: "demo-babez-ep-drive", location: "Babez / Algiers", startDate: null, endDate: null, lcId: db.lcs.find((l) => l.name === "AIESEC in Babez")?.id ?? null, active: true, createdAt: new Date().toISOString() });
  }
  const cs = db.campaigns;
  void campaigns;
  const cityPool: string[] = [...db.lcs.flatMap((l) => l.cities), ...db.lcs.flatMap((l) => l.cities), ...db.lcs.flatMap((l) => l.cities), ...WILAYAS.slice(0, 10)];
  const target: Status[] = ["ASSIGNED","ASSIGNED","CONTACTED","CONTACTED","RESPONDED","QUALIFIED","APPLICATION_STARTED","APPROVED","CONVERTED","NOT_INTERESTED","UNRESPONSIVE","LOST","INVALID_DATA"];
  const startRef = db.leads.length;
  for (let i = 0; i < n; i++) {
    const first = pick(FIRST), last = pick(LAST), city = pick(cityPool);
    const created = new Date(Date.now() - Math.floor(rnd() * 30 * 864e5) - 36e5);
    const interests = [pick(INTEREST_VALUES)];
    const babezCampaign = db.campaigns.find((c) => c.slug === "demo-babez-ep-drive");
    const camp = i < Math.ceil(n * 0.35) && babezCampaign ? babezCampaign : pick(cs);
    const route = routeLead(db, { campaignId: camp.id, city, lcPref: null, interests });
    const phone = "+213" + pick(["5", "6", "7"]) + String(10000000 + Math.floor(rnd() * 89999999));
    const lead: Lead = {
      id: uid(), ref: "ALG-D" + String(startRef + i + 1).padStart(4, "0"), clientId: null, firstName: first, lastName: last,
      email: `${first}.${last}${Math.floor(rnd() * 900)}@example.com`.toLowerCase(), phone, phoneKey: phone.slice(4),
      age: 17 + Math.floor(rnd() * 12), city, lcPref: null, interests, heardFrom: pick(HEARD_FROM),
      campaignId: camp.id, source: pick(["qr", "promoter", "event", "direct"]), lcId: route.lcId, routedBy: route.rule,
      status: route.lcId ? "ASSIGNED" : "NEW", createdAt: created.toISOString(), updatedAt: created.toISOString(),
      firstContactAt: null, consentAt: created.toISOString(), demo: true,
    };
    db.leads.push(lead);
    db.statusHistory.push({ id: uid(), leadId: lead.id, from: null, to: "NEW", by: "System", at: lead.createdAt });
    let cur: Status = "NEW";
    const step = (to: Status, hoursLater: number) => {
      const at = new Date(+new Date(lead.createdAt) + hoursLater * 36e5);
      if (+at > Date.now()) return false;
      db.statusHistory.push({ id: uid(), leadId: lead.id, from: cur, to, by: "Demo", at: at.toISOString() });
      cur = to; lead.status = to; lead.updatedAt = at.toISOString();
      if (!["NEW","ASSIGNED","INVALID_DATA"].includes(to) && !lead.firstContactAt) lead.firstContactAt = at.toISOString();
      return true;
    };
    if (route.lcId) {
      step("ASSIGNED", 0.01);
      const goal = pick(target);
      if (goal === "INVALID_DATA") { step("INVALID_DATA", 5 + rnd() * 20); }
      else {
        const path: Status[] = [];
        const gi = (FUNNEL as readonly string[]).indexOf(goal);
        if (gi >= 0) for (let k = 2; k <= gi; k++) path.push(FUNNEL[k]);
        else { path.push("CONTACTED"); path.push(goal); }
        let h = 2 + rnd() * 30;
        for (const s of path) { if (!step(s, h)) break; h += 12 + rnd() * 70; }
      }
    }
    db.assignments.push({ id: uid(), leadId: lead.id, lcId: lead.lcId, rule: route.rule, by: "Routing engine", at: lead.createdAt });
  }
  audit(db, "System", "demo.loaded", "leads", `${n} demo leads`);
}

export function removeDemo(db: DB) {
  const ids = new Set(db.leads.filter((l) => l.demo).map((l) => l.id));
  db.leads = db.leads.filter((l) => !ids.has(l.id));
  db.interactions = db.interactions.filter((x) => !ids.has(x.leadId));
  db.statusHistory = db.statusHistory.filter((x) => !ids.has(x.leadId));
  db.assignments = db.assignments.filter((x) => !ids.has(x.leadId));
  const demoCamps = db.campaigns.filter((c) => c.slug.startsWith("demo-")).map((c) => c.id);
  db.campaigns = db.campaigns.filter((c) => !c.slug.startsWith("demo-") || db.leads.some((l) => l.campaignId === c.id));
  void demoCamps;
  audit(db, "System", "demo.removed", "leads", `${ids.size} demo leads`);
}
