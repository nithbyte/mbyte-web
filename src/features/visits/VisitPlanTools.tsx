"use client";

import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Pill, RotateCcw, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { sfaService } from "@/services/sfaService";
import { getLocalTodayDate } from "@/lib/utils";
import type { Visit } from "@/types";

const REASONS = ["Doctor not available", "Clinic closed / OPD cancelled", "Doctor asked for another day", "Emergency / personal", "Route change by manager", "Weather / transport"];

function hhmm(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return /^\d{2}:\d{2}/.test(iso) ? iso.slice(0, 5) : "";
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
}

export function RescheduleVisitDialog({ visit, open, onClose }: { visit: Visit; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const today = getLocalTodayDate();
  const [date, setDate] = React.useState("");
  const [time, setTime] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [other, setOther] = React.useState("");
  React.useEffect(() => {
    if (open) {
      const base = visit.scheduledDate && visit.scheduledDate > today ? visit.scheduledDate : today;
      const next = new Date(`${base}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      setDate(next.toISOString().slice(0, 10));
      setTime(hhmm(visit.scheduledStartTime) || "10:00");
      setReason(REASONS[0]);
      setOther("");
    }
  }, [open, visit, today]);
  const finalReason = reason === "Other" ? other.trim() : reason;
  const save = useMutation({
    mutationFn: () => sfaService.rescheduleVisit(visit.id, { scheduledDate: date, scheduledStartTime: time ? `${date}T${time}:00+05:30` : undefined, reason: finalReason }),
    onSuccess: () => {
      toast.success("Call rescheduled", `${visit.customerName} moved to ${new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}.`);
      qc.invalidateQueries({ queryKey: ["visits"] });
      qc.invalidateQueries({ queryKey: ["planner"] });
      onClose();
    },
    onError: (e: any) => toast.error("Could not reschedule", e?.message),
  });
  return (
    <Modal isOpen={open} onClose={onClose} title={`Reschedule ${visit.customerName}`} description="The call moves to the new day with the reason recorded. Missed-call and tour-deviation reports show it as rescheduled, not missed.">
      <form
        className="space-y-3 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          if (!date || date < today) return toast.error("Choose today or a later date");
          if (finalReason.length < 3) return toast.error("Please give a reason");
          save.mutate();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs font-semibold">New date</span>
            <Input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="block">
            <span className="text-xs font-semibold">Time (IST)</span>
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>
        <label className="block">
          <span className="text-xs font-semibold">Reason</span>
          <select value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
            {REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
            <option value="Other">Other…</option>
          </select>
        </label>
        {reason === "Other" && <Input value={other} onChange={(e) => setOther(e.target.value)} placeholder="Describe the reason" maxLength={300} autoFocus aria-label="Other reason" />}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-white/5">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" size="sm" isLoading={save.isPending}>Reschedule</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Reschedule action + the brands the rep should detail at this call. */
export function VisitPlanTools({ visit }: { visit: Visit }) {
  const [open, setOpen] = React.useState(false);
  const isDoctor = visit.customerType === "DOCTOR" || visit.customerType === "PURCHASING_DOCTOR";
  const products = useQuery({
    queryKey: ["visits", "products", visit.id],
    queryFn: () => sfaService.visitProducts(visit.id),
    enabled: isDoctor,
    staleTime: 60_000,
  });
  const canReschedule = visit.status === "PLANNED" || visit.status === "MISSED";
  const list: any[] = products.data?.products || [];
  return (
    <div className="space-y-3">
      {(visit.rescheduledFrom || canReschedule) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/40">
          <div className="text-[11px] text-slate-600 dark:text-slate-300">
            {visit.rescheduledFrom ? (
              <span className="flex items-center gap-1">
                <RotateCcw className="h-3.5 w-3.5 text-amber-600" />
                Moved from <strong>{new Date(`${visit.rescheduledFrom}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</strong>
                {visit.rescheduleReason ? ` — ${visit.rescheduleReason}` : ""}
              </span>
            ) : (
              <span className="flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5 text-sky-600" />Can&apos;t make it? Move this call to another day.</span>
            )}
          </div>
          {canReschedule && (
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
              <CalendarClock className="mr-1 h-3.5 w-3.5" /> Reschedule
            </Button>
          )}
        </div>
      )}
      {isDoctor && (
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase text-slate-400">
            <Tag className="h-3 w-3" />
            {products.data?.restricted ? "Brands to detail (tagged to this doctor)" : "Brands to detail"}
          </div>
          {products.isLoading ? (
            <div className="h-6 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          ) : list.length === 0 ? (
            <p className="text-[11px] text-slate-500">No active brands in the catalog.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {list.slice(0, 24).map((p) => (
                  <span key={p.productId} className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-700 dark:bg-orange-950/40 dark:text-orange-200" title={p.genericName || undefined}>
                    <Pill className="h-3 w-3" />
                    {p.brandName}
                  </span>
                ))}
                {list.length > 24 && <span className="text-[11px] text-slate-500">+{list.length - 24} more</span>}
              </div>
              {!products.data?.restricted && <p className="mt-1.5 text-[11px] text-slate-500">No brands are tagged to this doctor, so the whole catalog is shown. Tag brands on the doctor&apos;s profile to focus the call.</p>}
            </>
          )}
        </div>
      )}
      <RescheduleVisitDialog visit={visit} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
