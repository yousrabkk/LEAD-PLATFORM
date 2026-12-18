export const WILAYAS = [
  "Adrar","Chlef","Laghouat","Oum El Bouaghi","Batna","Béjaïa","Biskra","Béchar","Blida","Bouira",
  "Tamanrasset","Tébessa","Tlemcen","Tiaret","Tizi Ouzou","Algiers","Djelfa","Jijel","Sétif","Saïda",
  "Skikda","Sidi Bel Abbès","Annaba","Guelma","Constantine","Médéa","Mostaganem","M'Sila","Mascara","Ouargla",
  "Oran","El Bayadh","Illizi","Bordj Bou Arréridj","Boumerdès","El Tarf","Tindouf","Tissemsilt","El Oued","Khenchela",
  "Souk Ahras","Tipaza","Mila","Aïn Defla","Naâma","Aïn Témouchent","Ghardaïa","Relizane","Timimoun","Bordj Badji Mokhtar",
  "Ouled Djellal","Béni Abbès","In Salah","In Guezzam","Touggourt","Djanet","El M'Ghair","El Meniaa",
] as const;

export const INTERESTS = [
  { value: "GV", label: "Global Volunteer", hint: "Volunteer abroad" },
  { value: "GTa", label: "Global Talent", hint: "Professional experience" },
  { value: "GTe", label: "Global Teacher", hint: "Teach and share knowledge" },
  { value: "MEMBER", label: "AIESEC Membership", hint: "Develop leadership locally" },
  { value: "OTHER", label: "Other / Need guidance", hint: "Help me explore" },
] as const;
export const INTEREST_VALUES: string[] = INTERESTS.map((i) => i.value);
export const interestLabel = (v: string) => INTERESTS.find((i) => i.value === v)?.label ?? v;

export const HEARD_FROM = [
  "University / Campus activation",
  "Social media",
  "Friend / Word of mouth",
  "AIESEC event",
  "Other",
] as const;

export const SOURCES = [
  { value: "direct", label: "Direct link" },
  { value: "qr", label: "QR code" },
  { value: "promoter", label: "Promoter assisted" },
  { value: "event", label: "Event / stand" },
] as const;
export const sourceLabel = (v: string) => SOURCES.find((s) => s.value === v)?.label ?? v;

// Lifecycle (PRD §12)
export const FUNNEL = [
  "NEW","ASSIGNED","CONTACTED","RESPONDED","QUALIFIED","APPLICATION_STARTED","APPROVED","CONVERTED",
] as const;
export const OUTCOMES = ["NOT_INTERESTED","UNRESPONSIVE","INVALID_DATA","LOST"] as const;
export const ALL_STATUSES = [...FUNNEL, ...OUTCOMES] as const;
export type Status = (typeof ALL_STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  NEW: "New",
  ASSIGNED: "Assigned",
  CONTACTED: "Contacted",
  RESPONDED: "Responded",
  QUALIFIED: "Qualified",
  APPLICATION_STARTED: "Application started",
  APPROVED: "Approved",
  CONVERTED: "Converted",
  NOT_INTERESTED: "Not interested",
  UNRESPONSIVE: "Unresponsive",
  INVALID_DATA: "Invalid data",
  LOST: "Lost",
};
export const STATUS_TONE: Record<Status, string> = {
  NEW: "gold",
  ASSIGNED: "navy",
  CONTACTED: "teal",
  RESPONDED: "teal",
  QUALIFIED: "teal",
  APPLICATION_STARTED: "blue",
  APPROVED: "green",
  CONVERTED: "green",
  NOT_INTERESTED: "grey",
  UNRESPONSIVE: "grey",
  INVALID_DATA: "red",
  LOST: "red",
};

export type Role = "SUPER_ADMIN" | "LC_ADMIN";
export const ROLES: { value: Role; label: string; hint: string }[] = [
  { value: "SUPER_ADMIN", label: "Super Admin", hint: "Full access to every LC and system setting" },
  { value: "LC_ADMIN", label: "LC Admin", hint: "Leads, statuses and follow-up for one LC" },
];
export const roleLabel = (r: string) => ROLES.find((x) => x.value === r)?.label ?? r;

export const INTERACTION_TYPES = ["CALL", "WHATSAPP", "EMAIL", "MEETING", "NOTE"] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number] | "SYSTEM";
export const CONTACT_TYPES = ["CALL", "WHATSAPP", "EMAIL", "MEETING"];
