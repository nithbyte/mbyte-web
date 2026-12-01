import { apiClient, isMockFallbackAllowed } from "../lib/api-client";
import { mockDistributors, mockTerritories, mockOrders, mockProductPresence, mockProducts } from "../mock";
import { authService } from "./authService";
import type { Distributor, DistributorInput, CustomerHistoryItem, StockInwardInput } from "../types";

export interface DistributorQueryParams {
  search?: string;
  territoryId?: string;
  organizationId?: string;
}

export interface AnalyzedSecondarySalesItem {
  rowId: string;
  rawProductName: string;
  rawSku?: string;
  matchedProductId: string | null;
  matchedProductName: string | null;
  matchedProductSku: string | null;
  matchConfidence: number;
  ambiguous?: boolean;
  previousStock: number;
  openingQty: number | null;
  purchaseQty: number | null;
  salesQty: number | null;
  closingStock: number;
  stockCalculationMode:
    | "CLOSING_COLUMN"
    | "OPENING_PURCHASE_MINUS_SALES"
    | "PREVIOUS_MINUS_SALES";
  computedStatus: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
  batchNumber?: string;
  expiryDate?: string;
  salesValue?: number | null;
  rowWarning?: string;
}

export interface SecondarySalesAnalysisResponse {
  distributor: {
    id: string;
    name: string;
    territoryId: string;
    territoryName?: string;
  };
  fileName: string;
  fileType: "EXCEL" | "CSV" | "PDF";
  reportPeriod?: string;
  detectedColumns: string[];
  warnings?: string[];
  existingStocks?: Record<string, number>;
  summary: {
    totalRows: number;
    matchedCount: number;
    unmatchedCount: number;
    totalSalesQty: number;
    totalClosingStock: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
  items: AnalyzedSecondarySalesItem[];
  autoApplied?: boolean;
  appliedCount?: number;
  appliedRowIds?: string[];
  skippedLowConfidenceCount?: number;
}

export interface DistributorStockItem {
  id: string;
  productId: string;
  productName: string;
  genericName?: string;
  sku?: string;
  packSize?: string;
  quantity: number;
  status: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
  batchNumber?: string;
  expiryDate?: string;
  notes?: string;
  checkedAt: string;
}

export interface DistributorStocksResponse {
  distributorId: string;
  distributorName: string;
  totalProductsTracked: number;
  totalUnitsInStock: number;
  lowStockCount: number;
  outOfStockCount: number;
  stocks: DistributorStockItem[];
  recentSyncs: Array<{
    id: string;
    createdAt: string;
    actorName: string;
    fileName?: string;
    reportPeriod?: string;
    updatedProductsCount?: number;
    totalClosingStock?: number;
    totalSalesQty?: number;
  }>;
}

import { isOrgMatch } from "../lib/utils";

const distributorsState: Distributor[] = [...mockDistributors];

function mapApiDistributor(d: any): Distributor {
  return {
    id: d.id,
    organizationId: d.organizationId || d.organization?.id || "",
    name: d.name,
    contactPerson: d.contactPerson || "Proprietor",
    phone: d.phone || "+91 44 2829 1122",
    email: d.email,
    address: d.address || "Distributor Address",
    dlNumber: d.drugLicenseNo || d.dlNumber || "TN-DL-DIST-01",
    gstin: d.gstin || "33AAACD9981A1Z0",
    territoryId: d.territoryId || d.territory?.id || "ter_001",
    territoryName: d.territory?.name || "Central Territory",
    creditLimit: Number(d.creditLimit) || 3000000,
    paymentTerms: d.paymentTerms || "Net 30 Days",
    isActive: d.isActive ?? true,
  };
}

export const distributorService = {
  async getDistributors(params?: DistributorQueryParams): Promise<Distributor[]> {
    try {
      const queryParams: Record<string, any> = { limit: 100 };
      if (params?.territoryId && params.territoryId !== "ALL") queryParams.territoryId = params.territoryId;
      if (params?.search) queryParams.search = params.search;
      if (params?.organizationId) queryParams.organizationId = params.organizationId;

      const res = await apiClient.get<any>("/distributors", { params: queryParams });
      const items = Array.isArray(res) ? res : (Array.isArray(res?.items) ? res.items : null);
      if (items !== null) {
        return items.map(mapApiDistributor);
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) {
        throw err;
      }
      console.warn("Real /distributors API call failed, falling back to mock:", err);
    }

    let list = [...distributorsState];

    // Enforce tenant scoping in mock fallback
    const currentUser = await authService.getCurrentUser();
    const effectiveOrgId = params?.organizationId || (currentUser?.role !== "SUPER_ADMIN" ? currentUser?.organizationId : undefined);
    if (effectiveOrgId) {
      list = list.filter((d) => isOrgMatch(d.organizationId, effectiveOrgId));
    }

    if (params?.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.contactPerson.toLowerCase().includes(q) ||
          d.phone.includes(q) ||
          d.gstin.toLowerCase().includes(q) ||
          d.address.toLowerCase().includes(q)
      );
    }

    if (params?.territoryId && params.territoryId !== "ALL") {
      list = list.filter((d) => d.territoryId === params.territoryId);
    }

    return Promise.resolve(list);
  },

  async getDistributorById(id: string): Promise<Distributor | null> {
    try {
      const res = await apiClient.get<any>(`/distributors/${id}`);
      if (res && res.id) {
        return mapApiDistributor(res);
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) {
        throw err;
      }
      // fallback
    }

    const dst = distributorsState.find((d) => d.id === id);
    return Promise.resolve(dst || null);
  },

  async createDistributor(input: DistributorInput): Promise<Distributor> {
    const currentUser = await authService.getCurrentUser();
    const effectiveOrgId = (input as any).organizationId || currentUser?.organizationId || "";

    try {
      const payload: Record<string, any> = {
        name: input.name.trim(),
        contactPerson: input.contactPerson.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        drugLicenseNo: input.dlNumber.trim(),
        gstin: input.gstin.trim(),
        territoryId: input.territoryId,
        creditLimit: 3000000,
        paymentTerms: "Net 30 Days",
      };
      if (currentUser?.role === "SUPER_ADMIN" && effectiveOrgId) {
        payload.organizationId = effectiveOrgId;
      }
      if (input.email) payload.email = input.email.trim();

      const res = await apiClient.post<any>("/distributors", payload);
      if (res && res.id) {
        const created = mapApiDistributor(res);
        distributorsState.unshift(created);
        return created;
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) {
        throw err;
      }
      console.warn("Real /distributors POST failed, falling back to local state:", err);
    }

    const territory = mockTerritories.find((t) => t.id === input.territoryId);
    const newDst: Distributor = {
      id: `dst_${Date.now()}`,
      organizationId: effectiveOrgId,
      name: input.name.trim(),
      contactPerson: input.contactPerson.trim(),
      phone: input.phone.trim(),
      email: input.email?.trim(),
      address: input.address.trim(),
      dlNumber: input.dlNumber.trim(),
      gstin: input.gstin.trim(),
      territoryId: input.territoryId,
      territoryName: territory?.name || "Madurai North",
      creditLimit: 3000000,
      paymentTerms: "Net 30 Days",
      isActive: true,
    };

    distributorsState.unshift(newDst);
    return Promise.resolve(newDst);
  },

  async updateDistributor(id: string, input: Partial<DistributorInput>): Promise<Distributor> {
    try {
      const res = await apiClient.put<any>(`/distributors/${id}`, input);
      if (res && res.id) {
        const updated = mapApiDistributor(res);
        const idx = distributorsState.findIndex((d) => d.id === id);
        if (idx !== -1) distributorsState[idx] = updated;
        return updated;
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) {
        throw err;
      }
      // fallback
    }

    const idx = distributorsState.findIndex((d) => d.id === id);
    if (idx === -1) {
      throw new Error(`Distributor with ID ${id} not found.`);
    }

    const territory = input.territoryId
      ? mockTerritories.find((t) => t.id === input.territoryId)
      : undefined;

    const updated: Distributor = {
      ...distributorsState[idx],
      ...input,
      territoryName: territory?.name || distributorsState[idx].territoryName,
    };

    distributorsState[idx] = updated;
    return Promise.resolve(updated);
  },

  async getDistributorHistory(id: string): Promise<CustomerHistoryItem[]> {
    const history: CustomerHistoryItem[] = [];

    try {
      const orders = await apiClient.get<any[]>("/orders", { params: { distributorId: id, limit: 15 } });
      if (Array.isArray(orders) && orders.length > 0) {
        orders.forEach((o) => {
          history.push({
            id: o.id,
            date: o.createdAt?.split("T")[0] || "2026-10-09",
            type: "ORDER",
            title: `Dispatched Order #${o.orderNumber} to ${o.customer?.name || "Chemist"}`,
            subtitle: `Booked by MR ${o.mr?.name || "Field Rep"}`,
            status: o.status,
            amount: Number(o.totalAmount) || 0,
            notes: `${o.items?.length || 1} product items fulfilled`,
          });
        });
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) throw err;
      // fallback
      const orders = mockOrders.filter((o) => o.distributorId === id);
      orders.forEach((o) => {
        history.push({
          id: o.id,
          date: o.orderDate,
          type: "ORDER",
          title: `Dispatched Order #${o.orderNumber} to ${o.pharmacyName}`,
          subtitle: `Booked by MR ${o.mrName || "Field Rep"}`,
          status: o.status,
          amount: o.totalAmount,
          notes: `${o.items?.length || 0} product items fulfilled`,
        });
      });
    }

    const dst = await this.getDistributorById(id);
    if (dst) {
      history.push({
        id: `reg_${id}`,
        date: "2026-01-05",
        type: "CREATION",
        title: "Wholesale Stockist Network Enrollment",
        subtitle: `GSTIN: ${dst.gstin} • DL: ${dst.dlNumber}`,
        status: "ACTIVE",
        notes: `Registered stockist for ${dst.territoryName}`,
      });
    }

    history.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return Promise.resolve(history);
  },

  async recordStockInward(input: StockInwardInput): Promise<any> {
    const status = input.status || (input.quantity > 10 ? "AVAILABLE" : input.quantity > 0 ? "LOW_STOCK" : "OUT_OF_STOCK");
    try {
      const payload: Record<string, any> = {
        productId: input.productId,
        customerType: "DISTRIBUTOR",
        distributorId: input.distributorId,
        mrId: input.mrId || "mr_001",
        status,
        quantity: Number(input.quantity),
      };
      if (input.batchNumber) payload.batchNumber = input.batchNumber;
      if (input.expiryDate) payload.expiryDate = input.expiryDate;
      if (input.notes) payload.notes = input.notes;

      const res = await apiClient.post<any>("/product-presence", payload);
      if (res && res.id) {
        return res;
      }
    } catch (err) {
      if (!isMockFallbackAllowed()) throw err;
      console.warn("Real POST /product-presence failed, using mock fallback:", err);
    }

    const dst = distributorsState.find((d) => d.id === input.distributorId);
    const prod = mockProducts.find((p) => p.id === input.productId);

    const currentUser = await authService.getCurrentUser();
    const newAudit = {
      id: `audit_${Date.now()}`,
      organizationId: dst?.organizationId || currentUser?.organizationId || "",
      pharmacyId: input.distributorId,
      pharmacyName: dst?.name || "Stockist Warehouse",
      territoryId: dst?.territoryId || "ter_001",
      territoryName: dst?.territoryName || "Central Territory",
      mrId: input.mrId || "mr_001",
      mrName: "Admin Operations",
      productId: input.productId,
      productName: prod?.name || "Pharmaceutical Formulation",
      status,
      quantity: Number(input.quantity),
      currentQuantity: Number(input.quantity),
      checkedAt: new Date().toISOString(),
      auditedAt: new Date().toISOString(),
      batchNumber: input.batchNumber,
      notes: input.notes,
    };
    mockProductPresence.unshift(newAudit as any);
    return Promise.resolve(newAudit);
  },

  async getDistributorStocks(distributorId: string): Promise<DistributorStocksResponse> {
    const res = await apiClient.get<any>(`/distributors/${distributorId}/stocks`);
    return res;
  },

  async analyzeSecondarySalesReport(
    distributorId: string,
    file: File,
    autoApply: boolean = false
  ): Promise<SecondarySalesAnalysisResponse> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await apiClient.post<any>(
      `/distributors/${distributorId}/secondary-sales/analyze${autoApply ? "?autoApply=true" : ""}`,
      formData,
      {
        timeout: 60000,
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
    return res;
  },

  async applySecondarySalesStocks(
    distributorId: string,
    payload: {
      fileName?: string;
      reportPeriod?: string;
      items: Array<{
        productId: string;
        closingStock: number;
        openingQty?: number | null;
        purchaseQty?: number | null;
        salesQty?: number | null;
        batchNumber?: string;
        expiryDate?: string;
        notes?: string;
      }>;
    }
  ): Promise<{
    success: boolean;
    distributorId: string;
    distributorName: string;
    updatedCount: number;
    skippedProductIds?: string[];
    syncedAt: string;
    stocks: any[];
  }> {
    const res = await apiClient.post<any>(
      `/distributors/${distributorId}/secondary-sales/apply`,
      payload,
      { timeout: 60000 }
    );
    return res;
  },
};
