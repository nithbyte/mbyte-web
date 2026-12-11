import { apiClient } from "../lib/api-client";

export interface MonthlyReportSummary {
  attendance: { daysWorked: number; present: number; late: number; halfDays: number; onDuty: number; leave: number; absent: number; totalWorkHours: number };
  tourPlan: { status: string; version: number; fieldDays: number; leaveDays: number; plannedCalls: number; completedPlannedCalls: number; adherencePct: number } | null;
  visits: {
    scheduled: number; completed: number; missed: number; cancelled: number; completionPct: number;
    doctor: { total: number; completed: number }; chemist: { total: number; completed: number }; stockist: { total: number; completed: number };
    uniqueDoctorsVisited: number; uniqueChemistsVisited: number;
  };
  dcr: { total: number; submitted: number; approved: number; rejected: number; draft: number };
  orders: { count: number; value: number; delivered: number; cancelled: number };
  collections: { count: number; amount: number; bouncedCount: number; bouncedAmount: number };
  samples: { units: number; doctors: number };
  expenses: { claims: number; claimed: number; approved: number; pending: number };
  productPresence: { checks: number; outOfStock: number };
  target: { amount: number; achieved: number; achievementPct: number };
}

export interface MonthlyReport {
  id: string;
  mrId: string;
  mrName: string;
  employeeCode: string | null;
  territory: string | null;
  year: number;
  month: number;
  period: string;
  version: number;
  remarks: string | null;
  submittedAt: string;
  summary: MonthlyReportSummary;
}

export const monthlyReportService = {
  list(params: { year?: number; month?: number; mrId?: string }): Promise<MonthlyReport[]> {
    return apiClient.get<MonthlyReport[]>("/monthly-reports", { params });
  },
  get(id: string): Promise<MonthlyReport> {
    return apiClient.get<MonthlyReport>(`/monthly-reports/${id}`);
  },
  async downloadExcel(report: MonthlyReport) {
    const res = await apiClient.axios.get(`/monthly-reports/${report.id}/export`, { responseType: "blob" });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `Monthly_Report_${report.mrName.replace(/[^A-Za-z0-9]+/g, "_")}_${report.year}-${String(report.month).padStart(2, "0")}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
