"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { ClipboardList, Download, Eye, Search } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { monthlyReportService, MonthlyReport } from "@/services/monthlyReportService";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function Section({ title, rows }: { title: string; rows: Array<[string, React.ReactNode]> }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">{title}</div>
      <dl className="space-y-1 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-semibold text-foreground text-right">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function MonthlyReportsPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState<number | "ALL">(now.getMonth() + 1);
  const [search, setSearch] = useState("");
  const [reports, setReports] = useState<MonthlyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MonthlyReport | null>(null);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await monthlyReportService.list({ year, month: month === "ALL" ? undefined : month });
      setReports(Array.isArray(items) ? items : []);
    } catch (err: any) {
      setError(err?.message || "Could not load monthly reports");
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    load();
  }, [load]);

  const shown = reports.filter((r) => {
    const q = search.trim().toLowerCase();
    return !q || [r.mrName, r.employeeCode, r.territory].some((v) => (v || "").toLowerCase().includes(q));
  });

  const download = async (r: MonthlyReport) => {
    setDownloading(true);
    try {
      await monthlyReportService.downloadExcel(r);
    } catch (err: any) {
      setError(err?.message || "Download failed");
    } finally {
      setDownloading(false);
    }
  };

  const s = selected?.summary;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monthly Reports"
        description="Month-end reports sent by MRs: attendance, visits, tour plan adherence, DCRs, sales, collections, samples and expenses."
      />

      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="flex gap-3">
            <select
              aria-label="Year"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="h-9 px-3 rounded-md border border-input bg-background text-sm"
            >
              {[now.getFullYear() - 1, now.getFullYear()].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <select
              aria-label="Month"
              value={month}
              onChange={(e) => setMonth(e.target.value === "ALL" ? "ALL" : Number(e.target.value))}
              className="h-9 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="ALL">All months</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>{m}</option>
              ))}
            </select>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search MR, code, territory..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-9" />
          </div>
        </div>
      </Card>

      {error && (
        <div role="alert" className="p-3 rounded-md border border-rose-200 bg-rose-50 text-sm text-rose-800 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-200">
          {error}
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex justify-between">
            <span>Reports received</span>
            <span className="text-xs font-normal text-muted-foreground">{shown.length} reports</span>
          </CardTitle>
          <CardDescription>MRs send these from the mobile app (Tour Plan → Send Monthly Report). Re-sending replaces the report and raises the version.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Medical Representative</TableHead>
                <TableHead>Month</TableHead>
                <TableHead>Visits done</TableHead>
                <TableHead>Orders</TableHead>
                <TableHead>Collections</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Sent</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">Loading monthly reports...</TableCell>
                </TableRow>
              ) : shown.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-12">
                    <EmptyState icon={ClipboardList} title="No monthly reports" description="No MR has sent a report for the selected period yet." />
                  </TableCell>
                </TableRow>
              ) : (
                shown.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div className="text-sm font-semibold">{r.mrName}</div>
                      <div className="text-xs text-muted-foreground">{[r.employeeCode, r.territory].filter(Boolean).join(" • ")}</div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{r.period}</div>
                      <div className="text-xs text-muted-foreground">Version {r.version}</div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {r.summary.visits.completed} / {r.summary.visits.scheduled}
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatCurrency(r.summary.orders.value)}
                      <div className="text-xs text-muted-foreground">{r.summary.orders.count} orders</div>
                    </TableCell>
                    <TableCell className="text-sm">{formatCurrency(r.summary.collections.amount)}</TableCell>
                    <TableCell>
                      <Badge variant={r.summary.target.achievementPct >= 100 ? "success" : r.summary.target.achievementPct >= 70 ? "warning" : "secondary"}>
                        {r.summary.target.achievementPct}%
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(r.submittedAt).toLocaleString("en-IN")}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setSelected(r)}>
                          <Eye className="h-3.5 w-3.5" /> View
                        </Button>
                        <Button variant="ghost" size="sm" className="h-8 gap-1.5" onClick={() => download(r)} disabled={downloading} aria-label={`Download ${r.mrName} ${r.period} as Excel`}>
                          <Download className="h-3.5 w-3.5" /> Excel
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal isOpen={!!selected} onClose={() => setSelected(null)} title={selected ? `${selected.mrName}: ${selected.period}` : ""} maxWidth="2xl">
        {selected && s && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {[selected.employeeCode, selected.territory].filter(Boolean).join(" • ")} • Version {selected.version} • Sent{" "}
                {new Date(selected.submittedAt).toLocaleString("en-IN")}
              </span>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => download(selected)} disabled={downloading}>
                <Download className="h-3.5 w-3.5" /> Download Excel
              </Button>
            </div>

            {selected.remarks && (
              <div className="p-3 rounded-md border border-sky-200 bg-sky-50 text-xs text-sky-900 dark:bg-sky-950/30 dark:border-sky-900 dark:text-sky-200">
                <strong>Remarks from MR:</strong> {selected.remarks}
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {[
                ["Visits done", `${s.visits.completed} / ${s.visits.scheduled}`],
                ["Order value", formatCurrency(s.orders.value)],
                ["Collections", formatCurrency(s.collections.amount)],
                ["Target achieved", `${s.target.achievementPct}%`],
              ].map(([k, v]) => (
                <div key={k} className="p-3 rounded-lg border bg-muted/30 text-center">
                  <div className="text-lg font-black text-foreground">{v}</div>
                  <div className="text-[11px] font-semibold uppercase text-muted-foreground">{k}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Section
                title="Attendance"
                rows={[
                  ["Days worked", s.attendance.daysWorked],
                  ["Late / half days", `${s.attendance.late} / ${s.attendance.halfDays}`],
                  ["On duty", s.attendance.onDuty],
                  ["Leave / absent", `${s.attendance.leave} / ${s.attendance.absent}`],
                  ["Work hours", s.attendance.totalWorkHours],
                ]}
              />
              <Section
                title="Tour plan"
                rows={
                  s.tourPlan
                    ? [
                        ["Status", `${s.tourPlan.status} (v${s.tourPlan.version})`],
                        ["Field / leave days", `${s.tourPlan.fieldDays} / ${s.tourPlan.leaveDays}`],
                        ["Planned calls done", `${s.tourPlan.completedPlannedCalls} of ${s.tourPlan.plannedCalls}`],
                        ["Adherence", `${s.tourPlan.adherencePct}%`],
                      ]
                    : [["Status", "No tour plan for this month"]]
                }
              />
              <Section
                title="Visits"
                rows={[
                  ["Doctors (done / scheduled)", `${s.visits.doctor.completed} / ${s.visits.doctor.total}`],
                  ["Chemists (done / scheduled)", `${s.visits.chemist.completed} / ${s.visits.chemist.total}`],
                  ["Stockists (done / scheduled)", `${s.visits.stockist.completed} / ${s.visits.stockist.total}`],
                  ["Different doctors / chemists", `${s.visits.uniqueDoctorsVisited} / ${s.visits.uniqueChemistsVisited}`],
                  ["Missed / cancelled", `${s.visits.missed} / ${s.visits.cancelled}`],
                  ["Completion", `${s.visits.completionPct}%`],
                ]}
              />
              <Section
                title="Daily call reports"
                rows={[
                  ["Total", s.dcr.total],
                  ["Approved", s.dcr.approved],
                  ["Awaiting review", s.dcr.submitted],
                  ["Rejected / open", `${s.dcr.rejected} / ${s.dcr.draft}`],
                ]}
              />
              <Section
                title="Sales & collections"
                rows={[
                  ["Orders booked", `${s.orders.count} (${s.orders.delivered} delivered)`],
                  ["Order value", formatCurrency(s.orders.value)],
                  ["Monthly target", formatCurrency(s.target.amount)],
                  ["Receipts", `${s.collections.count} • ${formatCurrency(s.collections.amount)}`],
                  ["Bounced", `${s.collections.bouncedCount} • ${formatCurrency(s.collections.bouncedAmount)}`],
                ]}
              />
              <Section
                title="Samples, presence & expenses"
                rows={[
                  ["Samples given", `${s.samples.units} units to ${s.samples.doctors} doctors`],
                  ["Product presence checks", `${s.productPresence.checks} (${s.productPresence.outOfStock} out of stock)`],
                  ["Expense claims", `${s.expenses.claims} • ${formatCurrency(s.expenses.claimed)}`],
                  ["Approved / pending", `${formatCurrency(s.expenses.approved)} / ${formatCurrency(s.expenses.pending)}`],
                ]}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
