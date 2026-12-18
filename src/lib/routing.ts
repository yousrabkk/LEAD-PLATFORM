import type { DB } from "./types";

export interface RouteResult { lcId: string | null; rule: string }

/**
 * Routing priority (PRD §11):
 *  1. campaign belongs to one LC
 *  2. LC picked by the person on the form (if active)  [added: respects explicit intent]
 *  3. city/wilaya mapped to an active LC
 *  4. interest routing configured by Marketing
 *  5. fallback: national queue (manual assignment)
 */
export function routeLead(
  db: DB,
  input: { campaignId: string; city: string; lcPref: string | null; interests: string[] }
): RouteResult {
  const active = (id?: string | null) => db.lcs.find((l) => l.id === id && l.active) ?? null;

  const campaign = db.campaigns.find((c) => c.id === input.campaignId);
  if (campaign?.lcId && active(campaign.lcId)) return { lcId: campaign.lcId, rule: "Campaign LC" };

  if (input.lcPref && active(input.lcPref)) return { lcId: input.lcPref, rule: "LC chosen by the person" };

  const byCity = db.lcs.find((l) => l.active && (l.cities.includes(input.city) || l.city === input.city));
  if (byCity) return { lcId: byCity.id, rule: "City mapped to LC" };

  for (const i of input.interests) {
    const lc = active(db.settings.interestRoutes[i]);
    if (lc) return { lcId: lc.id, rule: "Interest routing" };
  }
  return { lcId: null, rule: "National queue (no rule matched)" };
}
