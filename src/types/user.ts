import { Visit } from "./visit";
import { Order, Collection } from "./order";
import type { AppFeatures } from "./organization";

export type CanonicalRole = "SUPER_ADMIN" | "ADMIN" | "TERRITORY_MANAGER" | "MR";
export type UserRole = "SUPER_ADMIN" | "COMPANY_ADMIN" | "ADMIN" | "MANAGER" | "TERRITORY_MANAGER" | "MR";

export function normalizeRole(role?: string | null): CanonicalRole {
  if (!role) return "ADMIN";
  const upper = role.toUpperCase();
  if (upper === "SUPER_ADMIN") return "SUPER_ADMIN";
  if (upper === "ADMIN" || upper === "COMPANY_ADMIN") return "ADMIN";
  if (upper === "TERRITORY_MANAGER" || upper === "MANAGER" || upper === "AREA_MANAGER") return "TERRITORY_MANAGER";
  if (upper === "MR" || upper === "FIELD_REP") return "MR";
  return "ADMIN";
}

export function getRoleLabel(role?: string | null): string {
  const norm = normalizeRole(role);
  switch (norm) {
    case "SUPER_ADMIN":
      return "Super Administrator";
    case "ADMIN":
      return "Company Administrator";
    case "TERRITORY_MANAGER":
      return "Territory Manager";
    case "MR":
      return "Medical Representative";
  }
}

export interface Territory {
  id: string;
  organizationId?: string;
  name: string;
  code: string;
  region: string;
  zone?: string;
  headquarters?: string;
  area?: string;
  description?: string;
  isActive?: boolean;
  state: string;
  activeMRsCount?: number;
}

export interface CreateTerritoryInput {
  name: string;
  code: string;
  region?: string;
  zone?: string;
  headquarters?: string;
  area?: string;
  description?: string;
  organizationId?: string;
}

export interface UpdateTerritoryInput {
  name?: string;
  code?: string;
  region?: string;
  zone?: string;
  headquarters?: string;
  area?: string;
  description?: string;
  isActive?: boolean;
}

export interface User {
  id: string;
  organizationId: string | null;
  organization?: { id: string; name: string; slug?: string; code?: string } | null;
  organizationName?: string;
  companyName?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone: string;
  role: UserRole | string;
  employeeId?: string;
  employeeCode?: string;
  territoryId?: string;
  territoryName?: string;
  managerId?: string;
  managerName?: string;
  avatarUrl?: string;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "ON_LEAVE";
  designation?: string;
  features?: AppFeatures;
  createdAt?: string;
}

export interface MRPerformanceSummary {
  mrId: string;
  name: string;
  territoryName: string;
  status: "ACTIVE" | "IN_FIELD" | "IDLE" | "COMPLETED";
  accountStatus?: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  currentActivity?: string;
  callsPlannedToday: number;
  callsCompletedToday: number;
  complianceRate: number; // percentage
  ordersBookedValue: number;
  collectionsValue: number;
  lastActiveTime?: string;
  isAtWork?: boolean;
  punchInTime?: string;
  punchOutTime?: string;
  attendanceStatus?: string;
}


export interface TerritoryAssignment {
  id: string;
  territoryId: string;
  territoryName: string;
  territoryCode: string;
  zone?: string | null;
  region?: string | null;
  isPrimary: boolean;
  status: "ACTIVE" | "REVOKED";
  assignedAt: string;
  revokedAt?: string | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  assignedByUser?: { id: string; firstName: string; lastName: string } | null;
  revokedByUser?: { id: string; firstName: string; lastName: string } | null;
}

export interface ChangeRoleParams {
  mrId?: string;
  userId?: string;
  role: "MANAGER" | "MR";
  designation?: string;
}

export interface MRListItem {
  id: string;
  userId?: string;
  role?: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  territoryId: string;
  territoryName: string;
  managerId: string;
  managerName: string;
  headquarters: string;
  designation: string;
  joiningDate: string;
  status: "ACTIVE" | "IN_FIELD" | "IDLE" | "COMPLETED";
  accountStatus?: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  currentActivity?: string;
  todayVisits: {
    planned: number;
    completed: number;
    inProgress: number;
    missed: number;
    complianceRate: number;
  };
  monthlyTarget: number;
  monthlyAchieved: number;
  /** Monthly visit target from the current month's Target record (0 when none is set). */
  visitTarget?: number;
  achievementRate: number;
  performanceStatus: "AHEAD" | "ON_TRACK" | "BELOW_TARGET";
  ordersCount: number;
  ordersValue: number;
  collectionsValue: number;
  assignedTerritories?: TerritoryAssignment[];
  isAtWork?: boolean;
  punchInTime?: string;
  punchOutTime?: string;
  attendanceStatus?: string;
}

export interface MRProductActivity {
  auditsCount: number;
  productsPromotedCount: number;
  samplesDistributedTotal: number;
  recentAudits: Array<{
    id: string;
    pharmacyName: string;
    productName: string;
    status: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK" | "UNKNOWN";
    quantity?: number;
    checkedAt: string;
  }>;
  promotedProducts: Array<{
    productId: string;
    productName: string;
    detailingCount: number;
    samplesDistributed: number;
  }>;
}

export interface MRDetailsData {
  mr: MRListItem;
  visits: Visit[];
  orders: Order[];
  collections: Collection[];
  target: {
    year: number;
    month: number;
    targetAmount: number;
    achievedAmount: number;
    achievementRate: number;
    shortfall: number;
    visitTarget: number;
    visitAchieved: number;
    visitAchievementRate: number;
    dailyCallGoal: number;
    /** Fixed monthly target set by the admin on the MR (a target row for the month overrides it). */
    fixedMonthlyTarget: number;
    monthlyTargetSource: "MONTH_TARGET" | "MR_FIXED";
    /** Status of today's tour plan, or null when there is none. */
    tourPlanStatus: string | null;
  };
  productActivity: MRProductActivity;
}

export interface MRListFilterParams {
  search?: string;
  territoryId?: string;
  managerId?: string;
  organizationId?: string;
  status?: string;
  performance?: "ALL" | "ON_TRACK" | "BELOW_TARGET" | "AHEAD";
}
