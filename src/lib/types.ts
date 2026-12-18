import type { Role, Status, InteractionType } from "./constants";

export interface User {
  id: string; name: string; email: string; passwordHash: string;
  role: Role; lcId: string | null; active: boolean; createdAt: string;
}
export interface LC {
  id: string; name: string; city: string; cities: string[]; email: string; active: boolean;
}
export interface Campaign {
  id: string; name: string; slug: string; location: string;
  startDate: string | null; endDate: string | null;
  lcId: string | null; // campaign belongs to one LC => routing priority 1
  active: boolean; createdAt: string;
}
export interface Lead {
  id: string; ref: string; clientId: string | null;
  firstName: string; lastName: string; email: string; phone: string; phoneKey: string;
  age: number | null; city: string; lcPref: string | null;
  interests: string[]; heardFrom: string;
  campaignId: string; source: string;
  lcId: string | null; routedBy: string; status: Status;
  createdAt: string; updatedAt: string; firstContactAt: string | null; consentAt: string;
  assignedEpmId?: string | null; followUpAt?: string | null;
  demo?: boolean;
}
export interface Interaction {
  id: string; leadId: string; userId: string | null; userName: string;
  type: InteractionType; notes: string; createdAt: string;
}
export interface StatusChange { id: string; leadId: string; from: Status | null; to: Status; by: string; at: string }
export interface Assignment { id: string; leadId: string; lcId: string | null; rule: string; by: string; at: string }
export interface Audit { id: string; actor: string; action: string; entity: string; detail: string; at: string }
export type ActivationStatus = "PLANNED" | "IN_PROGRESS" | "READY" | "COMPLETED" | "CANCELLED";
export interface OfflineEvent {
  id: string; title: string; date: string; location: string; university: string;
  campaignId: string | null; lcId: string | null; status: ActivationStatus;
  organizers: string[]; participants: string[]; documentLinks: string[]; expectedAttendance: number; confirmedAttendance: number; actualAttendance: number;
  universityClub: string; representativeName: string; representativeContact: string;
  communicationOwnerId: string | null; checklist: string[]; tasks: string[]; coordinationUpdates: string[];
  notes: string; createdAt: string; updatedAt: string;
}
export interface Settings {
  interestRoutes: Record<string, string>; // interest value -> lcId
  stories: { main: string; volunteering: string; teaching: string; talent: string };
}
export interface DB {
  meta: { secret: string; version: number };
  users: User[]; lcs: LC[]; campaigns: Campaign[]; leads: Lead[]; events: OfflineEvent[];
  interactions: Interaction[]; statusHistory: StatusChange[]; assignments: Assignment[]; audit: Audit[];
  settings: Settings;
}
