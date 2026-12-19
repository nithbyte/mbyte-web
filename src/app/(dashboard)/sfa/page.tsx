"use client";

import React, { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { consumeDeepLink } from "@/lib/deep-link";
import { PageHeader } from "@/components/layout/page-header";
import { useCurrentUser } from "@/hooks";
import { normalizeRole } from "@/types";
import { cn } from "@/lib/utils";
import {
  CallAnalysisReport,
  CoreDoctorsReport,
  DcrIntegrityReport,
  DoctorProductsReport,
  HeatReport,
  JointWorkingReport,
  MissedCallsReport,
  MrActivityReport,
  ProductPromotionReport,
  SamplesByDoctorReport,
  TourDeviationReport,
} from "@/features/sfa/reports";
import { AiConsolidation, ReadyReckoner } from "@/features/sfa/manager";

interface TabDef {
  key: string;
  label: string;
  group: string;
  managerOnly?: boolean;
  render: () => React.ReactNode;
}

const TABS: TabDef[] = [
  { key: "reckoner", label: "Ready reckoner", group: "Manage", managerOnly: true, render: () => <ReadyReckoner /> },
  { key: "ai", label: "AI briefing", group: "Manage", render: () => <AiConsolidation /> },
  { key: "heat", label: "Doctor heat map", group: "Doctors", render: () => <HeatReport /> },
  { key: "doctor-calls", label: "Doctor calls", group: "Doctors", render: () => <CallAnalysisReport key="d" customerType="DOCTOR" /> },
  { key: "missed", label: "Missed calls", group: "Doctors", render: () => <MissedCallsReport /> },
  { key: "core", label: "Core / VIP doctors", group: "Doctors", render: () => <CoreDoctorsReport /> },
  { key: "samples", label: "Samples & gifts", group: "Doctors", render: () => <SamplesByDoctorReport /> },
  { key: "chemist-calls", label: "Chemist calls & POB", group: "Trade", render: () => <CallAnalysisReport key="p" customerType="PHARMACY" /> },
  { key: "stockist-calls", label: "Stockist calls", group: "Trade", render: () => <CallAnalysisReport key="s" customerType="DISTRIBUTOR" /> },
  { key: "promotion", label: "Product promotion", group: "Brands", render: () => <ProductPromotionReport /> },
  { key: "doctor-products", label: "Doctor-wise brands", group: "Brands", render: () => <DoctorProductsReport /> },
  { key: "deviation", label: "Tour programme deviation", group: "Team", render: () => <TourDeviationReport /> },
  { key: "joint", label: "Joint working", group: "Team", render: () => <JointWorkingReport /> },
  { key: "activity", label: "MR activity", group: "Team", render: () => <MrActivityReport /> },
  { key: "integrity", label: "DCR integrity", group: "Team", render: () => <DcrIntegrityReport /> },
];

function FieldIntelligence() {
  const { data: user } = useCurrentUser();
  const role = normalizeRole(user?.role);
  const isMr = role === "MR";
  const tabs = TABS.filter((t) => !(t.managerOnly && isMr));
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [deepTab] = React.useState(() => consumeDeepLink("/sfa").get("tab"));
  const requested = search.get("tab") || deepTab;
  const active = tabs.find((t) => t.key === requested) || tabs[0];
  const groups = Array.from(new Set(tabs.map((t) => t.group)));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Field Intelligence"
        description={isMr ? "Your own call reports, missed calls, core doctors and brand coverage." : "Sales force reports for everyone who reports to you: calls, coverage, tour programme, brands, joint working and DCR integrity."}
      />
      <label className="block md:hidden">
        <span className="mb-1 block text-[11px] font-semibold text-slate-500">Report</span>
        <select
          value={active.key}
          onChange={(e) => router.replace(`${pathname}?tab=${e.target.value}`, { scroll: false })}
          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {tabs.filter((t) => t.group === g).map((t) => (
                <option key={t.key} value={t.key}>{t.label}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <nav aria-label="Reports" className="hidden md:flex flex-wrap gap-x-5 gap-y-2 rounded-2xl border border-slate-200/80 bg-white/70 p-2 dark:border-white/10 dark:bg-[#161D2F]/60">
        {groups.map((g) => (
          <div key={g} className="flex flex-wrap items-center gap-1">
            <span className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{g}</span>
            {tabs
              .filter((t) => t.group === g)
              .map((t) => (
                <button
                  key={t.key}
                  type="button"
                  aria-current={t.key === active.key ? "page" : undefined}
                  onClick={() => router.replace(`${pathname}?tab=${t.key}`, { scroll: false })}
                  className={cn(
                    "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors",
                    t.key === active.key ? "bg-[#FF6B00] text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5",
                  )}
                >
                  {t.label}
                </button>
              ))}
          </div>
        ))}
      </nav>
      <div key={active.key}>{active.render()}</div>
    </div>
  );
}

export default function FieldIntelligencePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading…</div>}>
      <FieldIntelligence />
    </Suspense>
  );
}
