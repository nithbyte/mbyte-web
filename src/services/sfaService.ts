import { apiClient } from "../lib/api-client";

/** Query parameters shared by the field-intelligence reports. Dates are YYYY-MM-DD. */
export interface SfaRange {
  from?: string;
  to?: string;
  mrId?: string;
  territoryId?: string;
  customerType?: "DOCTOR" | "PHARMACY" | "DISTRIBUTOR";
  doctorId?: string;
}

export interface HierarchyLevel {
  level: number;
  label: string;
  shortLabel: string;
}

export interface HierarchyConfig {
  levels: HierarchyLevel[];
  strictChain: boolean;
  approvalAuthority: "DIRECT_MANAGER" | "ANY_SUPERIOR";
  expenseApprovalLevels: number;
}

export interface HierarchyNode {
  mrId: string;
  userId: string;
  name: string;
  email: string;
  employeeCode: string;
  designation: string;
  level: number;
  levelLabel: string;
  managerId: string | null;
  territoryName: string | null;
  headquarters: string;
  status: string;
  children: HierarchyNode[];
}

export interface HierarchyTree {
  config: HierarchyConfig;
  roots: HierarchyNode[];
  unassigned: HierarchyNode[];
  counts: { level: number; label: string; count: number }[];
  total: number;
}

export interface HierarchyMe {
  scope: "ALL" | "TEAM" | "SELF" | "LEGACY";
  mrId?: string;
  teamSize: number;
  levels?: HierarchyLevel[];
  chain: { mrId: string; name: string; designation: string; level: number }[];
}

export interface AllowanceSettings {
  ratePerKm: number;
  roadFactor: number;
  includeReturnToBase: boolean;
  daHq: number;
  daExHq: number;
  daOutstation: number;
  exHqRadiusKm: number;
  outstationRadiusKm: number;
  minCallsForDa: number;
  maxKmPerDay: number;
}

export interface AllowanceLeg {
  from: string;
  to: string;
  km: number;
  fromPoint: { lat: number; lng: number };
  toPoint: { lat: number; lng: number };
}

export interface AllowanceDay {
  date: string;
  mrId: string;
  mrName: string;
  calls: number;
  startSource: "BASE" | "PUNCH_IN" | "FIRST_CALL" | "NONE";
  legs: AllowanceLeg[];
  straightKm: number;
  km: number;
  capped: boolean;
  gpsTrackKm: number | null;
  farthestKm: number;
  dayType: "HQ" | "EX_HQ" | "OUTSTATION" | "NONE";
  ta: number;
  da: number;
  total: number;
  claimedInClaimId: string | null;
}

export interface Reminder {
  id: string;
  mrId: string;
  mrName: string | null;
  title: string;
  notes: string | null;
  remindAt: string;
  customerType: string | null;
  doctorId: string | null;
  doctor?: { id: string; name: string; specialty: string } | null;
  isDone: boolean;
  doneAt: string | null;
  notifiedAt: string | null;
  overdue: boolean;
}

export interface AiSummary {
  source: "ai" | "rules";
  model: string | null;
  generatedAt: string;
  summary: string;
  highlights: { label: string; value: string; tone: "good" | "warn" | "bad" | "neutral" }[];
  note?: string;
}

const clean = (p?: object) => {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(p || {})) if (v !== undefined && v !== null && v !== "" && v !== "ALL") out[k] = String(v);
  return out;
};

export const sfaService = {
  // Reports ------------------------------------------------------------------
  doctorHeatmap: (p?: SfaRange) => apiClient.get<any>("/sfa/doctor-heatmap", { params: clean(p) }),
  missedCalls: (p?: SfaRange) => apiClient.get<any>("/sfa/missed-calls", { params: clean(p) }),
  coreDoctors: (p?: SfaRange) => apiClient.get<any>("/sfa/core-doctors", { params: clean(p) }),
  tourDeviation: (p?: { month?: string; mrId?: string }) => apiClient.get<any>("/sfa/tour-deviation", { params: clean(p) }),
  productPromotion: (p?: SfaRange) => apiClient.get<any>("/sfa/product-promotion", { params: clean(p) }),
  doctorProducts: (p?: SfaRange) => apiClient.get<any>("/sfa/doctor-products", { params: clean(p) }),
  callAnalysis: (p?: SfaRange) => apiClient.get<any>("/sfa/call-analysis", { params: clean(p) }),
  jointWorking: (p?: SfaRange) => apiClient.get<any>("/sfa/joint-working", { params: clean(p) }),
  samplesByDoctor: (p?: SfaRange) => apiClient.get<any>("/sfa/samples-by-doctor", { params: clean(p) }),
  dcrIntegrity: (p?: SfaRange) => apiClient.get<any>("/sfa/dcr-integrity", { params: clean(p) }),
  readyReckoner: () => apiClient.get<any>("/sfa/ready-reckoner"),
  nextDayPlan: (p?: { date?: string; mrId?: string }) => apiClient.get<any>("/sfa/next-day-plan", { params: clean(p) }),
  mrActivity: (p?: SfaRange) => apiClient.get<any>("/sfa/mr-activity", { params: clean(p) }),
  aiSummary: (p: SfaRange & { focus?: string }) => apiClient.post<AiSummary>("/sfa/ai-summary", clean(p)),

  // Reminders ----------------------------------------------------------------
  async reminders(p?: { status?: "open" | "done" | "all"; mrId?: string; from?: string; to?: string }): Promise<Reminder[]> {
    const res = await apiClient.get<any>("/reminders", { params: clean(p) });
    return Array.isArray(res) ? res : [];
  },
  createReminder: (data: { title: string; notes?: string; remindAt: string; doctorId?: string; customerType?: string; mrId?: string }) =>
    apiClient.post<Reminder>("/reminders", data),
  updateReminder: (id: string, data: Partial<{ title: string; notes: string; remindAt: string; isDone: boolean }>) =>
    apiClient.patch<Reminder>(`/reminders/${id}`, data),
  deleteReminder: (id: string) => apiClient.delete<any>(`/reminders/${id}`),

  // Reporting hierarchy -----------------------------------------------------
  hierarchyConfig: () => apiClient.get<HierarchyConfig>("/hierarchy/config"),
  updateHierarchyConfig: (data: Partial<HierarchyConfig>) => apiClient.put<HierarchyConfig>("/hierarchy/config", data),
  hierarchyTree: () => apiClient.get<HierarchyTree>("/hierarchy/tree"),
  hierarchyMe: () => apiClient.get<HierarchyMe>("/hierarchy/me"),
  assignReporting: (mrId: string, data: { level: number; managerId?: string | null }) =>
    apiClient.put<any>(`/hierarchy/members/${mrId}`, data),

  // Travel & daily allowance ------------------------------------------------
  allowanceSettings: () => apiClient.get<AllowanceSettings>("/allowances/settings"),
  updateAllowanceSettings: (data: Partial<AllowanceSettings>) => apiClient.put<AllowanceSettings>("/allowances/settings", data),
  allowanceDays: (p: { mrId?: string; from?: string; to?: string }) =>
    apiClient.get<{ settings: AllowanceSettings; days: AllowanceDay[]; totals: { km: number; ta: number; da: number; total: number; workingDays: number; calls: number } }>(
      "/allowances/daily",
      { params: clean(p) },
    ),
  allowanceStatement: (p: { mrId?: string; month: string }) => apiClient.get<any>("/allowances/statement", { params: clean(p) }),
  generateAllowanceClaim: (data: { mrId?: string; from: string; to: string }) => apiClient.post<any>("/allowances/generate-claim", data),

  // Visits ------------------------------------------------------------------
  rescheduleVisit: (id: string, data: { scheduledDate: string; scheduledStartTime?: string; scheduledEndTime?: string; reason: string }) =>
    apiClient.post<any>(`/visits/${id}/reschedule`, data),
  visitProducts: (id: string) => apiClient.get<any>(`/visits/${id}/products`),

  // Base location for allowance start point
  setBaseLocation: (mrId: string, baseLatitude: number | null, baseLongitude: number | null) =>
    apiClient.put<any>(`/mrs/${mrId}`, { baseLatitude, baseLongitude }),
};
