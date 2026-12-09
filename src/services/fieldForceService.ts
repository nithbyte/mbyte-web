import { apiClient, isMockFallbackAllowed } from "../lib/api-client";
import {
  mockMRs,
  mockVisits,
  mockOrders,
  mockCollections,
  mockTerritories,
  mockTargets,
  mockUsers,
  mockProductPresence,
  mockProducts,
} from "../mock";
import type {
  TerritoryAssignment,
  MRPerformanceSummary,
  MRListItem,
  MRDetailsData,
  MRListFilterParams,
  ChangeRoleParams,
  User,
  Visit,
  Order,
  Collection,
} from "../types";
import { visitService } from "./visitService";
import { orderService } from "./orderService";
import { collectionService } from "./collectionService";
import { presenceService } from "./presenceService";
import { authService } from "./authService";
import { isOrgMatch } from "../lib/utils";

interface RawVisitItem extends Visit {
  scheduledDate?: string;
  distanceMeters?: number;
  visitProducts?: Array<{
    productId: string;
    promoted?: boolean;
    samplesQty?: number;
    feedback?: string;
  }>;
}

interface RawTargetItem {
  id: string;
  organizationId: string;
  mrId: string;
  territoryId: string;
  year: number;
  month: number;
  targetAmount: number | string;
  achievedAmount: number | string;
  visitTarget?: number;
  visitAchieved?: number;
  dailyCallGoal?: number;
  todayCompletedVisits?: number;
}

interface RawPresenceItem {
  id: string;
  organizationId: string;
  mrId?: string;
  pharmacyId: string;
  pharmacyName: string;
  productId: string;
  productName: string;
  status: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK" | "UNKNOWN";
  quantity?: number;
  checkedAt: string;
}

// Tenant KPIs (visits/orders/collections/targets) need an organization; a platform admin's cross-tenant MR list has none.
async function isPlatformAdmin(): Promise<boolean> {
  return (await authService.getCurrentUser().catch(() => null))?.role === "SUPER_ADMIN";
}

export const fieldForceService = {
  async getFieldForce(territoryId?: string): Promise<MRPerformanceSummary[]> {
    try {
      const raw = await apiClient.get<any>("/mrs", {
        params: { territoryId: territoryId !== "ALL" ? territoryId : undefined, limit: 100 },
      });
      const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.items) ? raw.items : null);
      if (list !== null) {
        const [visits, orders, collections] = (await isPlatformAdmin())
          ? [[], [], []]
          : await Promise.all([
              visitService.getVisits({ limit: 200 }),
              orderService.getOrders({ limit: 200 }),
              collectionService.getCollections({ limit: 100 }),
            ]);

        const summaries: MRPerformanceSummary[] = list.map((mr: any) => {
          const mrName = mr.user
            ? `${mr.user.firstName || ""} ${mr.user.lastName || ""}`.trim()
            : mr.employeeCode || mr.id;

          const mrVisits = visits.filter((v) => v.mrId === mr.id);
          const callsPlanned = mrVisits.length;
          const callsCompleted = mrVisits.filter((v) => v.status === "COMPLETED").length;
          const complianceRate =
            callsPlanned > 0 ? Math.round((callsCompleted / callsPlanned) * 100) : 0;

          const mrOrders = orders.filter((o) => o.mrId === mr.id);
          const ordersValue = mrOrders.reduce((acc, curr) => acc + curr.totalAmount, 0);

          const mrCollections = collections.filter((c) => c.mrId === mr.id);
          const collectionsValue = mrCollections.reduce((acc, curr) => acc + curr.amount, 0);

          const isAtWork = Boolean(mr.isAtWork);
          let status: "ACTIVE" | "IN_FIELD" | "IDLE" | "COMPLETED" = "ACTIVE";
          const inProgressVisit = mrVisits.find((v) => v.status === "IN_PROGRESS");
          if (inProgressVisit) {
            status = "IN_FIELD";
          } else if (callsCompleted === callsPlanned && callsPlanned > 0) {
            status = "COMPLETED";
          } else if (callsCompleted > 0 || isAtWork) {
            status = "ACTIVE";
          } else {
            status = "IDLE";
          }

          const punchInFormatted = mr.punchInTime
            ? new Date(mr.punchInTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : undefined;

          return {
            mrId: mr.id,
            name: mrName,
            territoryName: mr.territory?.name || mr.headquarters || mr.territoryId || "Assigned Territory",
            status,
            currentActivity: inProgressVisit
              ? `In-Call @ ${inProgressVisit.customerName}`
              : callsCompleted === callsPlanned && callsPlanned > 0
              ? "Daily Calls Concluded"
              : isAtWork
              ? punchInFormatted
                ? `At Work • Punched in ${punchInFormatted}`
                : "At Work • Shift Active"
              : "Not Punched In",
            callsPlannedToday: callsPlanned,
            callsCompletedToday: callsCompleted,
            complianceRate,
            ordersBookedValue: ordersValue,
            collectionsValue,
            assignedTerritories: mr.assignedTerritories || [],
            lastActiveTime: punchInFormatted,
            isAtWork,
            punchInTime: mr.punchInTime ?? undefined,
            punchOutTime: mr.punchOutTime ?? undefined,
            attendanceStatus: mr.attendanceStatus ?? undefined,
          };
        });

        return summaries;
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) {
        throw err;
      }
      console.warn("Failed to fetch field force from API, falling back to mock:", err);
    }

    // Fallback to mock
    let mrs = [...mockMRs];
    const currentUser = await authService.getCurrentUser();
    const effectiveOrgId = currentUser?.role !== "SUPER_ADMIN" ? currentUser?.organizationId : undefined;
    if (effectiveOrgId) {
      mrs = mrs.filter((m: any) => isOrgMatch(m.organizationId, effectiveOrgId));
    }
    if (territoryId && territoryId !== "ALL") {
      mrs = mrs.filter((m) => m.territoryId === territoryId);
    }

    const rawVisits = mockVisits as unknown as RawVisitItem[];

    const summaries: MRPerformanceSummary[] = mrs.map((mr) => {
      const mrVisits = rawVisits.filter(
        (v) => v.mrId === mr.id && (v.scheduledDate === new Date().toISOString().slice(0, 10) || v.plannedDate === new Date().toISOString().slice(0, 10))
      );
      const callsPlanned = mrVisits.length;
      const callsCompleted = mrVisits.filter((v) => v.status === "COMPLETED").length;
      const complianceRate =
        callsPlanned > 0 ? Math.round((callsCompleted / callsPlanned) * 100) : 0;

      const mrOrders = mockOrders.filter((o) => o.mrId === mr.id);
      const ordersValue = mrOrders.reduce((acc, curr) => acc + curr.totalAmount, 0);

      const mrCollections = mockCollections.filter((c) => c.mrId === mr.id);
      const collectionsValue = mrCollections.reduce((acc, curr) => acc + curr.amount, 0);

      let status: "ACTIVE" | "IN_FIELD" | "IDLE" | "COMPLETED" = "ACTIVE";
      const inProgressVisit = mrVisits.find((v) => v.status === "IN_PROGRESS");
      if (inProgressVisit) {
        status = "IN_FIELD";
      } else if (callsCompleted === callsPlanned && callsPlanned > 0) {
        status = "COMPLETED";
      } else if (callsCompleted > 0) {
        status = "ACTIVE";
      } else {
        status = "IDLE";
      }

      const territory = mockTerritories.find((t) => t.id === mr.territoryId);
      const territoryName = territory ? territory.name : mr.territoryId;

      const mrName = mr.user
        ? `${mr.user.firstName} ${mr.user.lastName}`
        : mr.employeeCode || mr.id;

      return {
        mrId: mr.id,
        name: mrName,
        territoryName,
        status,
        currentActivity: inProgressVisit
          ? `In-Call @ ${inProgressVisit.customerName}`
          : callsCompleted === callsPlanned
          ? "Daily Calls Concluded"
          : "En Route to Next Clinic",
        callsPlannedToday: callsPlanned,
        callsCompletedToday: callsCompleted,
        complianceRate,
        ordersBookedValue: ordersValue,
        collectionsValue,
        lastActiveTime: "14:45",
      };
    });

    return Promise.resolve(summaries);
  },

  async getMRList(filtersInput?: MRListFilterParams | string): Promise<MRListItem[]> {
    const filters: MRListFilterParams | undefined =
      typeof filtersInput === "string" ? { territoryId: filtersInput } : filtersInput;

    try {
      const raw = await apiClient.get<any>("/mrs", {
        params: {
          territoryId: filters?.territoryId !== "ALL" ? filters?.territoryId : undefined,
          search: filters?.search,
          organizationId: filters?.organizationId !== "ALL" ? filters?.organizationId : undefined,
          limit: 100,
        },
      });
      let list = Array.isArray(raw) ? raw : (Array.isArray(raw?.items) ? raw.items : null);
      if (list !== null) {
        if (filters?.organizationId && filters.organizationId !== "ALL") {
          list = list.filter((mr: any) => !mr.organizationId || isOrgMatch(mr.organizationId, filters.organizationId!));
        }

        const [rawTargets, visits, orders, collections] = (await isPlatformAdmin())
          ? [[], [], [], []]
          : await Promise.all([
              apiClient.get<any>("/targets", { params: { limit: 100 } }).catch(() => []),
              visitService.getVisits({ limit: 200 }),
              orderService.getOrders({ limit: 200 }),
              collectionService.getCollections({ limit: 100 }),
            ]);

        const targetsList = Array.isArray(rawTargets) ? rawTargets : (Array.isArray(rawTargets?.items) ? rawTargets.items : (rawTargets?.data || []));

        let mappedList: MRListItem[] = list.map((mr: any) => {
          const mrName = mr.user
            ? `${mr.user.firstName || ""} ${mr.user.lastName || ""}`.trim()
            : mr.employeeCode || mr.id;

          const repVisitsToday = visits.filter((v) => v.mrId === mr.id);
          const planned = repVisitsToday.length;
          const completed = repVisitsToday.filter((v) => v.status === "COMPLETED").length;
          const inProgress = repVisitsToday.filter((v) => v.status === "IN_PROGRESS").length;
          const missed = repVisitsToday.filter((v) => v.status === "MISSED").length;
          const complianceRate = planned > 0 ? Math.round((completed / planned) * 100) : 0;

          const now = new Date();
          const mrTargets = targetsList.filter((t: any) => t.mrId === mr.id);
          // Prefer the current month's target; older months must not be reported as "this month".
          const tgt =
            mrTargets.find((t: any) => Number(t.year) === now.getFullYear() && Number(t.month) === now.getMonth() + 1) ||
            (mrTargets.some((t: any) => t.year != null && t.month != null) ? undefined : mrTargets[0]);
          // A target set for this month overrides the MR's fixed monthly target (admin-set, default 50,000).
          const monthlyTarget = Number(tgt?.targetAmount) > 0 ? Number(tgt.targetAmount) : Number(mr.monthlyTargetAmount) || 0;
          const monthlyAchieved = tgt?.achievedAmount ? Number(tgt.achievedAmount) : 0;
          const achievementRate = monthlyTarget > 0 ? Math.round((monthlyAchieved / monthlyTarget) * 100) : 0;

          const performanceStatus: "AHEAD" | "ON_TRACK" | "BELOW_TARGET" =
            achievementRate >= 45
              ? "AHEAD"
              : achievementRate >= 42
              ? "ON_TRACK"
              : "BELOW_TARGET";

          const isAtWork = Boolean(mr.isAtWork);
          let status: "ACTIVE" | "IN_FIELD" | "IDLE" | "COMPLETED" = "ACTIVE";
          if (inProgress > 0) {
            status = "IN_FIELD";
          } else if (completed === planned && planned > 0) {
            status = "COMPLETED";
          } else if (completed > 0 || isAtWork) {
            status = "ACTIVE";
          } else {
            status = "IDLE";
          }

          const mrOrders = orders.filter((o) => o.mrId === mr.id);
          const ordersValue = mrOrders.reduce((sum, o) => sum + o.totalAmount, 0);

          const mrCollections = collections.filter((c) => c.mrId === mr.id);
          const collectionsValue = mrCollections.reduce((sum, c) => sum + c.amount, 0);

          const punchInFormatted = mr.punchInTime
            ? new Date(mr.punchInTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : undefined;

          const rawRole =
            mr.user?.role ||
            (Array.isArray(mr.user?.roles) ? mr.user.roles[0] : null) ||
            (mr.designation?.toLowerCase().includes("manager") || mr.employeeCode?.startsWith("EMP-MGR") ? "MANAGER" : "MR");
          const canonicalUserRole = rawRole === "MANAGER" || rawRole === "TERRITORY_MANAGER" ? "MANAGER" : "MR";

          return {
            id: mr.id,
            userId: mr.userId || mr.user?.id,
            role: canonicalUserRole,
            employeeId: mr.employeeCode || "—",
            name: mrName,
            email: mr.user?.email || "",
            phone: mr.user?.phone || "",
            territoryId: mr.territoryId,
            territoryName: mr.territory?.name || mr.headquarters || "Assigned Territory",
            managerId: mr.managerId || "",
            managerName: mr.manager?.user
              ? `${mr.manager.user.firstName || ""} ${mr.manager.user.lastName || ""}`.trim()
              : (mr.manager?.employeeCode || (mr.designation?.toLowerCase().includes("manager") ? "Area Lead" : "Direct Company Reporting")),
            headquarters: mr.headquarters || mr.territory?.name || "Headquarters",
            designation: mr.designation || "Medical Representative",
            joiningDate: mr.joiningDate ? mr.joiningDate.slice(0, 10) : "2026-02-01",
            status,
            currentActivity:
              inProgress > 0
                ? "In-Call with Physician"
                : completed === planned && planned > 0
                ? "Completed Daily Call Plan"
                : isAtWork
                ? punchInFormatted
                  ? `At Work • Punched in ${punchInFormatted}`
                  : "At Work • Shift Active"
                : "Not Punched In",
            todayVisits: {
              planned,
              completed,
              inProgress,
              missed,
              complianceRate,
            },
            monthlyTarget,
            monthlyAchieved,
            visitTarget: tgt?.visitTarget ? Number(tgt.visitTarget) : 0,
            achievementRate,
            performanceStatus,
            ordersCount: mrOrders.length,
            ordersValue,
            collectionsValue,
            assignedTerritories: mr.assignedTerritories || [],
            isAtWork,
            punchInTime: mr.punchInTime ?? undefined,
            punchOutTime: mr.punchOutTime ?? undefined,
            attendanceStatus: mr.attendanceStatus ?? undefined,
          };
        });

        if (filters?.search) {
          const q = filters.search.toLowerCase();
          mappedList = mappedList.filter(
            (mr) =>
              mr.name.toLowerCase().includes(q) ||
              mr.employeeId.toLowerCase().includes(q) ||
              mr.territoryName.toLowerCase().includes(q)
          );
        }

        if (filters?.territoryId && filters.territoryId !== "ALL") {
          mappedList = mappedList.filter((mr) => mr.territoryId === filters.territoryId);
        }

        if (filters?.managerId && filters.managerId !== "ALL") {
          mappedList = mappedList.filter((mr) => mr.managerId === filters.managerId);
        }

        if (filters?.status && filters.status !== "ALL") {
          mappedList = mappedList.filter((mr) => mr.status === filters.status);
        }

        if (filters?.performance && filters.performance !== "ALL") {
          mappedList = mappedList.filter((mr) => mr.performanceStatus === filters.performance);
        }

        return mappedList;
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) {
        throw err;
      }
      console.warn("Failed to fetch MR list from API, falling back to mock:", err);
    }

    // Fallback to mock
    const rawVisits = mockVisits as unknown as RawVisitItem[];
    const rawTargets = mockTargets as unknown as RawTargetItem[];

    let sourceMRs = [...mockMRs];
    const currentUser = await authService.getCurrentUser();
    const effectiveOrgId = (filters?.organizationId && filters.organizationId !== "ALL")
      ? filters.organizationId
      : (currentUser?.role !== "SUPER_ADMIN" ? currentUser?.organizationId : undefined);
    if (effectiveOrgId) {
      sourceMRs = sourceMRs.filter((m: any) => isOrgMatch(m.organizationId, effectiveOrgId));
    }

    let list: MRListItem[] = sourceMRs.map((mr) => {
      const territory = mockTerritories.find((t) => t.id === mr.territoryId);
      const territoryName = territory?.name || mr.territoryId;

      const manager = mockUsers.find((u) => u.id === mr.managerId);
      const managerName = manager
        ? `${manager.firstName} ${manager.lastName}`
        : "Area Sales Manager";

      const mrName = mr.user
        ? `${mr.user.firstName} ${mr.user.lastName}`
        : mr.employeeCode || mr.id;

      const repVisitsToday = rawVisits.filter(
        (v) => v.mrId === mr.id && (v.scheduledDate === new Date().toISOString().slice(0, 10) || v.plannedDate === new Date().toISOString().slice(0, 10))
      );
      const planned = repVisitsToday.length;
      const completed = repVisitsToday.filter((v) => v.status === "COMPLETED").length;
      const inProgress = repVisitsToday.filter((v) => v.status === "IN_PROGRESS").length;
      const missed = repVisitsToday.filter((v) => v.status === "MISSED").length;
      const complianceRate = planned > 0 ? Math.round((completed / planned) * 100) : 0;

      const tgt = rawTargets.find((t) => t.mrId === mr.id);
      const monthlyTarget = Number(tgt?.targetAmount) || 0;
      const monthlyAchieved = Number(tgt?.achievedAmount) || 0;
      const achievementRate = Math.round((monthlyAchieved / monthlyTarget) * 100);

      const performanceStatus: "AHEAD" | "ON_TRACK" | "BELOW_TARGET" =
        achievementRate >= 45
          ? "AHEAD"
          : achievementRate >= 42
          ? "ON_TRACK"
          : "BELOW_TARGET";

      let status: "ACTIVE" | "IN_FIELD" | "IDLE" | "COMPLETED" = "ACTIVE";
      if (inProgress > 0) {
        status = "IN_FIELD";
      } else if (completed === planned && planned > 0) {
        status = "COMPLETED";
      } else if (completed > 0) {
        status = "ACTIVE";
      } else {
        status = "IDLE";
      }

      const mrOrders = mockOrders.filter((o) => o.mrId === mr.id);
      const ordersValue = mrOrders.reduce((sum, o) => sum + o.totalAmount, 0);

      const mrCollections = mockCollections.filter((c) => c.mrId === mr.id);
      const collectionsValue = mrCollections.reduce((sum, c) => sum + c.amount, 0);

      return {
        id: mr.id,
        employeeId: mr.employeeCode,
        name: mrName,
        email: mr.user?.email || "",
        phone: mr.user?.phone || "",
        territoryId: mr.territoryId,
        territoryName,
        managerId: mr.managerId,
        managerName,
        headquarters: mr.headquarters || "Madurai",
        designation: mr.designation || "Medical Representative",
        joiningDate: mr.joiningDate || "2026-02-01",
        status,
        currentActivity:
          inProgress > 0
            ? "In-Call with Physician"
            : completed === planned
            ? "Completed Daily Call Plan"
            : "En Route to Next Clinic",
        todayVisits: {
          planned,
          completed,
          inProgress,
          missed,
          complianceRate,
        },
        monthlyTarget,
        monthlyAchieved,
        achievementRate,
        performanceStatus,
        ordersCount: mrOrders.length,
        ordersValue,
        collectionsValue,
      };
    });

    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (mr) =>
          mr.name.toLowerCase().includes(q) ||
          mr.employeeId.toLowerCase().includes(q) ||
          mr.territoryName.toLowerCase().includes(q)
      );
    }

    if (filters?.territoryId && filters.territoryId !== "ALL") {
      list = list.filter((mr) => mr.territoryId === filters.territoryId);
    }

    if (filters?.managerId && filters.managerId !== "ALL") {
      list = list.filter((mr) => mr.managerId === filters.managerId);
    }

    if (filters?.status && filters.status !== "ALL") {
      list = list.filter((mr) => mr.status === filters.status);
    }

    if (filters?.performance && filters.performance !== "ALL") {
      list = list.filter((mr) => mr.performanceStatus === filters.performance);
    }

    return Promise.resolve(list);
  },

  async getMRDetails(id: string): Promise<MRDetailsData | null> {
    try {
      const list = await this.getMRList();
      const mr = list.find((item) => item.id === id);
      if (!mr) return null;

      const now = new Date();
      const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const [visits, orders, collections, audits, dayTargets, rawMr] = await Promise.all([
        visitService.getVisits({ mrId: id, limit: 100 }),
        orderService.getOrders({ mrId: id, limit: 100 }),
        collectionService.getCollections({ mrId: id, limit: 100 }),
        presenceService.getPresenceAudits({ mrId: id }).catch(() => []),
        // Today's call target comes from the MR's tour plan; the monthly target from the admin's settings.
        apiClient.get<any>("/targets/today", { params: { mrId: id, date: localToday } }),
        apiClient.get<any>(`/mrs/${id}`),
      ]);

      const targetAmount = Number(dayTargets?.monthlyTargetAmount) || 0;
      const achievedAmount = mr.monthlyAchieved || 0;
      const achievementRate = targetAmount > 0 ? Math.round((achievedAmount / targetAmount) * 100) : 0;
      const shortfall = Math.max(0, targetAmount - achievedAmount);
      const visitTarget = mr.visitTarget || 0;
      const visitAchieved = visits.filter((v) => v.status === "COMPLETED").length;
      const visitAchievementRate = visitTarget > 0 ? Math.round((visitAchieved / visitTarget) * 100) : 0;
      const dailyCallGoal = Number(dayTargets?.todayCallTarget) || 0;

      let productsPromotedCount = 0;
      let samplesDistributedTotal = 0;
      const productStatsMap: Record<string, { detailingCount: number; samplesDistributed: number }> = {};

      visits.forEach((v) => {
        const rawV = v as RawVisitItem;
        if (rawV.visitProducts && rawV.visitProducts.length > 0) {
          rawV.visitProducts.forEach((vp) => {
            if (vp.promoted) productsPromotedCount++;
            const qty = vp.samplesQty || 0;
            samplesDistributedTotal += qty;

            if (!productStatsMap[vp.productId]) {
              productStatsMap[vp.productId] = { detailingCount: 0, samplesDistributed: 0 };
            }
            productStatsMap[vp.productId].detailingCount += 1;
            productStatsMap[vp.productId].samplesDistributed += qty;
          });
        }
      });

      const promotedProducts = Object.entries(productStatsMap).map(([productId, stats]) => ({
        productId,
        productName: productId,
        detailingCount: stats.detailingCount,
        samplesDistributed: stats.samplesDistributed,
      }));

      return {
        mr,
        visits,
        orders,
        collections,
        target: {
          year: new Date().getFullYear(),
          month: new Date().getMonth() + 1,
          targetAmount,
          achievedAmount,
          achievementRate,
          shortfall,
          visitTarget,
          visitAchieved,
          visitAchievementRate,
          dailyCallGoal,
          fixedMonthlyTarget: Number(rawMr?.monthlyTargetAmount) || 0,
          monthlyTargetSource: dayTargets?.monthlyTargetSource === "MONTH_TARGET" ? "MONTH_TARGET" : "MR_FIXED",
          tourPlanStatus: dayTargets?.tourPlanStatus ?? null,
        },
        productActivity: {
          auditsCount: audits.length,
          productsPromotedCount,
          samplesDistributedTotal,
          recentAudits: audits.slice(0, 10).map((a) => ({
            id: a.id,
            pharmacyName: a.pharmacyName,
            productName: a.productName,
            status: a.status,
            quantity: (a as any).quantity,
            checkedAt: (a as any).checkedAt,
          })),
          promotedProducts,
        },
      };
    } catch (err) {
      if (!isMockFallbackAllowed()) throw err;
      // Fallback
    }

    const list = await this.getMRList();
    const mr = list.find((item) => item.id === id);
    if (!mr) return Promise.resolve(null);

    const rawVisits = mockVisits as unknown as RawVisitItem[];
    const rawTargets = mockTargets as unknown as RawTargetItem[];
    const rawPresence = mockProductPresence as unknown as RawPresenceItem[];

    const visits: Visit[] = rawVisits
      .filter((v) => v.mrId === id)
      .sort((a, b) => new Date(b.actualStartTime || b.scheduledDate || b.plannedDate || "").getTime() - new Date(a.actualStartTime || a.scheduledDate || a.plannedDate || "").getTime());

    const orders: Order[] = mockOrders
      .filter((o) => o.mrId === id)
      .sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime());

    const collections: Collection[] = mockCollections
      .filter((c) => c.mrId === id)
      .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());

    const tgt = rawTargets.find((t) => t.mrId === id);
    const targetAmount = Number(tgt?.targetAmount) || mr.monthlyTarget;
    const achievedAmount = Number(tgt?.achievedAmount) || mr.monthlyAchieved;
    const achievementRate = Math.round((achievedAmount / targetAmount) * 100);
    const shortfall = Math.max(0, targetAmount - achievedAmount);
    const visitTarget = tgt?.visitTarget || 0;
    const visitAchieved = tgt?.visitAchieved || 0;
    const visitAchievementRate = Math.round((visitAchieved / visitTarget) * 100);
    const dailyCallGoal = tgt?.dailyCallGoal || 10;

    const mrAudits = rawPresence.filter((p) => p.mrId === id);
    let productsPromotedCount = 0;
    let samplesDistributedTotal = 0;
    const productStatsMap: Record<string, { detailingCount: number; samplesDistributed: number }> = {};

    visits.forEach((v) => {
      const rawV = v as RawVisitItem;
      if (rawV.visitProducts && rawV.visitProducts.length > 0) {
        rawV.visitProducts.forEach((vp) => {
          if (vp.promoted) productsPromotedCount++;
          const qty = vp.samplesQty || 0;
          samplesDistributedTotal += qty;

          if (!productStatsMap[vp.productId]) {
            productStatsMap[vp.productId] = { detailingCount: 0, samplesDistributed: 0 };
          }
          productStatsMap[vp.productId].detailingCount += 1;
          productStatsMap[vp.productId].samplesDistributed += qty;
        });
      }
    });

    const promotedProducts = Object.entries(productStatsMap).map(([productId, stats]) => {
      const prod = mockProducts.find((p) => p.id === productId);
      return {
        productId,
        productName: prod?.name || productId,
        detailingCount: stats.detailingCount,
        samplesDistributed: stats.samplesDistributed,
      };
    });

    return Promise.resolve({
      mr,
      visits,
      orders,
      collections,
      target: {
        year: 2026,
        month: 10,
        targetAmount,
        achievedAmount,
        achievementRate,
        shortfall,
        visitTarget,
        visitAchieved,
        visitAchievementRate,
        dailyCallGoal,
        fixedMonthlyTarget: targetAmount,
        monthlyTargetSource: "MR_FIXED",
        tourPlanStatus: null,
      },
      productActivity: {
        auditsCount: mrAudits.length,
        productsPromotedCount,
        samplesDistributedTotal,
        recentAudits: mrAudits.slice(0, 10).map((a) => ({
          id: a.id,
          pharmacyName: a.pharmacyName,
          productName: a.productName,
          status: a.status,
          quantity: a.quantity,
          checkedAt: a.checkedAt,
        })),
        promotedProducts,
      },
    });
  },

  async getManagers(organizationId?: string): Promise<Array<{ id: string; name: string }>> {
    try {
      // 1. Query /mrs for managers with medicalRepresentative field profiles
      const rawMrs = await apiClient.get<any>("/mrs", {
        params: {
          organizationId: organizationId !== "ALL" ? organizationId : undefined,
          limit: 100,
        },
      });
      const mrList = Array.isArray(rawMrs) ? rawMrs : (Array.isArray(rawMrs?.items) ? rawMrs.items : null);
      if (mrList !== null && mrList.length > 0) {
        const managersFromMrs = mrList
          .filter((m: any) =>
            (m.designation && m.designation.toLowerCase().includes("manager")) ||
            (m.employeeCode && m.employeeCode.includes("MGR")) ||
            (m.user?.roles && m.user.roles.includes("MANAGER"))
          )
          .map((m: any) => ({
            id: m.id,
            name: m.user
              ? `${m.user.firstName || ""} ${m.user.lastName || ""}`.trim() || m.user.email
              : m.employeeCode,
          }));

        if (managersFromMrs.length > 0) {
          return managersFromMrs;
        }
      }

      // 2. Fallback to /users
      const raw = await apiClient.get<any>("/users", {
        params: {
          role: "MANAGER",
          organizationId: organizationId !== "ALL" ? organizationId : undefined,
        },
      });
      const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.items) ? raw.items : null);
      if (list !== null) {
        return list.map((u: any) => ({
          id: u.medicalRepresentative?.id || u.id,
          name: `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email,
        }));
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) throw err;
      // Fallback
    }

    const currentUser = await authService.getCurrentUser();
    const effectiveOrgId = (organizationId && organizationId !== "ALL")
      ? organizationId
      : (currentUser?.role !== "SUPER_ADMIN" ? currentUser?.organizationId : undefined);

    let managers = mockUsers.filter((u) => u.role === "MANAGER" || u.role === "COMPANY_ADMIN");
    if (effectiveOrgId) {
      managers = managers.filter((u) => isOrgMatch(u.organizationId, effectiveOrgId));
    }
    return Promise.resolve(
      managers.map((u) => ({
        id: u.id,
        name: `${u.firstName} ${u.lastName}`,
      }))
    );
  },

  async getMRById(id: string): Promise<User | null> {
    try {
      const mr = await apiClient.get<any>(`/mrs/${id}`);
      if (mr && mr.id) {
        return {
          id: mr.id,
          organizationId: mr.organizationId,
          name: mr.user ? `${mr.user.firstName} ${mr.user.lastName}` : mr.employeeCode,
          firstName: mr.user?.firstName,
          lastName: mr.user?.lastName,
          email: mr.user?.email || "",
          phone: mr.user?.phone || "",
          role: "MR",
          employeeCode: mr.employeeCode,
          territoryId: mr.territoryId,
          territoryName: mr.territory?.name || mr.territoryId,
          status: "ACTIVE",
        };
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) throw err;
      // Fallback
    }

    const mr = mockMRs.find((m) => m.id === id);
    if (!mr) return Promise.resolve(null);

    const territory = mockTerritories.find((t) => t.id === mr.territoryId);
    const user: User = {
      id: mr.id,
      organizationId: mr.organizationId,
      name: mr.user ? `${mr.user.firstName} ${mr.user.lastName}` : mr.employeeCode,
      firstName: mr.user?.firstName,
      lastName: mr.user?.lastName,
      email: mr.user?.email || "",
      phone: mr.user?.phone || "",
      role: "MR",
      employeeCode: mr.employeeCode,
      territoryId: mr.territoryId,
      territoryName: territory?.name || mr.territoryId,
      status: "ACTIVE",
    };
    return Promise.resolve(user);
  },

  async createUser(data: {
    firstName: string;
    lastName: string;
    email: string;
    password?: string;
    phone?: string;
    role: string;
    organizationId?: string;
    territoryId?: string;
    managerId?: string;
    headquarters?: string;
    designation?: string;
  }): Promise<any> {
    const roleMapping: Record<string, string> = {
      SUPER_ADMIN: "SUPER_ADMIN",
      ADMIN: "COMPANY_ADMIN",
      COMPANY_ADMIN: "COMPANY_ADMIN",
      TERRITORY_MANAGER: "MANAGER",
      MANAGER: "MANAGER",
      MR: "MR",
    };

    const backendRole = roleMapping[data.role] || data.role;

    const payload: Record<string, any> = {
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      email: data.email.trim().toLowerCase(),
      password: data.password || "Password123!",
      role: backendRole,
    };

    if (data.phone?.trim()) payload.phone = data.phone.trim();
    if (data.organizationId?.trim()) payload.organizationId = data.organizationId.trim();
    if (data.territoryId?.trim()) payload.territoryId = data.territoryId.trim();
    if (data.managerId?.trim()) payload.managerId = data.managerId.trim();
    if (data.headquarters?.trim()) payload.headquarters = data.headquarters.trim();
    if (data.designation?.trim()) payload.designation = data.designation.trim();

    try {
      const res = await apiClient.post<any>("/users", payload);
      return res;
    } catch (err: any) {
      if (!isMockFallbackAllowed()) {
        throw err;
      }
      console.warn("Backend user creation failed, falling back to mock creation:", err);
      // Create in mock users
      const currentUser = await authService.getCurrentUser();
      const newMockUser = {
        id: `usr_${Date.now()}`,
        organizationId: data.organizationId || currentUser?.organizationId || "",
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        name: `${data.firstName.trim()} ${data.lastName.trim()}`,
        email: data.email.trim().toLowerCase(),
        phone: data.phone || "",
        role: data.role,
        status: "ACTIVE",
        employeeCode: `EMP-${Math.floor(100 + Math.random() * 900)}`,
        territoryId: data.territoryId || "ter_01",
      };
      mockUsers.push(newMockUser as any);
      return newMockUser;
    }
  },

  async updateMonthlyTarget(mrId: string, monthlyTargetAmount: number): Promise<any> {
    return apiClient.put<any>(`/mrs/${mrId}`, { monthlyTargetAmount });
  },

  async updateMRTerritory(mrId: string, territoryId: string, managerId?: string): Promise<any> {
    try {
      const payload: { territoryId: string; managerId?: string | null } = { territoryId };
      if (managerId !== undefined) {
        payload.managerId = managerId || null;
      }
      const res = await apiClient.put<any>(`/mrs/${mrId}`, payload);
      return res;
    } catch (err: any) {
      if (!isMockFallbackAllowed()) throw err;
      console.warn("Backend MR territory update failed, updating mock data:", err);
      const targetMockMR = mockMRs.find((m) => m.id === mrId);
      if (targetMockMR) {
        targetMockMR.territoryId = territoryId;
        if (managerId !== undefined) targetMockMR.managerId = managerId || "";
      }
      const targetUser = mockUsers.find((u) => u.id === mrId);
      if (targetUser) {
        targetUser.territoryId = territoryId;
      }
      return { success: true };
    }
  },
  async getMRTerritories(mrId: string): Promise<TerritoryAssignment[]> {
    try {
      const res = await apiClient.get<any>(`/mrs/${mrId}/territories`);
      const items = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      return items;
    } catch (err: any) {
      if (!isMockFallbackAllowed()) throw err;
      console.warn("getMRTerritories API failed, returning mock:", err);
      const mr = mockMRs.find((m) => m.id === mrId);
      const t = mockTerritories.find((terr) => terr.id === mr?.territoryId);
      if (t) {
        return [
          {
            id: `asgn_${t.id}`,
            territoryId: t.id,
            territoryName: t.name,
            territoryCode: t.code,
            zone: t.zone,
            region: t.region,
            isPrimary: true,
            status: "ACTIVE",
            assignedAt: new Date().toISOString(),
            effectiveFrom: new Date().toISOString(),
          },
        ];
      }
      return [];
    }
  },

  async assignTerritories(
    mrId: string,
    territoryIds: string[],
    primaryTerritoryId?: string,
  ): Promise<TerritoryAssignment[]> {
    try {
      const res = await apiClient.post<any>(`/mrs/${mrId}/territories`, {
        territoryIds,
        primaryTerritoryId,
      });
      const items = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      return items;
    } catch (err: any) {
      console.error("assignTerritories failed:", err);
      throw err;
    }
  },

  async setPrimaryTerritory(mrId: string, territoryId: string): Promise<TerritoryAssignment[]> {
    try {
      const res = await apiClient.put<any>(`/mrs/${mrId}/territories/${territoryId}/primary`, {});
      const items = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      return items;
    } catch (err: any) {
      console.error("setPrimaryTerritory failed:", err);
      throw err;
    }
  },

  async revokeTerritory(mrId: string, territoryId: string): Promise<TerritoryAssignment[]> {
    try {
      const res = await apiClient.delete<any>(`/mrs/${mrId}/territories/${territoryId}`);
      const items = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      return items;
    } catch (err: any) {
      console.error("revokeTerritory failed:", err);
      throw err;
    }
  },

  async changeRole(params: ChangeRoleParams): Promise<any> {
    const payload = {
      role: params.role,
      designation: params.designation,
    };
    const targetId = params.mrId || params.userId;
    try {
      if (params.mrId) {
        return await apiClient.patch<any>(`/mrs/${params.mrId}/role`, payload);
      } else if (params.userId) {
        return await apiClient.patch<any>(`/users/${params.userId}/role`, payload);
      } else {
        throw new Error("Target MR ID or User ID is required");
      }
    } catch (err: any) {
      if (!isMockFallbackAllowed()) {
        throw err;
      }
      console.warn("Backend changeRole failed, updating mock data:", err);
      const isMgr = params.role === "MANAGER";
      const desig = params.designation || (isMgr ? "Area Sales Manager" : "Medical Representative");
      const targetMockMR = mockMRs.find((m) => m.id === targetId || m.userId === targetId);
      if (targetMockMR) {
        targetMockMR.designation = desig;
        if (targetMockMR.user) {
          (targetMockMR.user as any).role = params.role;
        }
      }
      const targetMockUser = mockUsers.find((u) => u.id === targetId || (targetMockMR && u.id === targetMockMR.userId));
      if (targetMockUser) {
        targetMockUser.role = isMgr ? "MANAGER" : "MR";
      }
      return { success: true };
    }
  },

  async updateUserStatus(userId: string, status: "ACTIVE" | "INACTIVE" | "SUSPENDED", organizationId?: string): Promise<any> {
    try {
      const query = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : "";
      return await apiClient.patch<any>(`/users/${userId}/status${query}`, { status });
    } catch (err: any) {
      if (!isMockFallbackAllowed()) {
        throw err;
      }
      console.warn("Backend updateUserStatus failed, updating mock data:", err);
      const targetMockUser = mockUsers.find((u) => u.id === userId);
      if (targetMockUser) {
        targetMockUser.status = status as any;
      }
      const targetMockMR = mockMRs.find((m) => m.userId === userId || m.id === userId);
      if (targetMockMR && targetMockMR.user) {
        (targetMockMR.user as any).status = status;
      }
      return { success: true, status };
    }
  },

  async resetPassword(params: { mrId?: string; userId?: string; password: string; organizationId?: string }): Promise<any> {
    const payload = { password: params.password };
    const targetId = params.userId || params.mrId;
    if (!targetId) throw new Error("Target user ID or MR ID is required");
    const query = params.organizationId ? `?organizationId=${encodeURIComponent(params.organizationId)}` : "";

    try {
      if (params.userId) {
        return await apiClient.patch<any>(`/users/${params.userId}/reset-password${query}`, payload);
      } else {
        return await apiClient.patch<any>(`/mrs/${params.mrId}/reset-password${query}`, payload);
      }
    } catch (err: any) {
      if (params.mrId && params.userId) {
        try {
          return await apiClient.patch<any>(`/mrs/${params.mrId}/reset-password`, payload);
        } catch {}
      }
      if (!isMockFallbackAllowed()) {
        throw err;
      }
      console.warn("Backend resetPassword failed, mock mode:", err);
      return { success: true, message: "Password updated successfully" };
    }
  },

  async deleteUser(userId: string, organizationId?: string): Promise<any> {
    const query = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : "";
    return await apiClient.delete<any>(`/users/${userId}${query}`);
  },
};
