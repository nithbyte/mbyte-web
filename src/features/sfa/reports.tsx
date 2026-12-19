"use client";

import React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Download, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sfaService } from "@/services/sfaService";
import { cn } from "@/lib/utils";
import {
  Column,
  DataTable,
  Panel,
  Pill,
  PctBar,
  QueryState,
  RangeFilter,
  StatTile,
  Tiles,
  dateLabel,
  dateTimeLabel,
  downloadCsv,
  rupee,
  timeLabel,
  todayIso,
  useRangeState,
  MemberSelect,
} from "./shared";
import { HEAT_COLORS } from "./DoctorHeatMap";

const DoctorHeatMap = dynamic(() => import("./DoctorHeatMap").then((m) => m.DoctorHeatMap), {
  ssr: false,
  loading: () => <div className="h-[380px] animate-pulse rounded-b-2xl bg-slate-100 dark:bg-slate-800/40" />,
});

const params = (r: { from: string; to: string; mrId: string }, extra?: object) => ({ from: r.from, to: r.to, mrId: r.mrId, ...extra });
const tierLabel = (t?: string | null) => (t ? t.replace("_PLUS", "+") : "—");

function CsvButton({ name, rows }: { name: string; rows: Record<string, unknown>[] }) {
  return (
    <Button size="sm" variant="outline" onClick={() => downloadCsv(name, rows)} disabled={!rows.length}>
      <Download className="mr-1.5 h-3.5 w-3.5" /> CSV
    </Button>
  );
}

function DoctorName({ id, name, isCore }: { id?: string | null; name: string; isCore?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      {id ? (
        <Link href={`/doctors/${id}`} className="font-semibold text-slate-900 hover:text-[#FF6B00] hover:underline dark:text-slate-100">
          {name}
        </Link>
      ) : (
        <span className="font-semibold">{name}</span>
      )}
      {isCore && <Star className="h-3 w-3 fill-amber-400 text-amber-500" aria-label="Core / VIP doctor" />}
    </span>
  );
}

// -----------------------------------------------------------------------------
// Doctor heat report
// -----------------------------------------------------------------------------

function heatCell(n: number, max: number) {
  if (!n) return "bg-slate-100 text-slate-400 dark:bg-slate-800/60";
  const r = n / Math.max(1, max);
  if (r > 0.75) return "bg-red-600 text-white";
  if (r > 0.5) return "bg-orange-500 text-white";
  if (r > 0.25) return "bg-amber-300 text-slate-900";
  return "bg-yellow-100 text-slate-800";
}

export function HeatReport() {
  const [range, setRange] = useRangeState(56);
  const q = useQuery({ queryKey: ["sfa", "heat", range], queryFn: () => sfaService.doctorHeatmap(params(range)) });
  const data = q.data;
  const maxWeek = data ? Math.max(1, ...data.doctors.flatMap((d: any) => d.weekly)) : 1;
  const maxGrid = data ? Math.max(1, ...data.timeGrid.flat()) : 1;
  const hours = Array.from({ length: 14 }, (_, i) => i + 7);
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {data && (
          <>
            <Tiles>
              <StatTile label="Doctors" value={data.summary.doctors} />
              <StatTile label="Calls made" value={data.summary.completedCalls} />
              <StatTile label="Hot (≥ target)" value={data.summary.hot} tone="bad" hint="Visited as often as planned" />
              <StatTile label="Warm" value={data.summary.warm} tone="warn" hint="Half way to target" />
              <StatTile label="Cool" value={data.summary.cool} hint="Visited, but rarely" />
              <StatTile label="Cold" value={data.summary.cold} tone={data.summary.cold ? "bad" : "good"} hint="Not visited at all" />
            </Tiles>
            <div className="grid gap-4 xl:grid-cols-5">
              <Panel title="Where the calls happen" description="Circle size = calls made, colour = coverage against visit frequency. Bold ring = core doctor." className="xl:col-span-3">
                <DoctorHeatMap doctors={data.doctors} />
                <div className="flex flex-wrap gap-3 px-4 py-2 text-[11px] text-slate-500">
                  {(["HOT", "WARM", "COOL", "COLD"] as const).map((h) => (
                    <span key={h} className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: HEAT_COLORS[h] }} />
                      {h.charAt(0) + h.slice(1).toLowerCase()}
                    </span>
                  ))}
                </div>
              </Panel>
              <Panel title="When the calls happen" description="Completed calls by day of week and hour (IST)." className="xl:col-span-2">
                <div className="overflow-x-auto p-3">
                  <table className="text-[10px]">
                    <thead>
                      <tr>
                        <th />
                        {hours.map((h) => (
                          <th key={h} className="px-0.5 font-medium text-slate-400">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.dayLabels.map((d: string, di: number) => (
                        <tr key={d}>
                          <th className="pr-1.5 text-right font-medium text-slate-500">{d}</th>
                          {hours.map((h) => {
                            const n = data.timeGrid[di][h];
                            return (
                              <td key={h} className="p-0.5">
                                <div title={`${d} ${h}:00 — ${n} call${n === 1 ? "" : "s"}`} className={cn("flex h-6 w-6 items-center justify-center rounded", heatCell(n, maxGrid))}>
                                  {n || ""}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>
            <Panel
              title="Doctor × week heat grid"
              description="Calls per doctor per week. Hottest doctors first."
              actions={<CsvButton name={`doctor-heat-${range.from}-${range.to}.csv`} rows={data.doctors.map((d: any) => ({ doctor: d.name, specialty: d.specialty, tier: d.tier, core: d.isCore, territory: d.territory, target: d.target, calls: d.completed, missed: d.missed, coverage: d.coverage, heat: d.heat, lastVisit: d.lastVisitAt }))} />}
            >
              <div className="max-h-[520px] overflow-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 z-[1] bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-[#1B2336]">
                    <tr>
                      <th className="px-3 py-2 text-left">Doctor</th>
                      {data.weeks.map((w: string) => (
                        <th key={w} className="px-1 py-2 text-center font-medium normal-case">
                          {dateLabel(w).slice(0, 6)}
                        </th>
                      ))}
                      <th className="px-3 py-2 text-right">Calls / target</th>
                      <th className="px-3 py-2 text-right">Coverage</th>
                      <th className="px-3 py-2 text-left">Last visit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.doctors.map((d: any) => (
                      <tr key={d.id} className="border-t border-slate-100 dark:border-white/5">
                        <td className="px-3 py-1.5">
                          <DoctorName id={d.id} name={d.name} isCore={d.isCore} />
                          <div className="text-[10px] text-slate-500">
                            {d.specialty} · Tier {tierLabel(d.tier)} · {d.place}
                          </div>
                        </td>
                        {d.weekly.map((n: number, i: number) => (
                          <td key={i} className="px-1 py-1.5">
                            <div className={cn("mx-auto flex h-7 w-9 items-center justify-center rounded text-[11px] font-semibold", heatCell(n, maxWeek))}>{n || ""}</div>
                          </td>
                        ))}
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {d.completed} / {d.target}
                        </td>
                        <td className="px-3 py-1.5">
                          <PctBar value={d.coverage} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-1.5 text-slate-500">{d.lastVisitAt ? `${dateLabel(d.lastVisitAt)} (${d.daysSinceLastVisit}d)` : "Never"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        )}
      </QueryState>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Missed doctor calls
// -----------------------------------------------------------------------------

export function MissedCallsReport() {
  const [range, setRange] = useRangeState(30);
  const q = useQuery({ queryKey: ["sfa", "missed", range], queryFn: () => sfaService.missedCalls(params(range)) });
  const d = q.data;
  const missedCols: Column<any>[] = [
    { key: "date", header: "Date", render: (r) => dateLabel(r.date), sortValue: (r) => r.date },
    { key: "mr", header: "Representative", render: (r) => r.mrName, sortValue: (r) => r.mrName },
    { key: "customer", header: "Customer", render: (r) => <DoctorName id={r.doctorId} name={r.customerName} isCore={r.isCore} />, sortValue: (r) => r.customerName },
    { key: "type", header: "Type", render: (r) => <span className="text-slate-500">{r.customerType === "PHARMACY" ? "Chemist" : r.customerType === "DISTRIBUTOR" ? "Stockist" : `${r.specialty ?? "Doctor"} · ${tierLabel(r.tier)}`}</span> },
    { key: "status", header: "Status", render: (r) => (r.status === "MISSED" ? <Pill tone="bad">Missed</Pill> : <Pill tone="warn">Not reported</Pill>) },
    { key: "res", header: "Rescheduled", render: (r) => (r.rescheduleCount ? `${r.rescheduleCount}× (from ${dateLabel(r.rescheduledFrom)})` : "—") },
    { key: "reason", header: "Reason", render: (r) => <span className="text-slate-500">{r.reason || "—"}</span> },
  ];
  const uncoveredCols: Column<any>[] = [
    { key: "name", header: "Doctor", render: (r) => <DoctorName id={r.doctorId} name={r.name} isCore={r.isCore} />, sortValue: (r) => r.name },
    { key: "spec", header: "Specialty", render: (r) => `${r.specialty} · ${tierLabel(r.tier)}` },
    { key: "terr", header: "Territory", render: (r) => r.territory || "—" },
    { key: "done", header: "Calls / target", align: "right", render: (r) => `${r.completed} / ${r.target}`, sortValue: (r) => r.completed },
    { key: "short", header: "Short by", align: "right", render: (r) => <span className="font-semibold text-rose-600">{r.shortBy}</span>, sortValue: (r) => r.shortBy },
  ];
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label="Missed calls" value={d.summary.missedCalls} tone={d.summary.missedCalls ? "bad" : "good"} />
              <StatTile label="Core doctor misses" value={d.summary.coreDoctorMisses} tone={d.summary.coreDoctorMisses ? "bad" : "good"} />
              <StatTile label="Below visit frequency" value={d.summary.doctorsBelowFrequency} tone={d.summary.doctorsBelowFrequency ? "warn" : "good"} />
              <StatTile label="Never visited" value={d.summary.neverVisited} tone={d.summary.neverVisited ? "bad" : "good"} />
              {d.byMr.slice(0, 2).map((m: any) => (
                <StatTile key={m.mrId} label={`Misses — ${m.mrName}`} value={m.count} tone="warn" />
              ))}
            </Tiles>
            <Panel title="Missed and unreported calls" description="Planned calls that were marked missed, or were still open after their date." actions={<CsvButton name={`missed-calls-${range.from}-${range.to}.csv`} rows={d.missed} />}>
              <DataTable rows={d.missed} columns={missedCols} rowKey={(r) => r.visitId} maxHeight="460px" empty="No missed calls in this period." />
            </Panel>
            <Panel title="Doctors below their visit frequency" description="Called on fewer times than their monthly visit frequency (pro-rated for the period)." actions={<CsvButton name={`doctors-below-frequency-${range.to}.csv`} rows={d.uncovered} />}>
              <DataTable rows={d.uncovered} columns={uncoveredCols} rowKey={(r) => r.doctorId} maxHeight="420px" empty="Every doctor got at least the planned number of calls." />
            </Panel>
          </>
        )}
      </QueryState>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Core / VIP doctors
// -----------------------------------------------------------------------------

export function CoreDoctorsReport() {
  const [range, setRange] = useRangeState(30);
  const q = useQuery({ queryKey: ["sfa", "core", range], queryFn: () => sfaService.coreDoctors(params(range)) });
  const d = q.data;
  const cols: Column<any>[] = [
    { key: "name", header: "Doctor", render: (r) => (<div><DoctorName id={r.id} name={r.name} isCore={r.isCore} /><div className="text-[10px] text-slate-500">{r.specialty} · Tier {tierLabel(r.tier)} · {r.territory}</div></div>), sortValue: (r) => r.name },
    { key: "status", header: "Status", render: (r) => (r.status === "ON_TRACK" ? <Pill tone="good">On track</Pill> : r.status === "BEHIND" ? <Pill tone="warn">Behind</Pill> : <Pill tone="bad">Not visited</Pill>) },
    { key: "calls", header: "Calls / target", align: "right", render: (r) => `${r.completed} / ${r.target}`, sortValue: (r) => r.completed },
    { key: "cov", header: "Coverage", align: "right", render: (r) => <PctBar value={r.coverage} />, sortValue: (r) => r.coverage },
    { key: "joint", header: "Joint", align: "right", render: (r) => r.jointCalls, sortValue: (r) => r.jointCalls },
    { key: "samples", header: "Samples", align: "right", render: (r) => r.samplesGiven, sortValue: (r) => r.samplesGiven },
    { key: "brands", header: "Brands detailed", render: (r) => (<span>{r.productsPromoted}/{r.taggedProducts}{r.taggedNotPromoted.length > 0 && <span className="block text-[10px] text-rose-600">Not detailed: {r.taggedNotPromoted.join(", ")}</span>}</span>) },
    { key: "by", header: "Visited by", render: (r) => <span className="text-slate-500">{r.visitedBy.join(", ") || "—"}</span> },
    { key: "last", header: "Last visit", render: (r) => (r.lastVisitAt ? `${dateLabel(r.lastVisitAt)} (${r.daysSinceLastVisit}d)` : "Never"), sortValue: (r) => r.daysSinceLastVisit ?? 9999 },
  ];
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label="Core / VIP / A-class" value={d.summary.doctors} />
              <StatTile label="On track" value={d.summary.onTrack} tone="good" />
              <StatTile label="Behind" value={d.summary.behind} tone={d.summary.behind ? "warn" : "good"} />
              <StatTile label="Not visited" value={d.summary.notVisited} tone={d.summary.notVisited ? "bad" : "good"} />
              <StatTile label="Calls made" value={d.summary.calls} />
            </Tiles>
            <Panel title="Core, VIP and special doctors" description="Doctors flagged Core / VIP, plus A+ and A tier. Mark a doctor as Core / VIP from the doctor form." actions={<CsvButton name={`core-doctors-${range.to}.csv`} rows={d.doctors.map((x: any) => ({ ...x, visitedBy: x.visitedBy.join("; "), taggedNotPromoted: x.taggedNotPromoted.join("; ") }))} />}>
              <DataTable rows={d.doctors} columns={cols} rowKey={(r) => r.id} maxHeight="560px" empty="No core, VIP or A-class doctors in your area yet." />
            </Panel>
          </>
        )}
      </QueryState>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Tour programme deviation
// -----------------------------------------------------------------------------

export function TourDeviationReport() {
  const [month, setMonth] = React.useState(todayIso().slice(0, 7));
  const [mrId, setMrId] = React.useState("ALL");
  const [open, setOpen] = React.useState<string | null>(null);
  const q = useQuery({ queryKey: ["sfa", "deviation", month, mrId], queryFn: () => sfaService.tourDeviation({ month, mrId }) });
  const d = q.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-white/10 dark:bg-[#161D2F]/60">
        <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
          Month
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </label>
        <MemberSelect value={mrId} onChange={setMrId} />
      </div>
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label="Adherence" value={`${d.summary.adherence}%`} tone={d.summary.adherence >= 80 ? "good" : d.summary.adherence >= 50 ? "warn" : "bad"} hint="Planned calls done on the planned day" />
              <StatTile label="Planned calls" value={d.summary.plannedCalls} />
              <StatTile label="Done as planned" value={d.summary.metAsPlanned} tone="good" />
              <StatTile label="Rescheduled" value={d.summary.rescheduled} tone="warn" />
              <StatTile label="Planned but missed" value={d.summary.missedPlanned} tone={d.summary.missedPlanned ? "bad" : "good"} />
              <StatTile label="Unplanned calls" value={d.summary.unplannedCalls} hint={`${d.summary.withoutPlan} without a tour plan`} />
            </Tiles>
            <Panel title={`Tour programme vs actual — ${month}`} description="Click a row to see each deviation.">
              {d.mrs.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-slate-500">No representatives in scope.</p>
              ) : (
                <div className="overflow-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-[#1B2336]">
                      <tr>
                        {["Representative", "Tour plan", "Planned", "As planned", "Rescheduled", "Missed", "Unplanned", "Adherence"].map((h, i) => (
                          <th key={h} className={cn("px-3 py-2", i > 1 ? "text-right" : "text-left")}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {d.mrs.map((m: any) => (
                        <React.Fragment key={m.mrId}>
                          <tr className="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/5" onClick={() => setOpen(open === m.mrId ? null : m.mrId)} aria-expanded={open === m.mrId}>
                            <td className="px-3 py-2 font-semibold">{open === m.mrId ? "▾" : "▸"} {m.mrName}</td>
                            <td className="px-3 py-2">{m.planStatus === "NO_PLAN" ? <Pill tone="bad">No plan</Pill> : m.planStatus === "APPROVED" ? <Pill tone="good">Approved</Pill> : <Pill tone="warn">{m.planStatus.toLowerCase()}</Pill>}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{m.plannedCalls}</td>
                            <td className="px-3 py-2 text-right tabular-nums text-emerald-600">{m.metAsPlanned}</td>
                            <td className="px-3 py-2 text-right tabular-nums text-amber-600">{m.rescheduled}</td>
                            <td className="px-3 py-2 text-right tabular-nums text-rose-600">{m.missedPlanned}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{m.unplannedCalls}</td>
                            <td className="px-3 py-2">{m.planStatus === "NO_PLAN" ? <span className="block text-right text-slate-400">—</span> : <PctBar value={m.adherence} goodAt={80} warnAt={50} />}</td>
                          </tr>
                          {open === m.mrId && (
                            <tr className="bg-slate-50/60 dark:bg-white/[0.02]">
                              <td colSpan={8} className="px-6 py-3">
                                {m.deviations.length === 0 ? (
                                  <p className="text-slate-500">{m.planStatus === "NO_PLAN" ? "No tour plan was submitted for this month — every call is unplanned." : "No deviations. Every planned call was made on the planned day."}</p>
                                ) : (
                                  <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                                    {m.deviations.map((x: any, i: number) => (
                                      <li key={i} className="flex items-center gap-2">
                                        <span className="w-20 shrink-0 text-slate-500">{dateLabel(x.date).slice(0, 6)}</span>
                                        {x.type === "MISSED" ? <Pill tone="bad">Missed</Pill> : x.type === "RESCHEDULED" ? <Pill tone="warn">Moved</Pill> : <Pill tone="info">Unplanned</Pill>}
                                        <span className="truncate">{x.customer}{x.actualDate ? ` → ${dateLabel(x.actualDate).slice(0, 6)}` : ""}</span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </>
        )}
      </QueryState>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Call analysis: doctor / chemist / stockist / hospital
// -----------------------------------------------------------------------------

export function CallAnalysisReport({ customerType = "DOCTOR" }: { customerType?: "DOCTOR" | "PHARMACY" | "DISTRIBUTOR" }) {
  const [range, setRange] = useRangeState(30);
  const q = useQuery({ queryKey: ["sfa", "calls", customerType, range], queryFn: () => sfaService.callAnalysis(params(range, { customerType })) });
  const d = q.data;
  const isDoctor = customerType === "DOCTOR";
  const noun = isDoctor ? "doctor" : customerType === "PHARMACY" ? "chemist" : "stockist";
  const cols: Column<any>[] = [
    { key: "mr", header: "Representative", render: (r) => (<div><div className="font-semibold">{r.mrName}</div><div className="text-[10px] text-slate-500">{r.headquarters}</div></div>), sortValue: (r) => r.mrName },
    { key: "calls", header: "Calls / planned", align: "right", render: (r) => `${r.calls} / ${r.planned}`, sortValue: (r) => r.calls },
    { key: "avg", header: "Call average", align: "right", render: (r) => <PctBar value={r.callAverage} />, sortValue: (r) => r.callAverage },
    { key: "missed", header: "Missed", align: "right", render: (r) => r.missed, sortValue: (r) => r.missed },
    { key: "cust", header: `Unique ${noun}s`, align: "right", render: (r) => r.uniqueCustomers, sortValue: (r) => r.uniqueCustomers },
    { key: "perday", header: "Calls/day", align: "right", render: (r) => r.callsPerDay, sortValue: (r) => r.callsPerDay },
    { key: "dur", header: "Avg min", align: "right", render: (r) => r.avgDurationMin, sortValue: (r) => r.avgDurationMin },
    { key: "geo", header: "GPS verified", align: "right", render: (r) => `${r.geoVerifiedPct}%`, sortValue: (r) => r.geoVerifiedPct },
    ...(isDoctor
      ? [
          { key: "core", header: "Core calls", align: "right" as const, render: (r: any) => r.coreCalls, sortValue: (r: any) => r.coreCalls },
          { key: "hosp", header: "Hospital calls", align: "right" as const, render: (r: any) => r.hospitalCalls, sortValue: (r: any) => r.hospitalCalls },
          { key: "samples", header: "Samples", align: "right" as const, render: (r: any) => r.samples, sortValue: (r: any) => r.samples },
          { key: "joint", header: "Joint", align: "right" as const, render: (r: any) => r.jointCalls, sortValue: (r: any) => r.jointCalls },
        ]
      : [
          { key: "orders", header: "POB orders", align: "right" as const, render: (r: any) => r.orders, sortValue: (r: any) => r.orders },
          { key: "pob", header: "POB value", align: "right" as const, render: (r: any) => rupee(r.pobAmount), sortValue: (r: any) => r.pobAmount },
        ]),
  ];
  const maxTrend = d ? Math.max(1, ...d.trend.map((t: any) => t.calls)) : 1;
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label={`${noun} calls`} value={d.summary.calls} hint={`of ${d.summary.planned} planned`} />
              <StatTile label="Call average" value={`${d.summary.callAverage}%`} tone={d.summary.callAverage >= 85 ? "good" : d.summary.callAverage >= 60 ? "warn" : "bad"} />
              <StatTile label="Missed" value={d.summary.missed} tone={d.summary.missed ? "warn" : "good"} />
              <StatTile label={`Unique ${noun}s`} value={d.summary.uniqueCustomers} />
              {isDoctor ? (
                <>
                  <StatTile label="Hospital calls" value={d.summary.hospitalCalls} />
                  <StatTile label="Samples given" value={d.summary.samples} />
                </>
              ) : (
                <>
                  <StatTile label="POB orders" value={d.summary.orders} />
                  <StatTile label="POB value" value={rupee(d.summary.pobAmount)} tone="brand" />
                </>
              )}
            </Tiles>
            <div className="grid gap-4 lg:grid-cols-3">
              <Panel title="Daily trend" description={`Completed ${noun} calls per day`} className="lg:col-span-2">
                <div className="flex h-40 items-end gap-[2px] px-4 pb-2 pt-4" role="img" aria-label="Calls per day">
                  {d.trend.map((t: any) => (
                    <div key={t.date} className="group relative flex-1">
                      <div className="w-full rounded-t bg-[#FF6B00]/80 group-hover:bg-[#FF6B00]" style={{ height: `${(t.calls / maxTrend) * 128}px` }} title={`${dateLabel(t.date)}: ${t.calls}`} />
                    </div>
                  ))}
                </div>
                <div className="flex justify-between px-4 pb-3 text-[10px] text-slate-400">
                  <span>{dateLabel(range.from)}</span>
                  <span>{dateLabel(range.to)}</span>
                </div>
              </Panel>
              <Panel title={isDoctor ? "By specialty, tier and setting" : "Breakdown"}>
                {isDoctor ? (
                  <div className="space-y-3 p-4 text-xs">
                    {[
                      ["Specialty", d.bySpecialty],
                      ["Tier", d.byTier.map((x: any) => ({ ...x, label: `Tier ${tierLabel(x.label)}` }))],
                      ["Setting", d.byPracticeType.map((x: any) => ({ ...x, label: x.label === "CLINIC" ? "Clinic" : x.label === "HOSPITAL" ? "Hospital" : "Nursing home" }))],
                    ].map(([title, list]: any) => (
                      <div key={title}>
                        <div className="mb-1 text-[11px] font-semibold uppercase text-slate-500">{title}</div>
                        {list.length === 0 ? <div className="text-slate-400">—</div> : list.map((x: any) => (
                          <div key={x.label} className="flex justify-between border-b border-slate-100 py-0.5 dark:border-white/5"><span>{x.label}</span><span className="tabular-nums font-semibold">{x.count}</span></div>
                        ))}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="p-4 text-xs text-slate-500">POB (personal order booking) is counted from orders booked during these calls.</p>
                )}
              </Panel>
            </div>
            <Panel title={`${noun.charAt(0).toUpperCase() + noun.slice(1)} call analysis by representative`} actions={<CsvButton name={`${noun}-calls-${range.from}-${range.to}.csv`} rows={d.mrs} />}>
              <DataTable rows={d.mrs} columns={cols} rowKey={(r) => r.mrId} />
            </Panel>
          </>
        )}
      </QueryState>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Product promotion & doctor-wise products
// -----------------------------------------------------------------------------

export function ProductPromotionReport() {
  const [range, setRange] = useRangeState(30);
  const q = useQuery({ queryKey: ["sfa", "promotion", range], queryFn: () => sfaService.productPromotion(params(range)) });
  const d = q.data;
  const cols: Column<any>[] = [
    { key: "name", header: "Brand", render: (r) => (<div><div className="font-semibold">{r.name}{!r.isActive && <span className="ml-1 text-[10px] text-slate-400">(inactive)</span>}</div><div className="text-[10px] text-slate-500">{r.genericName} · {r.category || "—"}</div></div>), sortValue: (r) => r.name },
    { key: "details", header: "Times detailed", align: "right", render: (r) => r.details, sortValue: (r) => r.details },
    { key: "docs", header: "Doctors reached", align: "right", render: (r) => r.doctorsReached, sortValue: (r) => r.doctorsReached },
    { key: "mrs", header: "MRs promoting", align: "right", render: (r) => r.mrsPromoting, sortValue: (r) => r.mrsPromoting },
    { key: "samples", header: "Samples", align: "right", render: (r) => r.samples, sortValue: (r) => r.samples },
    { key: "tagged", header: "Tagged doctors reached", align: "right", render: (r) => `${r.taggedDoctorsReached} / ${r.taggedDoctors}`, sortValue: (r) => r.taggedDoctors },
    { key: "cov", header: "Tag coverage", align: "right", render: (r) => (r.taggedDoctors ? <PctBar value={r.tagCoverage} /> : <span className="text-slate-400">no tags</span>), sortValue: (r) => r.tagCoverage },
  ];
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label="Brands" value={d.summary.products} />
              <StatTile label="Brands detailed" value={d.summary.promotedProducts} />
              <StatTile label="Detailings" value={d.summary.details} />
              <StatTile label="Samples given" value={d.summary.samples} />
            </Tiles>
            <Panel title="Product promotion" description="How often each brand was detailed and whether it reached the doctors it is tagged to." actions={<CsvButton name={`product-promotion-${range.from}-${range.to}.csv`} rows={d.products} />}>
              <DataTable rows={d.products} columns={cols} rowKey={(r) => r.productId} />
            </Panel>
          </>
        )}
      </QueryState>
    </div>
  );
}

export function DoctorProductsReport() {
  const [range, setRange] = useRangeState(90);
  const q = useQuery({ queryKey: ["sfa", "doctor-products", range], queryFn: () => sfaService.doctorProducts(params(range)) });
  const d = q.data;
  const cols: Column<any>[] = [
    { key: "name", header: "Doctor", render: (r) => (<div><DoctorName id={r.doctorId} name={r.name} isCore={r.isCore} /><div className="text-[10px] text-slate-500">{r.specialty} · Tier {tierLabel(r.tier)}</div></div>), sortValue: (r) => r.name },
    {
      key: "tagged",
      header: "Tagged brands (times detailed)",
      render: (r) =>
        r.tagged.length === 0 ? (
          <span className="text-slate-400">No tags — <Link className="text-[#FF6B00] hover:underline" href={`/doctors/${r.doctorId}`}>tag brands</Link></span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {r.tagged.map((t: any) => (
              <Pill key={t.productId} tone={t.details ? "good" : "bad"}>
                {t.name} · {t.details}
              </Pill>
            ))}
          </div>
        ),
    },
    { key: "cov", header: "Covered", align: "right", render: (r) => (r.tagged.length ? <PctBar value={r.tagCoverage} /> : "—"), sortValue: (r) => r.tagCoverage },
    { key: "other", header: "Also detailed (untagged)", render: (r) => <span className="text-slate-500">{r.untaggedPromoted.map((u: any) => `${u.name} (${u.details})`).join(", ") || "—"}</span> },
  ];
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label="Doctors" value={d.summary.doctors} />
              <StatTile label="Without tagged brands" value={d.summary.withoutTags} tone={d.summary.withoutTags ? "warn" : "good"} />
              <StatTile label="Avg. tag coverage" value={`${d.summary.averageTagCoverage}%`} />
            </Tiles>
            <Panel title="Doctor-wise products" description="Green = tagged brand detailed at least once in the period; red = tagged but never detailed." actions={<CsvButton name={`doctor-wise-products-${range.to}.csv`} rows={d.doctors.map((x: any) => ({ doctor: x.name, specialty: x.specialty, tagged: x.tagged.map((t: any) => `${t.name}:${t.details}`).join("; "), coverage: x.tagCoverage, untagged: x.untaggedPromoted.map((u: any) => `${u.name}:${u.details}`).join("; ") }))} />}>
              <DataTable rows={d.doctors} columns={cols} rowKey={(r) => r.doctorId} maxHeight="600px" />
            </Panel>
          </>
        )}
      </QueryState>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Joint working
// -----------------------------------------------------------------------------

export function JointWorkingReport() {
  const [range, setRange] = useRangeState(30);
  const q = useQuery({ queryKey: ["sfa", "joint", range], queryFn: () => sfaService.jointWorking(params(range)) });
  const d = q.data;
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label="Joint calls" value={d.summary.jointCalls} />
              <StatTile label="Managers in field" value={d.summary.managers} />
              <StatTile label="MRs coached" value={d.summary.mrsCovered} tone="good" />
              <StatTile label="MRs without joint work" value={d.summary.mrsWithoutJointWork} tone={d.summary.mrsWithoutJointWork ? "warn" : "good"} />
            </Tiles>
            <div className="grid gap-4 lg:grid-cols-2">
              {d.managers.length === 0 && <p className="text-sm text-slate-500">No joint working recorded in this period.</p>}
              {d.managers.map((m: any) => (
                <Panel key={m.managerId} title={m.managerName} description={`${m.jointCalls} joint calls on ${m.jointDays} days · ${m.mrsCovered} MRs · avg rating ${m.avgRating ?? "—"} / 5 · feedback on ${m.feedbackGiven} calls`}>
                  <DataTable
                    rows={m.perMr}
                    rowKey={(r: any) => r.mrId}
                    columns={[
                      { key: "mr", header: "Representative", render: (r: any) => r.mrName },
                      { key: "calls", header: "Joint calls", align: "right", render: (r: any) => r.jointCalls, sortValue: (r: any) => r.jointCalls },
                      { key: "days", header: "Days", align: "right", render: (r: any) => r.jointDays, sortValue: (r: any) => r.jointDays },
                      { key: "rating", header: "Avg rating", align: "right", render: (r: any) => (r.avgRating ? `${r.avgRating} / 5` : "—"), sortValue: (r: any) => r.avgRating ?? 0 },
                    ]}
                  />
                </Panel>
              ))}
            </div>
            {d.noJointWorking.length > 0 && (
              <Panel title="No joint working yet" description="Plan a joint working day with these representatives.">
                <div className="flex flex-wrap gap-1.5 p-4">
                  {d.noJointWorking.map((m: any) => (
                    <Pill key={m.mrId} tone="warn">{m.mrName}</Pill>
                  ))}
                </div>
              </Panel>
            )}
          </>
        )}
      </QueryState>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Samples & gifts by doctor
// -----------------------------------------------------------------------------

export function SamplesByDoctorReport() {
  const [range, setRange] = useRangeState(30);
  const q = useQuery({ queryKey: ["sfa", "samples", range], queryFn: () => sfaService.samplesByDoctor(params(range)) });
  const d = q.data;
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label="Doctors given samples" value={d.summary.doctors} />
              <StatTile label="Units given" value={d.summary.totalQty} />
              <StatTile label="Signed for by doctor" value={`${d.summary.acknowledgementRate}%`} tone={d.summary.acknowledgementRate >= 80 ? "good" : "warn"} hint="Visits with a doctor acknowledgement" />
            </Tiles>
            <Panel title="Doctor samples & gifts" actions={<CsvButton name={`doctor-samples-${range.from}-${range.to}.csv`} rows={d.doctors.map((x: any) => ({ doctor: x.name, specialty: x.specialty, units: x.totalQty, visits: x.visits, acknowledged: x.acknowledgedVisits, products: x.products.map((p: any) => `${p.name}:${p.qty}`).join("; ") }))} />}>
              <DataTable
                rows={d.doctors}
                rowKey={(r: any) => r.doctorId}
                maxHeight="600px"
                empty="No samples or gifts were given in this period."
                columns={[
                  { key: "doc", header: "Doctor", render: (r: any) => (<div><DoctorName id={r.doctorId} name={r.name} isCore={r.isCore} /><div className="text-[10px] text-slate-500">{r.specialty}</div></div>), sortValue: (r: any) => r.name },
                  { key: "qty", header: "Units", align: "right", render: (r: any) => r.totalQty, sortValue: (r: any) => r.totalQty },
                  { key: "visits", header: "Visits", align: "right", render: (r: any) => r.visits, sortValue: (r: any) => r.visits },
                  { key: "ack", header: "Signed", align: "right", render: (r: any) => `${r.acknowledgedVisits}/${r.visits}` },
                  { key: "products", header: "Products", render: (r: any) => <span className="text-slate-500">{r.products.map((p: any) => `${p.name} × ${p.qty}`).join(", ")}</span> },
                ]}
              />
            </Panel>
          </>
        )}
      </QueryState>
    </div>
  );
}

// -----------------------------------------------------------------------------
// DCR integrity
// -----------------------------------------------------------------------------

const FLAG_LABEL: Record<string, string> = {
  NOT_AT_LOCATION: "Not at location",
  EXCEPTION_PENDING: "Exception pending",
  POOR_GPS: "Poor GPS",
  VERY_SHORT: "Very short call",
  NO_TIMESTAMPS: "No check-in/out",
  OVERLAPPING: "Overlapping calls",
};

export function DcrIntegrityReport() {
  const [range, setRange] = useRangeState(30);
  const q = useQuery({ queryKey: ["sfa", "integrity", range], queryFn: () => sfaService.dcrIntegrity(params(range)) });
  const d = q.data;
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label="Integrity score" value={`${d.summary.integrityScore}%`} tone={d.summary.integrityScore >= 95 ? "good" : d.summary.integrityScore >= 85 ? "warn" : "bad"} />
              <StatTile label="Calls checked" value={d.summary.calls} />
              <StatTile label="Flagged calls" value={d.summary.flaggedCalls} tone={d.summary.flaggedCalls ? "warn" : "good"} />
              <StatTile label="High severity" value={d.summary.high} tone={d.summary.high ? "bad" : "good"} />
            </Tiles>
            <p className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
              {d.rules.geofence} Calls shorter than {d.rules.shortCallSeconds / 60} minutes, overlapping calls and calls without check-in / check-out times are flagged for review before you approve DCRs.
            </p>
            <div className="grid gap-4 lg:grid-cols-3">
              <Panel title="Score by representative">
                <DataTable
                  rows={d.mrs}
                  rowKey={(r: any) => r.mrId}
                  columns={[
                    { key: "mr", header: "Representative", render: (r: any) => r.mrName },
                    { key: "calls", header: "Calls", align: "right", render: (r: any) => r.calls },
                    { key: "flag", header: "Flagged", align: "right", render: (r: any) => r.flagged, sortValue: (r: any) => r.flagged },
                    { key: "score", header: "Score", align: "right", render: (r: any) => <PctBar value={r.integrityScore} goodAt={95} warnAt={85} />, sortValue: (r: any) => r.integrityScore },
                  ]}
                />
              </Panel>
              <Panel title="Flagged calls" className="lg:col-span-2" actions={<CsvButton name={`dcr-integrity-${range.from}-${range.to}.csv`} rows={d.flags} />}>
                <DataTable
                  rows={d.flags}
                  rowKey={(r: any, i) => `${r.visitId}-${r.type}-${i}`}
                  maxHeight="520px"
                  empty="No suspicious calls found. 👍"
                  columns={[
                    { key: "date", header: "Date", render: (r: any) => dateLabel(r.date), sortValue: (r: any) => r.date },
                    { key: "mr", header: "Representative", render: (r: any) => r.mrName, sortValue: (r: any) => r.mrName },
                    { key: "cust", header: "Customer", render: (r: any) => r.customer },
                    { key: "type", header: "Flag", render: (r: any) => <Pill tone={r.severity === "HIGH" ? "bad" : r.severity === "MEDIUM" ? "warn" : "neutral"}>{FLAG_LABEL[r.type] || r.type}</Pill> },
                    { key: "detail", header: "Detail", render: (r: any) => <span className="text-slate-500">{r.detail}</span> },
                  ]}
                />
              </Panel>
            </div>
          </>
        )}
      </QueryState>
    </div>
  );
}

// -----------------------------------------------------------------------------
// MR activity
// -----------------------------------------------------------------------------

export function MrActivityReport() {
  const [range, setRange] = useRangeState(7);
  const q = useQuery({ queryKey: ["sfa", "activity", range], queryFn: () => sfaService.mrActivity(params(range)) });
  const d = q.data;
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label="Field days" value={d.summary.days} />
              <StatTile label="Doctor calls" value={d.summary.doctorCalls} />
              <StatTile label="Chemist calls" value={d.summary.chemistCalls} />
              <StatTile label="Stockist calls" value={d.summary.stockistCalls} />
              <StatTile label="POB" value={rupee(d.summary.pobAmount)} tone="brand" />
              <StatTile label="Distance" value={`${d.summary.km} km`} hint="Calculated from call locations" />
            </Tiles>
            <Panel title="Day-wise activity" actions={<CsvButton name={`mr-activity-${range.from}-${range.to}.csv`} rows={d.days} />}>
              <DataTable
                rows={d.days}
                rowKey={(r: any) => `${r.mrId}-${r.date}`}
                maxHeight="620px"
                columns={[
                  { key: "date", header: "Date", render: (r: any) => dateLabel(r.date), sortValue: (r: any) => r.date },
                  { key: "mr", header: "Representative", render: (r: any) => r.mrName, sortValue: (r: any) => r.mrName },
                  { key: "att", header: "Punch in / out", render: (r: any) => (r.punchIn ? `${timeLabel(r.punchIn)} – ${r.punchOut ? timeLabel(r.punchOut) : "…"}` : <span className="text-slate-400">No punch-in</span>) },
                  { key: "calls", header: "Dr / Chem / Stk", align: "right", render: (r: any) => `${r.doctorCalls} / ${r.chemistCalls} / ${r.stockistCalls}` },
                  { key: "plan", header: "Planned", align: "right", render: (r: any) => r.planned },
                  { key: "missed", header: "Missed", align: "right", render: (r: any) => (r.missed ? <span className="text-rose-600">{r.missed}</span> : 0) },
                  { key: "first", header: "First – last call", render: (r: any) => (r.firstCall ? `${timeLabel(r.firstCall)} – ${timeLabel(r.lastCall)}` : "—") },
                  { key: "samples", header: "Samples", align: "right", render: (r: any) => r.samples },
                  { key: "pob", header: "POB", align: "right", render: (r: any) => rupee(r.pobAmount), sortValue: (r: any) => r.pobAmount },
                  { key: "km", header: "Km", align: "right", render: (r: any) => r.km, sortValue: (r: any) => r.km },
                ]}
              />
            </Panel>
          </>
        )}
      </QueryState>
    </div>
  );
}

export { dateTimeLabel };
