"use client";

import React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlarmClock, BellPlus, Check, Clock, MapPin, Pill as PillIcon, RotateCcw, Sparkles, Star, Trash2, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { useCurrentUser, useDoctors } from "@/hooks";
import { normalizeRole } from "@/types";
import { cn } from "@/lib/utils";
import { sfaService, type Reminder } from "@/services/sfaService";
import { dateLabel, dateTimeLabel, MemberSelect, Panel, Pill, QueryState, shiftIso, StatTile, Tiles, timeLabel, todayIso, useTeamMembers } from "@/features/sfa/shared";

const TIER: Record<string, string> = { A_PLUS: "A+", A: "A", B: "B", C: "C" };

/** "2026-12-20" + "10:30" → ISO with the India offset, which is what the backend stores. */
function toIstIso(date: string, time: string) {
  return `${date}T${time || "09:00"}:00+05:30`;
}

function ReminderDialog({ open, onClose, defaultDate, mrId, isManager }: { open: boolean; onClose: () => void; defaultDate: string; mrId?: string; isManager: boolean }) {
  const qc = useQueryClient();
  const [title, setTitle] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [date, setDate] = React.useState(defaultDate);
  const [time, setTime] = React.useState("10:00");
  const [kind, setKind] = React.useState("MEETING");
  const [doctorId, setDoctorId] = React.useState("");
  const [forMr, setForMr] = React.useState(mrId || "");
  const [doctorSearch, setDoctorSearch] = React.useState("");
  const { data: doctors = [] } = useDoctors({ search: doctorSearch || undefined });
  React.useEffect(() => {
    if (open) {
      setTitle("");
      setNotes("");
      setDate(defaultDate);
      setTime("10:00");
      setKind("MEETING");
      setDoctorId("");
      setForMr(mrId || "");
      setDoctorSearch("");
    }
  }, [open, defaultDate, mrId]);
  const when = toIstIso(date, time);
  const inPast = new Date(when).getTime() < Date.now() - 60_000;
  const save = useMutation({
    mutationFn: () =>
      sfaService.createReminder({
        title: title.trim(),
        notes: notes.trim() || undefined,
        remindAt: when,
        customerType: kind,
        doctorId: kind === "DOCTOR" && doctorId ? doctorId : undefined,
        mrId: isManager && forMr ? forMr : undefined,
      }),
    onSuccess: () => {
      toast.success("Reminder set", `We'll notify on the app at ${dateTimeLabel(when)}.`);
      qc.invalidateQueries({ queryKey: ["planner"] });
      onClose();
    },
    onError: (e: any) => toast.error("Could not save the reminder", e?.message),
  });
  return (
    <Modal isOpen={open} onClose={onClose} title="New reminder" description="A push notification is sent on the mobile app at the chosen time.">
      <form
        className="space-y-3 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim().length < 2) return toast.error("Add a short title");
          if (inPast) return toast.error("Pick a time in the future");
          save.mutate();
        }}
      >
        {isManager && (
          <MemberSelect value={forMr || "ALL"} onChange={(v) => setForMr(v === "ALL" ? "" : v)} label="For" includeAll={false} />
        )}
        <label className="block">
          <span className="text-xs font-semibold">What</span>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Meet Dr. Rao about the CME invite" maxLength={160} autoFocus required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs font-semibold">Date</span>
            <Input type="date" value={date} min={todayIso()} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="block">
            <span className="text-xs font-semibold">Time (IST)</span>
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
          </label>
        </div>
        {inPast && <p className="text-[11px] text-rose-600">That time has already passed.</p>}
        <label className="block">
          <span className="text-xs font-semibold">Type</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
            <option value="MEETING">Meeting / internal</option>
            <option value="DOCTOR">Doctor call</option>
            <option value="PHARMACY">Chemist call</option>
            <option value="DISTRIBUTOR">Stockist call</option>
          </select>
        </label>
        {kind === "DOCTOR" && (
          <div className="space-y-1">
            <span className="text-xs font-semibold">Doctor</span>
            <Input value={doctorSearch} onChange={(e) => setDoctorSearch(e.target.value)} placeholder="Search by name…" aria-label="Search doctor" />
            <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" aria-label="Doctor">
              <option value="">— Optional —</option>
              {doctors.slice(0, 100).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.specialty}
                </option>
              ))}
            </select>
          </div>
        )}
        <label className="block">
          <span className="text-xs font-semibold">Notes</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
        </label>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-white/5">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" size="sm" isLoading={save.isPending}>Set reminder</Button>
        </div>
      </form>
    </Modal>
  );
}

function RemindersPanel({ mrId, isManager, onNew }: { mrId?: string; isManager: boolean; onNew: () => void }) {
  const qc = useQueryClient();
  const [status, setStatus] = React.useState<"open" | "done" | "all">("open");
  const q = useQuery({ queryKey: ["planner", "reminders", status, mrId], queryFn: () => sfaService.reminders({ status, mrId }) });
  const toggle = useMutation({
    mutationFn: (r: Reminder) => sfaService.updateReminder(r.id, { isDone: !r.isDone }),
    onSuccess: (_d, r) => {
      toast.success(r.isDone ? "Reopened" : "Marked done");
      qc.invalidateQueries({ queryKey: ["planner"] });
    },
    onError: (e: any) => toast.error("Could not update", e?.message),
  });
  const remove = useMutation({
    mutationFn: (r: Reminder) => sfaService.deleteReminder(r.id),
    onSuccess: () => {
      toast.success("Reminder deleted");
      qc.invalidateQueries({ queryKey: ["planner"] });
    },
    onError: (e: any) => toast.error("Could not delete", e?.message),
  });
  const list = q.data || [];
  return (
    <Panel
      title="Reminders"
      description="Meetings and calls you don't want to miss. They also show in the next-day plan."
      actions={
        <div className="flex items-center gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value as any)} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" aria-label="Show">
            <option value="open">Open</option>
            <option value="done">Done</option>
            <option value="all">All</option>
          </select>
          <Button size="sm" variant="primary" onClick={onNew}><BellPlus className="mr-1 h-3.5 w-3.5" />New</Button>
        </div>
      }
    >
      <QueryState isLoading={q.isLoading} error={q.error}>
        {list.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-slate-500">No {status === "all" ? "" : status} reminders.</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/5">
            {list.map((r) => (
              <li key={r.id} className="flex items-start gap-3 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => toggle.mutate(r)}
                  className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border", r.isDone ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 hover:border-[#FF6B00]")}
                  aria-label={r.isDone ? `Reopen ${r.title}` : `Mark ${r.title} done`}
                >
                  {r.isDone ? <Check className="h-3 w-3" /> : null}
                </button>
                <div className="min-w-0 flex-1">
                  <div className={cn("text-sm font-medium", r.isDone && "text-slate-400 line-through")}>{r.title}</div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span className={cn("flex items-center gap-1", r.overdue && !r.isDone && "font-semibold text-rose-600")}>
                      <AlarmClock className="h-3 w-3" />
                      {dateTimeLabel(r.remindAt)}
                      {r.overdue && !r.isDone ? " · overdue" : ""}
                    </span>
                    {r.doctor && <span>· Dr. {r.doctor.name.replace(/^Dr\.?\s*/i, "")}</span>}
                    {isManager && r.mrName && <span>· {r.mrName}</span>}
                    {r.notifiedAt && <Pill tone="info">notified</Pill>}
                  </div>
                  {r.notes && <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{r.notes}</p>}
                </div>
                <Button size="icon" variant="ghost" onClick={() => window.confirm(`Delete "${r.title}"?`) && remove.mutate(r)} aria-label={`Delete ${r.title}`}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </Panel>
  );
}

export default function PlannerPage() {
  const { data: user } = useCurrentUser();
  const role = normalizeRole(user?.role);
  const isManager = role !== "MR";
  const { data: members = [] } = useTeamMembers();
  const me = useQuery({ queryKey: ["hierarchy", "me"], queryFn: () => sfaService.hierarchyMe(), staleTime: 60_000 });
  const [date, setDate] = React.useState(shiftIso(todayIso(), 1));
  const [mrId, setMrId] = React.useState<string>("");
  const [reminderOpen, setReminderOpen] = React.useState(false);

  // Managers default to the first field rep in their team; MRs always see themselves.
  const fieldReps = members.filter((m) => m.level === 0);
  const effectiveMr = isManager ? mrId || fieldReps[0]?.id || me.data?.mrId || "" : me.data?.mrId || "";
  const plan = useQuery({
    queryKey: ["planner", "plan", date, effectiveMr],
    queryFn: () => sfaService.nextDayPlan({ date, mrId: isManager ? effectiveMr : undefined }),
    enabled: isManager ? !!effectiveMr : !me.isLoading,
  });
  const p = plan.data;
  const pendingVisits = (p?.visits || []).filter((v: any) => !["COMPLETED", "CANCELLED", "MISSED"].includes(v.status));

  return (
    <div className="space-y-4">
      <PageHeader title="Call Planner & Reminders" description="Tomorrow's calls, the brands to detail at each, doctors falling behind their frequency, and reminders — all in one place." />
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
          Day
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" onClick={() => setDate(shiftIso(date, -1))} aria-label="Previous day">‹</Button>
            <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="h-9 w-40 text-xs" aria-label="Plan date" />
            <Button size="sm" variant="outline" onClick={() => setDate(shiftIso(date, 1))} aria-label="Next day">›</Button>
          </div>
        </label>
        <div className="flex gap-1 pb-0.5">
          <Button size="sm" variant={date === todayIso() ? "primary" : "ghost"} onClick={() => setDate(todayIso())}>Today</Button>
          <Button size="sm" variant={date === shiftIso(todayIso(), 1) ? "primary" : "ghost"} onClick={() => setDate(shiftIso(todayIso(), 1))}>Tomorrow</Button>
        </div>
        {isManager && <MemberSelect value={effectiveMr || "ALL"} onChange={(v) => setMrId(v === "ALL" ? "" : v)} includeAll={false} onlyField />}
      </div>

      <QueryState isLoading={plan.isLoading || (isManager ? false : me.isLoading)} error={plan.error}>
        {p && (
          <>
            <Tiles>
              <StatTile label="Scheduled calls" value={pendingVisits.length} hint={`${p.visits.length} incl. done / cancelled`} />
              <StatTile label="Tour plan" value={p.tourPlan ? p.tourPlan.activityType?.replace(/_/g, " ").toLowerCase() : "none"} hint={p.tourPlan ? `${p.tourPlan.status?.toLowerCase()} · target ${p.tourPlan.targetCalls ?? "—"} calls` : "No MTP entry for this day"} tone={p.tourPlan ? "neutral" : "warn"} />
              <StatTile label="Reminders" value={p.reminders.length} />
              <StatTile label="Doctors to catch up" value={p.suggestions.length} tone={p.suggestions.length ? "warn" : "good"} hint="Behind monthly frequency" />
            </Tiles>
            <div className="grid gap-4 xl:grid-cols-3">
              <div className="space-y-4 xl:col-span-2">
                <Panel title={`Calls for ${dateLabel(p.date)} — ${p.mr.name}`} description={p.tourPlan?.route ? `Route: ${p.tourPlan.route}` : `HQ ${p.mr.headquarters}`}>
                  {p.visits.length === 0 ? (
                    <p className="px-4 py-8 text-center text-xs text-slate-500">
                      No calls scheduled.{" "}
                      <Link href="/visits" className="font-semibold text-[#FF6B00] hover:underline">Schedule visits</Link>
                      {p.suggestions.length ? " — or start with the doctors on the right." : "."}
                    </p>
                  ) : (
                    <ol className="divide-y divide-slate-100 dark:divide-white/5">
                      {p.visits.map((v: any, i: number) => (
                        <li key={v.visitId} className={cn("flex gap-3 px-4 py-3", ["CANCELLED", "MISSED"].includes(v.status) && "opacity-50")}>
                          <div className="flex w-14 shrink-0 flex-col items-center text-[11px] text-slate-500">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FF6B00]/10 text-xs font-bold text-[#FF6B00]">{i + 1}</span>
                            <span className="mt-1 flex items-center gap-0.5"><Clock className="h-3 w-3" />{v.time ? timeLabel(v.time) : "any"}</span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-sm">
                              <span className="font-semibold">{v.name}</span>
                              {v.specialty && <span className="text-xs text-slate-500">{v.specialty}</span>}
                              {v.tier && <Pill tone="neutral">{TIER[v.tier] || v.tier}</Pill>}
                              {v.isCore && <Pill tone="brand"><Star className="mr-0.5 inline h-2.5 w-2.5" />Core</Pill>}
                              <Pill tone={v.status === "COMPLETED" ? "good" : v.status === "SCHEDULED" ? "info" : "neutral"}>{v.status.replace(/_/g, " ").toLowerCase()}</Pill>
                              {v.rescheduledFrom && <Pill tone="warn"><RotateCcw className="mr-0.5 inline h-2.5 w-2.5" />moved from {dateLabel(v.rescheduledFrom)}</Pill>}
                            </div>
                            {(v.address || v.visitingHours) && (
                              <div className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
                                <MapPin className="h-3 w-3 shrink-0" />
                                {v.address}
                                {v.visitingHours ? ` · OPD ${v.visitingHours}` : ""}
                              </div>
                            )}
                            {v.productsToDetail.length > 0 && (
                              <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px]">
                                <PillIcon className="h-3 w-3 text-[#FF6B00]" />
                                <span className="text-slate-500">Detail:</span>
                                {v.productsToDetail.map((b: string) => (
                                  <span key={b} className="rounded-md bg-orange-50 px-1.5 py-0.5 font-medium text-orange-700 dark:bg-orange-950/40 dark:text-orange-200">{b}</span>
                                ))}
                              </div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </Panel>
                {p.tourPlan && p.tourPlan.calls.length > 0 && (
                  <Panel title="Planned in the tour programme" description="Calls from the approved MTP for this day.">
                    <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
                      {p.tourPlan.calls.map((c: any, i: number) => (
                        <li key={i} className="flex items-center justify-between gap-2 px-4 py-2">
                          <span>
                            <span className="font-medium">{c.name}</span>
                            {c.specialty && <span className="text-xs text-slate-500"> · {c.specialty}</span>}
                            {c.objective && <span className="block text-[11px] text-slate-500">{c.objective}</span>}
                          </span>
                          <Pill tone={c.scheduled ? "good" : "warn"}>{c.scheduled ? "scheduled" : "not yet scheduled"}</Pill>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                )}
              </div>
              <div className="space-y-4">
                {p.reminders.length > 0 && (
                  <Panel title="Reminders on this day">
                    <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
                      {p.reminders.map((r: any) => (
                        <li key={r.id} className="px-4 py-2">
                          <div className="font-medium">{r.title}</div>
                          <div className="text-[11px] text-slate-500">{timeLabel(r.at)}{r.doctor ? ` · ${r.doctor}` : ""}</div>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                )}
                <Panel title="Doctors to catch up" description="Not planned for this day and behind their monthly visit frequency. Core and A-class first.">
                  {p.suggestions.length === 0 ? (
                    <p className="flex items-center gap-2 px-4 py-6 text-xs text-slate-500"><Sparkles className="h-4 w-4" />Everyone is on track this month.</p>
                  ) : (
                    <ul className="max-h-[28rem] divide-y divide-slate-100 overflow-y-auto text-sm dark:divide-white/5">
                      {p.suggestions.map((s: any) => (
                        <li key={s.doctorId} className="px-4 py-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link href={`/doctors/${s.doctorId}`} className="font-medium hover:text-[#FF6B00] hover:underline">{s.name}</Link>
                            {s.tier && <Pill tone="neutral">{TIER[s.tier] || s.tier}</Pill>}
                            {s.isCore && <Pill tone="brand">Core</Pill>}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {s.specialty} · {s.visitsThisMonth}/{s.visitFrequency} this month · {s.daysSince == null ? "never visited" : `last seen ${s.daysSince} days ago`}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              </div>
            </div>
          </>
        )}
      </QueryState>

      <RemindersPanel mrId={isManager ? mrId || undefined : undefined} isManager={isManager} onNew={() => setReminderOpen(true)} />
      <ReminderDialog open={reminderOpen} onClose={() => setReminderOpen(false)} defaultDate={date < todayIso() ? todayIso() : date} mrId={isManager ? effectiveMr : undefined} isManager={isManager} />
      {!isManager && <p className="flex items-center gap-1 text-[11px] text-slate-400"><Undo2 className="h-3 w-3" />Need to move a call? Open it in Visits and use Reschedule.</p>}
    </div>
  );
}
