import { apiClient, isMockFallbackAllowed } from "../lib/api-client";
import { mockCollections } from "../mock";
import { authService } from "./authService";
import { isOrgMatch } from "../lib/utils";
import type { Collection, CollectionQueryParams, PaymentMode } from "../types";

export interface CollectionKPIs {
  todayCount: number;
  todayValue: number;
  monthlyCount: number;
  monthlyValue: number;
  upiTotal: number;
  chequeTotal: number;
  cashTotal: number;
  bankTransferTotal: number;
}

export interface CollectionTrendItem {
  date: string;
  label: string;
  amount: number;
  count: number;
}

function mapApiCollection(item: any): Collection {
  return {
    id: item.id,
    organizationId: item.organizationId,
    receiptNumber: item.receiptNumber,
    mrId: item.mrId,
    mrName: item.mr?.name || item.mrName || "Medical Representative",
    mrEmployeeCode: item.mr?.employeeCode || item.mrEmployeeCode,
    mrPhone: item.mr?.phone || item.mrPhone,
    pharmacyId: item.pharmacyId || item.customerId || item.id,
    pharmacyName: item.customer?.name || item.pharmacyName || "Pharmacy",
    customerName: item.customer?.name || item.customerName || item.pharmacyName,
    customerAddress: item.customer?.address || item.customerAddress,
    territoryId: item.territoryId || item.mr?.territoryId,
    territoryName: item.territoryName,
    amount: Number(item.amount || 0),
    paymentMode: item.paymentMode as PaymentMode,
    referenceNumber: item.referenceNumber || undefined,
    paymentDate:
      typeof item.paymentDate === "string"
        ? item.paymentDate.slice(0, 10)
        : typeof item.timestamp === "string"
        ? item.timestamp.slice(0, 10)
        : "2026-10-09",
    notes: item.notes || undefined,
    receiptImageUrl: item.receiptImageUrl || null,
    invoiceNumber: item.invoiceNumber || (item.order ? item.order.orderNumber : undefined),
    createdAt: item.createdAt || item.timestamp || new Date().toISOString(),
    bouncedAt: item.bouncedAt || null,
    bounceReason: item.bounceReason || null,
  };
}

export const collectionService = {
  async getCollections(params?: CollectionQueryParams): Promise<Collection[]> {
    try {
      const queryParams: Record<string, any> = { limit: Math.min(params?.limit || 100, 100) };
      if (params?.mode && params.mode !== "ALL") queryParams.paymentMode = params.mode;
      if (params?.mrId && params.mrId !== "ALL") queryParams.mrId = params.mrId;
      if (params?.customerId && params.customerId !== "ALL") queryParams.customerId = params.customerId;
      if (params?.date) queryParams.date = params.date;
      if (params?.search) queryParams.search = params.search;
      if (params?.organizationId) queryParams.organizationId = params.organizationId;

      const raw = await apiClient.get<any>("/collections", { params: queryParams });
      const list = Array.isArray(raw) ? raw : (raw as any)?.data || (raw as any)?.items || null;
      if (list !== null) {
        let mapped: Collection[] = list.map(mapApiCollection);

        if (params?.search && params.search.trim()) {
          const q = params.search.toLowerCase().trim();
          mapped = mapped.filter(
            (c: any) =>
              c.receiptNumber.toLowerCase().includes(q) ||
              c.pharmacyName.toLowerCase().includes(q) ||
              (c.mrName && c.mrName.toLowerCase().includes(q)) ||
              (c.mrEmployeeCode && c.mrEmployeeCode.toLowerCase().includes(q)) ||
              (c.referenceNumber && c.referenceNumber.toLowerCase().includes(q)) ||
              (c.paymentMode && c.paymentMode.toLowerCase().includes(q)) ||
              (c.notes && c.notes.toLowerCase().includes(q))
          );
        }

        if (params?.territoryId && params.territoryId !== "ALL") {
          mapped = mapped.filter((c: any) => c.territoryId === params.territoryId);
        }

        if (params?.date) {
          mapped = mapped.filter(
            (c: any) =>
              c.paymentDate === params.date ||
              (typeof c.createdAt === "string" && c.createdAt.startsWith(params.date!))
          );
        }

        mapped.sort((a, b) => {
          const timeA = new Date(a.createdAt || a.paymentDate).getTime();
          const timeB = new Date(b.createdAt || b.paymentDate).getTime();
          return timeB - timeA;
        });

        if (params?.limit) {
          mapped = mapped.slice(0, params.limit);
        }

        return mapped;
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) {
        throw err;
      }
      console.warn("Failed to fetch collections from backend, falling back to mock:", err);
    }

    // Fallback to mock
    let list = [...mockCollections];

    // Enforce tenant scoping in mock fallback
    const currentUser = await authService.getCurrentUser();
    const effectiveOrgId = params?.organizationId || (currentUser?.role !== "SUPER_ADMIN" ? currentUser?.organizationId : undefined);
    if (effectiveOrgId) {
      list = list.filter((c) => isOrgMatch(c.organizationId, effectiveOrgId));
    }
    if (params?.mode && params.mode !== "ALL") {
      list = list.filter((c) => c.paymentMode === params.mode);
    }
    if (params?.mrId && params.mrId !== "ALL") {
      list = list.filter((c) => c.mrId === params.mrId);
    }
    if (params?.customerId && params.customerId !== "ALL") {
      list = list.filter((c) => c.pharmacyId === params.customerId);
    }
    if (params?.territoryId && params.territoryId !== "ALL") {
      list = list.filter((c) => c.territoryId === params.territoryId);
    }
    if (params?.date) {
      list = list.filter((c) => c.paymentDate === params.date);
    }
    if (params?.search) {
      const q = params.search.toLowerCase().trim();
      list = list.filter(
        (c) =>
          c.receiptNumber.toLowerCase().includes(q) ||
          c.pharmacyName.toLowerCase().includes(q) ||
          (c.mrName && c.mrName.toLowerCase().includes(q)) ||
          (c.referenceNumber && c.referenceNumber.toLowerCase().includes(q)) ||
          (c.notes && c.notes.toLowerCase().includes(q))
      );
    }

    list.sort((a, b) => {
      const timeA = new Date(a.createdAt || a.paymentDate).getTime();
      const timeB = new Date(b.createdAt || b.paymentDate).getTime();
      return timeB - timeA;
    });

    if (params?.limit) {
      list = list.slice(0, params.limit);
    }
    return Promise.resolve(list);
  },

  async getRecentCollections(
    limit: number = 5,
    params?: { territoryId?: string; date?: string }
  ): Promise<Collection[]> {
    return this.getCollections({
      limit,
      territoryId: params?.territoryId,
      date: params?.date,
    });
  },

  async getCollectionById(id: string): Promise<Collection | null> {
    try {
      const raw = await apiClient.get<any>(`/collections/${id}`);
      if (raw && raw.id) {
        return mapApiCollection(raw);
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) throw err;
      // Fallback
    }
    const item = mockCollections.find((c) => c.id === id);
    return Promise.resolve(item || null);
  },

  async getCollectionKPIs(params?: {
    mrId?: string;
    territoryId?: string;
    date?: string;
  }): Promise<CollectionKPIs> {
    try {
      // Bounced receipts brought in no money.
      const list = (
        await this.getCollections({
          mrId: params?.mrId,
          territoryId: params?.territoryId,
        })
      ).filter((c) => !c.bouncedAt);
      const todayDate = params?.date || new Date().toISOString().split("T")[0];
      const currentMonthPrefix = todayDate.substring(0, 7);

      const todayCollections = list.filter((c) => c.paymentDate === todayDate || c.createdAt.startsWith(todayDate));
      const monthlyCollections = list.filter((c) => c.paymentDate.startsWith(currentMonthPrefix) || c.createdAt.startsWith(currentMonthPrefix));

      const todayCount = todayCollections.length;
      const todayValue = Math.round(todayCollections.reduce((sum, c) => sum + c.amount, 0));

      const monthlyCount = monthlyCollections.length;
      const monthlyValue = Math.round(monthlyCollections.reduce((sum, c) => sum + c.amount, 0));

      let upiTotal = 0;
      let chequeTotal = 0;
      let cashTotal = 0;
      let bankTransferTotal = 0;

      for (const c of (monthlyCollections.length > 0 ? monthlyCollections : list)) {
        if (c.paymentMode === "UPI") upiTotal += c.amount;
        else if (c.paymentMode === "CHEQUE") chequeTotal += c.amount;
        else if (c.paymentMode === "CASH") cashTotal += c.amount;
        else if (c.paymentMode === "BANK_TRANSFER") bankTransferTotal += c.amount;
      }

      return {
        todayCount,
        todayValue,
        monthlyCount,
        monthlyValue,
        upiTotal: Math.round(upiTotal),
        chequeTotal: Math.round(chequeTotal),
        cashTotal: Math.round(cashTotal),
        bankTransferTotal: Math.round(bankTransferTotal),
      };
    } catch (err) {
      if (!isMockFallbackAllowed()) throw err;
    }

    let list = [...mockCollections];
    if (params?.mrId && params.mrId !== "ALL") {
      list = list.filter((c) => c.mrId === params.mrId);
    }
    if (params?.territoryId && params.territoryId !== "ALL") {
      list = list.filter((c) => c.territoryId === params.territoryId);
    }

    const todayDate = new Date().toISOString().slice(0, 10);
    const currentMonthPrefix = "2026-10";

    const todayCollections = list.filter((c) => c.paymentDate === todayDate);
    const monthlyCollections = list.filter((c) => c.paymentDate.startsWith(currentMonthPrefix));

    const todayCount = todayCollections.length;
    const todayValue = Math.round(todayCollections.reduce((sum, c) => sum + c.amount, 0));

    const monthlyCount = monthlyCollections.length;
    const monthlyValue = Math.round(monthlyCollections.reduce((sum, c) => sum + c.amount, 0));

    let upiTotal = 0;
    let chequeTotal = 0;
    let cashTotal = 0;
    let bankTransferTotal = 0;

    for (const c of monthlyCollections) {
      if (c.paymentMode === "UPI") upiTotal += c.amount;
      else if (c.paymentMode === "CHEQUE") chequeTotal += c.amount;
      else if (c.paymentMode === "CASH") cashTotal += c.amount;
      else if (c.paymentMode === "BANK_TRANSFER") bankTransferTotal += c.amount;
    }

    return Promise.resolve({
      todayCount,
      todayValue,
      monthlyCount,
      monthlyValue,
      upiTotal: Math.round(upiTotal),
      chequeTotal: Math.round(chequeTotal),
      cashTotal: Math.round(cashTotal),
      bankTransferTotal: Math.round(bankTransferTotal),
    });
  },

  async getCollectionTrend(params?: {
    territoryId?: string;
    mrId?: string;
    date?: string;
  }): Promise<CollectionTrendItem[]> {
    try {
      const list = await this.getCollections({
        limit: 100,
        territoryId: params?.territoryId,
        mrId: params?.mrId,
      });
      const days: CollectionTrendItem[] = [];
      const anchor = params?.date ? new Date(`${params.date}T12:00:00`) : new Date();
      const baseDate = isNaN(anchor.getTime()) ? new Date() : anchor;
      for (let i = 6; i >= 0; i--) {
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() - i);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        const dateStr = `${yyyy}-${mm}-${dd}`;
        const label = d.toLocaleDateString("en-IN", { month: "short", day: "2-digit" });
        const colsOnDay = (list || []).filter(
          (c) => !c.bouncedAt && (c.paymentDate === dateStr || c.createdAt.startsWith(dateStr))
        );
        const totalVal = Math.round(colsOnDay.reduce((s, c) => s + c.amount, 0));
        days.push({
          date: dateStr,
          label,
          amount: totalVal,
          count: colsOnDay.length,
        });
      }
      return days;
    } catch (err) {
      if (!isMockFallbackAllowed()) throw err;
    }

    const days: CollectionTrendItem[] = [];
    for (let day = 1; day <= 8; day++) {
      const dayStr = day < 10 ? `0${day}` : `${day}`;
      const dateStr = `2026-10-${dayStr}`;
      const colsOnDay = mockCollections.filter((c) => c.paymentDate === dateStr);
      const totalVal = Math.round(colsOnDay.reduce((s, c) => s + c.amount, 0));
      days.push({
        date: dateStr,
        label: `Oct ${dayStr}`,
        amount: totalVal,
        count: colsOnDay.length,
      });
    }

    return Promise.resolve(days);
  },

  /** Cheque bounced / transfer failed: reverses what the receipt paid on invoices. */
  async markBounced(id: string, reason: string): Promise<Collection> {
    const res = await apiClient.post<any>(`/collections/${id}/bounce`, { reason });
    return mapApiCollection(res);
  },

  async reconcileCheque(id: string, status: string = "CLEARED"): Promise<Collection> {
    try {
      const res = await apiClient.patch<any>(`/collections/${id}/reconcile`, { status });
      if (res && res.id) return mapApiCollection(res);
    } catch (err) {
      if (!isMockFallbackAllowed()) throw err;
      console.warn("Real collection reconcile failed, using mock:", err);
    }
    const col = mockCollections.find((c) => c.id === id);
    if (col) {
      (col as any).status = status;
      return col;
    }
    return {
      id,
      organizationId: "org_novis_001",
      receiptNumber: id,
      mrId: "mr_001",
      mrName: "Field MR",
      pharmacyId: "phm_001",
      pharmacyName: "Pharmacy",
      customerName: "Pharmacy",
      amount: 1000,
      paymentMode: "CHEQUE",
      paymentDate: "2026-10-09",
      createdAt: new Date().toISOString(),
    };
  },
};

