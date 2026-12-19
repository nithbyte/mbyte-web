"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Loader2 } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export const IST = "Asia/Kolkata";

export function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(new Date());
}

export function shiftIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function monthBounds(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

export const rupee = (n: number | null | undefined) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 0 })}`;

export const dateLabel = (iso?: string | null) =>
  iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export const timeLabel = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("en-IN", { timeZone: IST, hour: "2-digit", minute: "2-digit" }) : "—";

export const dateTimeLabel = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { timeZone: IST, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

export interface TeamMember {
  id: string;
  name: string;
  level: number;
  designation: string;
  employeeCode: string;
  headquarters: string;
  managerId: string | null;
  baseLatitude: number | null;
  baseLongitude: number | null;
}

/** Everyone the signed-in user can see (admins: all; managers: their team). */
export function useTeamMembers() {
  return useQuery<TeamMember[]>({
    queryKey: ["sfa", "team-members"],
    staleTime: 60_000,
    queryFn: async () => {
      // The API pages at 100; walk the pages so large field forces are complete.
      const list: any[] = [];
      for (let page = 1; page <= 30; page++) {
        const res = await apiClient.get<any>("/mrs", { params: { limit: 100, page } });
        const batch: any[] = Array.isArray(res) ? res : res?.items || res?.data || [];
        list.push(...batch);
        const total = res?._meta?.total ?? res?.meta?.total ?? res?.total;
        if (batch.length < 100 || (total !== undefined && list.length >= total)) break;
      }
      return list
        .map((m) => ({
          id: m.id,
          name: `${m.user?.firstName ?? ""} ${m.user?.lastName ?? ""}`.trim() || m.employeeCode,
          level: m.hierarchyLevel ?? 0,
          designation: m.designation || "Medical Representative",
          employeeCode: m.employeeCode,
          headquarters: m.headquarters,
          managerId: m.managerId ?? null,
          baseLatitude: m.baseLatitude ?? null,
          baseLongitude: m.baseLongitude ?? null,
        }))
        .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
    },
  });
}

const PRESETS: { key: string; label: string; range: () => { from: string; to: string } }[] = [
  { key: "7", label: "Last 7 days", range: () => ({ from: shiftIso(todayIso(), -6), to: todayIso() }) },
  { key: "30", label: "Last 30 days", range: () => ({ from: shiftIso(todayIso(), -29), to: todayIso() }) },
  { key: "month", label: "This month", range: () => ({ from: `${todayIso().slice(0, 7)}-01`, to: todayIso() }) },
  {
    key: "last-month",
    label: "Last month",
    range: () => {
      const d = new Date(`${todayIso().slice(0, 7)}-01T00:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() - 1);
      return monthBounds(d.toISOString().slice(0, 7));
    },
  },
  { key: "90", label: "Last 90 days", range: () => ({ from: shiftIso(todayIso(), -89), to: todayIso() }) },
];

export interface RangeState {
  from: string;
  to: string;
  mrId: string;
}

export function useRangeState(days = 30): [RangeState, (patch: Partial<RangeState>) => void] {
  const [state, setState] = React.useState<RangeState>({ from: shiftIso(todayIso(), -(days - 1)), to: todayIso(), mrId: "ALL" });
  return [state, (patch) => setState((s) => ({ ...s, ...patch }))];
}

const selectCls =
  "h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

export function MemberSelect({ value, onChange, label = "Representative", includeAll = true, onlyField = false }: { value: string; onChange: (v: string) => void; label?: string; includeAll?: boolean; onlyField?: boolean }) {
  const { data: members = [] } = useTeamMembers();
  const list = onlyField ? members.filter((m) => m.level === 0) : members;
  return (
    <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={cn(selectCls, "min-w-[12rem]")}>
        {includeAll && <option value="ALL">Everyone I can see</option>}
        {list.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
            {m.level > 0 ? ` — ${m.designation}` : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

export function RangeFilter({ value, onChange, showMember = true, extra }: { value: RangeState; onChange: (p: Partial<RangeState>) => void; showMember?: boolean; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-white/10 dark:bg-[#161D2F]/60">
      <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
        Period
        <select
          className={selectCls}
          value=""
          onChange={(e) => {
            const p = PRESETS.find((x) => x.key === e.target.value);
            if (p) onChange(p.range());
          }}
          aria-label="Quick period"
        >
          <option value="">Quick pick…</option>
          {PRESETS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
        From
        <input type="date" className={selectCls} value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ from: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
        To
        <input type="date" className={selectCls} value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ to: e.target.value })} />
      </label>
      {showMember && <MemberSelect value={value.mrId} onChange={(mrId) => onChange({ mrId })} />}
      {extra}
    </div>
  );
}

export function StatTile({ label, value, hint, tone = "neutral" }: { label: string; value: React.ReactNode; hint?: string; tone?: "good" | "warn" | "bad" | "neutral" | "brand" }) {
  const toneCls = {
    good: "text-emerald-600 dark:text-emerald-400",
    warn: "text-amber-600 dark:text-amber-400",
    bad: "text-rose-600 dark:text-rose-400",
    neutral: "text-slate-900 dark:text-slate-50",
    brand: "text-[#FF6B00]",
  }[tone];
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white/80 p-4 dark:border-white/10 dark:bg-[#161D2F]/70">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cn("mt-1 text-2xl font-bold tabular-nums", toneCls)}>{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-slate-500">{hint}</div>}
    </div>
  );
}

export function Tiles({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{children}</div>;
}

export function Panel({ title, description, children, actions, className }: { title: string; description?: string; children: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-slate-200/80 bg-white/80 dark:border-white/10 dark:bg-[#161D2F]/70", className)}>
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-white/5">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">{title}</h2>
          {description && <p className="text-xs text-slate-500">{description}</p>}
        </div>
        {actions}
      </header>
      <div className="p-0">{children}</div>
    </section>
  );
}

export interface Column<T> {
  key: string;
  header: string;
  align?: "left" | "right" | "center";
  render: (row: T) => React.ReactNode;
  sortValue?: (row: T) => number | string;
  className?: string;
}

/** Sortable table used by every report. */
export function DataTable<T>({ rows, columns, empty = "Nothing to show for this period.", rowKey, maxHeight }: { rows: T[]; columns: Column<T>[]; empty?: string; rowKey: (row: T, i: number) => string; maxHeight?: string }) {
  const [sort, setSort] = React.useState<{ key: string; dir: 1 | -1 } | null>(null);
  const sorted = React.useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    return [...rows].sort((a, b) => {
      const x = col.sortValue!(a);
      const y = col.sortValue!(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [rows, columns, sort]);
  if (!rows.length) return <p className="px-4 py-8 text-center text-xs text-slate-500">{empty}</p>;
  return (
    <div className="overflow-auto" style={maxHeight ? { maxHeight } : undefined}>
      <table className="w-full text-xs">
        <thead className="sticky top-0 z-[1] bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-[#1B2336]">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cn("whitespace-nowrap px-3 py-2 font-semibold", c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left")}>
                {c.sortValue ? (
                  <button type="button" className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200" onClick={() => setSort((s) => (s?.key === c.key ? { key: c.key, dir: (s.dir * -1) as 1 | -1 } : { key: c.key, dir: -1 }))}>
                    {c.header}
                    {sort?.key === c.key ? (sort.dir === -1 ? "↓" : "↑") : ""}
                  </button>
                ) : (
                  c.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={rowKey(r, i)} className="border-t border-slate-100 hover:bg-slate-50/70 dark:border-white/5 dark:hover:bg-white/5">
              {columns.map((c) => (
                <td key={c.key} className={cn("px-3 py-2 align-top text-slate-700 dark:text-slate-200", c.align === "right" ? "text-right tabular-nums" : c.align === "center" ? "text-center" : "", c.className)}>
                  {c.render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pill({ tone = "neutral", children }: { tone?: "good" | "warn" | "bad" | "neutral" | "info" | "brand"; children: React.ReactNode }) {
  const cls = {
    good: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300",
    warn: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300",
    bad: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300",
    info: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-300",
    brand: "border-orange-200 bg-orange-50 text-[#C2410C] dark:border-orange-900 dark:bg-[#FF6B00]/10 dark:text-orange-300",
    neutral: "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  }[tone];
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold", cls)}>{children}</span>;
}

export function PctBar({ value, goodAt = 85, warnAt = 60 }: { value: number; goodAt?: number; warnAt?: number }) {
  const v = Math.max(0, Math.min(100, value || 0));
  const color = v >= goodAt ? "bg-emerald-500" : v >= warnAt ? "bg-amber-500" : "bg-rose-500";
  return (
    <div className="flex items-center justify-end gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" aria-hidden>
        <div className={cn("h-full rounded-full", color)} style={{ width: `${v}%` }} />
      </div>
      <span className="w-10 text-right tabular-nums">{Math.round(value || 0)}%</span>
    </div>
  );
}

export function QueryState({ isLoading, error, children }: { isLoading: boolean; error: unknown; children: React.ReactNode }) {
  if (isLoading)
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500" role="status">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading report…
      </div>
    );
  if (error)
    return (
      <div role="alert" className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <div className="font-semibold">This report could not be loaded.</div>
          <div className="text-xs">{(error as any)?.message || "Please try again."}</div>
        </div>
      </div>
    );
  return <>{children}</>;
}

/** Download rows as a CSV file. */
export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
