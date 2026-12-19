"use client";

import React, { useMemo, useState } from "react";
import { Check, Search, Star, Tag, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useProducts } from "@/hooks";
import { cn } from "@/lib/utils";
import type { DoctorInput, PracticeType } from "@/types";

const PRACTICE_TYPES: { value: PracticeType; label: string }[] = [
  { value: "CLINIC", label: "Own clinic" },
  { value: "HOSPITAL", label: "Hospital" },
  { value: "NURSING_HOME", label: "Nursing home" },
];

/** Multi-select of active catalog brands. Used on the doctor form and the doctor profile. */
export function BrandTagPicker({
  value,
  onChange,
  compact = false,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  compact?: boolean;
}) {
  const { data: products = [], isLoading } = useProducts();
  const [query, setQuery] = useState("");
  const active = useMemo(() => (products as any[]).filter((p) => p.isActive !== false), [products]);
  const byId = useMemo(() => new Map(active.map((p: any) => [p.id, p])), [active]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return active;
    return active.filter((p: any) => `${p.name} ${p.genericName ?? ""} ${p.sku ?? ""}`.toLowerCase().includes(q));
  }, [active, query]);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Tagged brands">
          {value.map((id) => (
            <span key={id} className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-[#C2410C] dark:border-orange-900/60 dark:bg-[#FF6B00]/10 dark:text-orange-300">
              {(byId.get(id) as any)?.name ?? "Brand"}
              <button type="button" aria-label={`Remove ${(byId.get(id) as any)?.name ?? "brand"}`} onClick={() => toggle(id)} className="rounded-full p-0.5 hover:bg-orange-100 dark:hover:bg-orange-900/40">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search brands by name, molecule or SKU" className="pl-8 text-xs" aria-label="Search brands" />
      </div>
      <div className={cn("overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800", compact ? "max-h-40" : "max-h-48")} role="listbox" aria-multiselectable="true">
        {isLoading ? (
          <p className="p-3 text-xs text-slate-500">Loading brand catalog…</p>
        ) : filtered.length === 0 ? (
          <p className="p-3 text-xs text-slate-500">{active.length === 0 ? "No active brands in the catalog yet." : "No brand matches your search."}</p>
        ) : (
          filtered.map((p: any) => {
            const on = value.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => toggle(p.id)}
                className={cn("flex w-full items-center gap-2 border-b border-slate-100 px-3 py-2 text-left text-xs last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50", on && "bg-orange-50/60 dark:bg-[#FF6B00]/5")}
              >
                <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded border", on ? "border-[#FF6B00] bg-[#FF6B00] text-white" : "border-slate-300 dark:border-slate-600")}>{on && <Check className="h-3 w-3" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{p.name}</span>
                  <span className="ml-1.5 text-slate-500">{p.genericName}</span>
                </span>
                {p.dosageForm && <span className="text-[10px] uppercase text-slate-400">{p.dosageForm}</span>}
              </button>
            );
          })
        )}
      </div>
      <p className="text-[11px] text-slate-500">
        {value.length === 0 ? "No brands tagged: the MR will see the whole catalog during visits." : `${value.length} brand${value.length === 1 ? "" : "s"} tagged: only these appear to the MR during visits.`}
      </p>
    </div>
  );
}

/** Practice type, hospital, core/VIP flag and brand tags for the doctor create / edit forms. */
export function DoctorSfaFields({ formState, setFormState }: { formState: DoctorInput; setFormState: (s: DoctorInput) => void }) {
  const practice = formState.practiceType || "CLINIC";
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/30">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="font-semibold text-slate-700 dark:text-slate-300" htmlFor="doctor-practice-type">Practice type</label>
          <select
            id="doctor-practice-type"
            value={practice}
            onChange={(e) => setFormState({ ...formState, practiceType: e.target.value as PracticeType })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            {PRACTICE_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>
        {practice !== "CLINIC" && (
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300" htmlFor="doctor-hospital-name">{practice === "HOSPITAL" ? "Hospital name" : "Nursing home name"}</label>
            <Input id="doctor-hospital-name" value={formState.hospitalName || ""} onChange={(e) => setFormState({ ...formState, hospitalName: e.target.value })} placeholder="e.g. PSG Hospitals" className="mt-1" />
          </div>
        )}
      </div>
      <label className="flex cursor-pointer items-start gap-2">
        <input type="checkbox" checked={!!formState.isCore} onChange={(e) => setFormState({ ...formState, isCore: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[#FF6B00]" />
        <span>
          <span className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-100"><Star className="h-3.5 w-3.5 text-amber-500" /> Core / VIP doctor</span>
          <span className="text-slate-500">Tracked separately in the Core / VIP activity report and prioritised in next-day call plans.</span>
        </span>
      </label>
      <div>
        <div className="mb-1.5 flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300"><Tag className="h-3.5 w-3.5" /> Brands to detail</div>
        <BrandTagPicker value={formState.productIds || []} onChange={(ids) => setFormState({ ...formState, productIds: ids })} />
      </div>
    </div>
  );
}
