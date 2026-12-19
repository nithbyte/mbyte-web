"use client";

import React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Car, FileText, MapPin, Receipt, Settings2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { useCurrentUser } from "@/hooks";
import { normalizeRole } from "@/types";
import { cn } from "@/lib/utils";
import { sfaService, type AllowanceDay, type AllowanceSettings } from "@/services/sfaService";
import { DataTable, MemberSelect, Panel, Pill, QueryState, RangeFilter, StatTile, Tiles, dateLabel, downloadCsv, rupee, todayIso, useRangeState, useTeamMembers } from "@/features/sfa/shared";

const DAY_TYPE: Record<string, { label: string; tone: "good" | "warn" | "info" | "neutral" }> = {
  HQ: { label: "HQ", tone: "good" },
  EX_HQ: { label: "Ex-HQ", tone: "info" },
  OUTSTATION: { label: "Outstation", tone: "warn" },
  NONE: { label: "No DA", tone: "neutral" },
};

const START: Record<string, string> = { BASE: "From HQ / home", PUNCH_IN: "From punch-in", FIRST_CALL: "From first call", NONE: "—" };

function DailyAllowances({ isMr }: { isMr: boolean }) {
  const qc = useQueryClient();
  const [range, setRange] = useRangeState(15);
  const [open, setOpen] = React.useState<string | null>(null);
  const q = useQuery({ queryKey: ["allowances", "daily", range], queryFn: () => sfaService.allowanceDays({ from: range.from, to: range.to, mrId: range.mrId === "ALL" ? undefined : range.mrId }) });
  const gen = useMutation({
    mutationFn: () => sfaService.generateAllowanceClaim({ from: range.from, to: range.to, mrId: range.mrId === "ALL" ? undefined : range.mrId }),
    onSuccess: (claim: any) => {
      toast.success("Draft TA/DA claim created", `${claim?.claimNumber ?? "Claim"} for ${rupee(claim?.totalAmount)} — review it in Expense Claims and submit.`);
      qc.invalidateQueries({ queryKey: ["allowances"] });
      qc.invalidateQueries({ queryKey: ["expenses"] });
    },
    onError: (e: any) => toast.error("Could not create the claim", e?.message),
  });
  const d = q.data;
  const unclaimed = (d?.days || []).filter((x) => !x.claimedInClaimId && x.total > 0);
  const needsOne = !isMr && range.mrId === "ALL";
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label="Working days" value={d.totals.workingDays} />
              <StatTile label="Calls" value={d.totals.calls} />
              <StatTile label="Distance" value={`${d.totals.km} km`} hint={`× ${rupee(d.settings.ratePerKm)}/km`} />
              <StatTile label="Travel allowance" value={rupee(d.totals.ta)} />
              <StatTile label="Daily allowance" value={rupee(d.totals.da)} />
              <StatTile label="Total" value={rupee(d.totals.total)} tone="brand" />
            </Tiles>
            <Panel
              title="Day-by-day TA / DA"
              description="Kilometres are worked out from the registered location of each doctor or chemist called on, in the order the calls were made, starting from the MR's HQ (or punch-in / first call). Click a day to see the legs."
              actions={
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => downloadCsv(`ta-da-${range.from}-${range.to}.csv`, d.days.map((x) => ({ date: x.date, mr: x.mrName, calls: x.calls, km: x.km, gpsKm: x.gpsTrackKm ?? "", dayType: x.dayType, ta: x.ta, da: x.da, total: x.total, claimed: x.claimedInClaimId ? "yes" : "no" })))} disabled={!d.days.length}>
                    Export CSV
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => gen.mutate()} isLoading={gen.isPending} disabled={!unclaimed.length || needsOne} title={needsOne ? "Choose one representative first" : !unclaimed.length ? "All days are already claimed" : undefined}>
                    <Receipt className="mr-1.5 h-3.5 w-3.5" /> Generate claim ({unclaimed.length} day{unclaimed.length === 1 ? "" : "s"})
                  </Button>
                </div>
              }
            >
              {needsOne && <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500 dark:border-white/5">Pick one representative above to generate their claim.</p>}
              {d.days.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-slate-500">No completed calls in this period, so there is nothing to claim.</p>
              ) : (
                <div className="max-h-[620px] overflow-auto">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-[#1B2336]">
                      <tr>
                        {["Date", "Representative", "Calls", "Start", "Km", "GPS km", "Day", "TA", "DA", "Total", "Claim"].map((h, i) => (
                          <th key={h} className={cn("px-3 py-2", i >= 2 && i !== 3 && i !== 6 && i !== 10 ? "text-right" : "text-left")}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {d.days.map((x: AllowanceDay) => {
                        const k = `${x.mrId}-${x.date}`;
                        return (
                          <React.Fragment key={k}>
                            <tr className="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/5" onClick={() => setOpen(open === k ? null : k)} aria-expanded={open === k}>
                              <td className="px-3 py-2 font-semibold">{open === k ? "▾" : "▸"} {dateLabel(x.date)}</td>
                              <td className="px-3 py-2">{x.mrName}</td>
                              <td className="px-3 py-2 text-right">{x.calls}</td>
                              <td className="px-3 py-2 text-slate-500">{START[x.startSource]}</td>
                              <td className="px-3 py-2 text-right tabular-nums font-semibold">{x.km}{x.capped && <span title="Capped at the daily maximum" className="ml-1 text-amber-600">*</span>}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-slate-500">{x.gpsTrackKm ?? "—"}</td>
                              <td className="px-3 py-2"><Pill tone={DAY_TYPE[x.dayType]?.tone}>{DAY_TYPE[x.dayType]?.label ?? x.dayType}</Pill></td>
                              <td className="px-3 py-2 text-right tabular-nums">{rupee(x.ta)}</td>
                              <td className="px-3 py-2 text-right tabular-nums">{rupee(x.da)}</td>
                              <td className="px-3 py-2 text-right tabular-nums font-semibold">{rupee(x.total)}</td>
                              <td className="px-3 py-2">{x.claimedInClaimId ? <Pill tone="good">Claimed</Pill> : <Pill>Open</Pill>}</td>
                            </tr>
                            {open === k && (
                              <tr className="bg-slate-50/60 dark:bg-white/[0.02]">
                                <td colSpan={11} className="px-6 py-3">
                                  <ol className="space-y-1">
                                    {x.legs.map((l, i) => (
                                      <li key={i} className="flex items-center gap-2">
                                        <span className="w-5 text-right text-slate-400">{i + 1}.</span>
                                        <MapPin className="h-3 w-3 text-[#FF6B00]" />
                                        <span>{l.from} → {l.to}</span>
                                        <span className="ml-auto tabular-nums font-semibold">{l.km} km</span>
                                      </li>
                                    ))}
                                  </ol>
                                  <p className="mt-2 text-[11px] text-slate-500">
                                    Straight-line {x.straightKm} km × road factor {d.settings.roadFactor} = {x.km} km. Farthest call {x.farthestKm} km from start → {DAY_TYPE[x.dayType]?.label} day.
                                  </p>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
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

function Statement() {
  const [month, setMonth] = React.useState(todayIso().slice(0, 7));
  const [mrId, setMrId] = React.useState("ALL");
  const q = useQuery({ queryKey: ["allowances", "statement", month, mrId], queryFn: () => sfaService.allowanceStatement({ month, mrId: mrId === "ALL" ? undefined : mrId }) });
  const d = q.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-white/10 dark:bg-[#161D2F]/60">
        <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
          Month
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </label>
        <MemberSelect value={mrId} onChange={setMrId} />
        <Button size="sm" variant="outline" onClick={() => window.print()}>
          <FileText className="mr-1.5 h-3.5 w-3.5" /> Print statement
        </Button>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error}>
        {d && (
          <>
            <Tiles>
              <StatTile label="Kilometres" value={d.totals.km} />
              <StatTile label="TA" value={rupee(d.totals.ta)} />
              <StatTile label="DA" value={rupee(d.totals.da)} />
              <StatTile label="Other expenses" value={rupee(d.totals.other)} hint="From expense claims" />
              <StatTile label="Grand total" value={rupee(d.totals.grandTotal)} tone="brand" />
            </Tiles>
            <Panel title={`Expense statement — ${month}`} description="TA and DA are calculated automatically; other expenses come from the claims MRs submitted." actions={<Button size="sm" variant="outline" disabled={!d.rows.length} onClick={() => downloadCsv(`expense-statement-${month}.csv`, d.rows.map((r: any) => ({ mr: r.mrName, workingDays: r.workingDays, calls: r.calls, km: r.km, hqDays: r.hqDays, exHqDays: r.exHqDays, outstationDays: r.outstationDays, ta: r.ta, da: r.da, other: r.otherExpenses, total: r.grandTotal })))}>Export CSV</Button>}>
              <DataTable
                rows={d.rows}
                rowKey={(r: any) => r.mrId}
                empty="No field days in this month."
                columns={[
                  { key: "mr", header: "Representative", render: (r: any) => <span className="font-semibold">{r.mrName}</span>, sortValue: (r: any) => r.mrName },
                  { key: "days", header: "Days", align: "right", render: (r: any) => r.workingDays },
                  { key: "split", header: "HQ / Ex-HQ / OS", align: "right", render: (r: any) => `${r.hqDays} / ${r.exHqDays} / ${r.outstationDays}` },
                  { key: "calls", header: "Calls", align: "right", render: (r: any) => r.calls },
                  { key: "km", header: "Km", align: "right", render: (r: any) => r.km, sortValue: (r: any) => r.km },
                  { key: "ta", header: "TA", align: "right", render: (r: any) => rupee(r.ta), sortValue: (r: any) => r.ta },
                  { key: "da", header: "DA", align: "right", render: (r: any) => rupee(r.da), sortValue: (r: any) => r.da },
                  { key: "other", header: "Other", align: "right", render: (r: any) => (<span title={Object.entries(r.otherByCategory || {}).map(([k, v]) => `${k}: ${rupee(v as number)}`).join("\n")}>{rupee(r.otherExpenses)}</span>), sortValue: (r: any) => r.otherExpenses },
                  { key: "total", header: "Total", align: "right", render: (r: any) => <span className="font-bold">{rupee(r.grandTotal)}</span>, sortValue: (r: any) => r.grandTotal },
                ]}
              />
            </Panel>
          </>
        )}
      </QueryState>
    </div>
  );
}

const FIELDS: { key: keyof AllowanceSettings; label: string; hint: string; step?: string; unit?: string }[] = [
  { key: "ratePerKm", label: "TA per km", hint: "Paid for every kilometre travelled", step: "0.1", unit: "₹" },
  { key: "roadFactor", label: "Road factor", hint: "Straight-line distance × this ≈ road distance (1 = off)", step: "0.05" },
  { key: "daHq", label: "DA — HQ day", hint: "All calls within the HQ radius", unit: "₹" },
  { key: "daExHq", label: "DA — Ex-HQ day", hint: "Farthest call beyond the HQ radius", unit: "₹" },
  { key: "daOutstation", label: "DA — Outstation day", hint: "Farthest call beyond the outstation radius", unit: "₹" },
  { key: "exHqRadiusKm", label: "HQ radius", hint: "km from the MR's HQ", unit: "km" },
  { key: "outstationRadiusKm", label: "Outstation radius", hint: "km from the MR's HQ", unit: "km" },
  { key: "minCallsForDa", label: "Minimum calls for DA", hint: "Completed calls needed before DA is paid" },
  { key: "maxKmPerDay", label: "Maximum km per day", hint: "Caps unusual days", unit: "km" },
];

function SettingsPanel({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["allowances", "settings"], queryFn: () => sfaService.allowanceSettings() });
  const [draft, setDraft] = React.useState<AllowanceSettings | null>(null);
  React.useEffect(() => {
    if (q.data) setDraft(q.data);
  }, [q.data]);
  const save = useMutation({
    mutationFn: (s: AllowanceSettings) => sfaService.updateAllowanceSettings(s),
    onSuccess: () => {
      toast.success("Allowance rules saved", "New calculations use these rates straight away.");
      qc.invalidateQueries({ queryKey: ["allowances"] });
    },
    onError: (e: any) => toast.error("Could not save", e?.message),
  });
  return (
    <QueryState isLoading={q.isLoading} error={q.error}>
      {draft && (
        <Panel title="TA / DA rules" description={canEdit ? "These apply to everyone in the company." : "Set by your company administrator."}>
          <form
            className="space-y-4 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(draft);
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FIELDS.map((f) => (
                <label key={f.key} className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {f.label} {f.unit && <span className="font-normal text-slate-400">({f.unit})</span>}
                  </span>
                  <Input type="number" min={0} step={f.step || "1"} disabled={!canEdit} value={String(draft[f.key] ?? "")} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value === "" ? 0 : Number(e.target.value) })} className="mt-1" />
                  <span className="mt-0.5 block text-[11px] text-slate-500">{f.hint}</span>
                </label>
              ))}
              <label className="flex items-start gap-2 text-xs">
                <input type="checkbox" disabled={!canEdit} checked={draft.includeReturnToBase} onChange={(e) => setDraft({ ...draft, includeReturnToBase: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[#FF6B00]" />
                <span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Include return trip</span>
                  <span className="block text-[11px] text-slate-500">Count the distance from the last call back to HQ</span>
                </span>
              </label>
            </div>
            {canEdit && (
              <div className="flex justify-end">
                <Button type="submit" variant="primary" isLoading={save.isPending}>
                  Save rules
                </Button>
              </div>
            )}
          </form>
        </Panel>
      )}
    </QueryState>
  );
}

function BaseLocations() {
  const qc = useQueryClient();
  const { data: members = [], isLoading, error } = useTeamMembers();
  const [edit, setEdit] = React.useState<Record<string, { lat: string; lng: string }>>({});
  const save = useMutation({
    mutationFn: ({ id, lat, lng }: { id: string; lat: number | null; lng: number | null }) => sfaService.setBaseLocation(id, lat, lng),
    onSuccess: () => {
      toast.success("HQ location saved");
      qc.invalidateQueries({ queryKey: ["sfa", "team-members"] });
      qc.invalidateQueries({ queryKey: ["allowances"] });
    },
    onError: (e: any) => toast.error("Could not save the location", e?.message),
  });
  return (
    <QueryState isLoading={isLoading} error={error}>
      <Panel title="HQ / home start points" description="Each day's kilometres start from this point. Without one, the day starts at punch-in or at the first call.">
        <DataTable
          rows={members}
          rowKey={(r) => r.id}
          columns={[
            { key: "name", header: "Name", render: (r) => (<div><div className="font-semibold">{r.name}</div><div className="text-[10px] text-slate-500">{r.designation} · {r.headquarters}</div></div>), sortValue: (r) => r.name },
            {
              key: "loc",
              header: "Latitude, longitude",
              render: (r) => {
                const e = edit[r.id] ?? { lat: r.baseLatitude?.toString() ?? "", lng: r.baseLongitude?.toString() ?? "" };
                return (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Input aria-label={`Latitude for ${r.name}`} value={e.lat} onChange={(ev) => setEdit({ ...edit, [r.id]: { ...e, lat: ev.target.value } })} placeholder="13.0827" className="h-8 w-28 text-xs" />
                    <Input aria-label={`Longitude for ${r.name}`} value={e.lng} onChange={(ev) => setEdit({ ...edit, [r.id]: { ...e, lng: ev.target.value } })} placeholder="80.2707" className="h-8 w-28 text-xs" />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const lat = e.lat.trim() === "" ? null : Number(e.lat);
                        const lng = e.lng.trim() === "" ? null : Number(e.lng);
                        if ((lat === null) !== (lng === null) || (lat !== null && (Number.isNaN(lat) || lat < -90 || lat > 90)) || (lng !== null && (Number.isNaN(lng) || lng < -180 || lng > 180))) {
                          toast.error("Enter a valid latitude and longitude, or clear both");
                          return;
                        }
                        save.mutate({ id: r.id, lat, lng });
                      }}
                    >
                      Save
                    </Button>
                    {r.baseLatitude != null && (
                      <a className="text-[11px] text-[#FF6B00] hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${r.baseLatitude},${r.baseLongitude}`}>
                        View
                      </a>
                    )}
                  </div>
                );
              },
            },
            { key: "set", header: "Status", render: (r) => (r.baseLatitude != null ? <Pill tone="good">Set</Pill> : <Pill tone="warn">Not set</Pill>) },
          ]}
        />
      </Panel>
    </QueryState>
  );
}

export default function AllowancesPage() {
  const { data: user } = useCurrentUser();
  const role = normalizeRole(user?.role);
  const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN";
  const isMr = role === "MR";
  const [tab, setTab] = React.useState<"daily" | "statement" | "settings" | "base">("daily");
  const tabs = [
    { key: "daily" as const, label: "Daily TA / DA", icon: Car },
    { key: "statement" as const, label: "Monthly statement", icon: FileText },
    ...(!isMr ? [{ key: "base" as const, label: "HQ locations", icon: MapPin }] : []),
    { key: "settings" as const, label: "Rates & rules", icon: Settings2 },
  ];
  return (
    <div className="space-y-4">
      <PageHeader
        title="Travel & Daily Allowance"
        description="TA is calculated automatically from the distance between call locations; DA from how far from HQ the day's work was. Generate a claim in one click — it goes through the normal approval chain."
        actions={<Link href="/expenses"><Button size="sm" variant="outline"><Receipt className="mr-1.5 h-3.5 w-3.5" />Expense claims</Button></Link>}
      />
      <div role="tablist" className="flex flex-wrap gap-1 rounded-2xl border border-slate-200/80 bg-white/70 p-1.5 dark:border-white/10 dark:bg-[#161D2F]/60">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold", tab === t.key ? "bg-[#FF6B00] text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5")}>
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>
      {tab === "daily" && <DailyAllowances isMr={isMr} />}
      {tab === "statement" && <Statement />}
      {tab === "settings" && <SettingsPanel canEdit={isAdmin} />}
      {tab === "base" && <BaseLocations />}
    </div>
  );
}
