"use client";

import React from "react";
import Link from "next/link";
import { handOffDeepLink } from "@/lib/deep-link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, Bot, CheckCircle2, ClipboardCheck, Clock, MapPin, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sfaService, type AiSummary } from "@/services/sfaService";
import { cn } from "@/lib/utils";
import { DataTable, Panel, Pill, PctBar, QueryState, RangeFilter, StatTile, Tiles, dateTimeLabel, timeLabel, useRangeState } from "./shared";

// -----------------------------------------------------------------------------
// Manager's ready reckoner
// -----------------------------------------------------------------------------

const STATUS: Record<string, { label: string; tone: "good" | "warn" | "bad" | "neutral" | "info" }> = {
  IN_FIELD: { label: "In field", tone: "good" },
  DAY_ENDED: { label: "Day ended", tone: "info" },
  NOT_STARTED: { label: "Not started", tone: "warn" },
  ON_LEAVE: { label: "On leave", tone: "neutral" },
};

export function ReadyReckoner() {
  const q = useQuery({ queryKey: ["sfa", "reckoner"], queryFn: () => sfaService.readyReckoner(), refetchInterval: 60_000 });
  const d = q.data;
  const approvals = d
    ? [
        { label: "DCRs to approve", n: d.pendingApprovals.dcr, href: "/dcr" },
        { label: "Tour plans to approve", n: d.pendingApprovals.tourPlans, href: "/tour-plans" },
        { label: "Expense claims", n: d.pendingApprovals.expenses, href: "/expenses" },
        { label: "Leave requests", n: d.pendingApprovals.leaves, href: "/attendance" },
        { label: "Location exceptions", n: d.pendingApprovals.locationExceptions, href: "/visits" },
      ]
    : [];
  return (
    <QueryState isLoading={q.isLoading} error={q.error}>
      {d && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Team snapshot for <strong className="text-slate-800 dark:text-slate-200">{new Date(`${d.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</strong> · refreshes every minute
            </span>
            <Button size="sm" variant="outline" onClick={() => q.refetch()} isLoading={q.isFetching}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
            </Button>
          </div>
          <Tiles>
            <StatTile label="Team size" value={d.team.size} />
            <StatTile label="In field now" value={d.team.inField} tone="good" />
            <StatTile label="Not started" value={d.team.notStarted} tone={d.team.notStarted ? "warn" : "good"} />
            <StatTile label="On leave" value={d.team.onLeave} />
            <StatTile label="Calls today" value={`${d.team.callsToday} / ${d.team.plannedToday}`} />
            <StatTile label="Calls this month" value={d.team.callsThisMonth} tone="brand" />
          </Tiles>
          <div className="grid gap-4 xl:grid-cols-4">
            <Panel title="Waiting for you" description="Approvals pending from your team" className="xl:col-span-1">
              <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {approvals.map((a) => (
                  <li key={a.label}>
                    <Link href={a.href} className="flex items-center justify-between px-4 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-white/5">
                      <span className="flex items-center gap-2">
                        <ClipboardCheck className="h-3.5 w-3.5 text-slate-400" />
                        {a.label}
                      </span>
                      <span className={cn("min-w-[1.75rem] rounded-full px-2 py-0.5 text-center text-xs font-bold", a.n ? "bg-[#FF6B00] text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800")}>{a.n}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel title="Team today" description="Attendance, calls and alerts for each person reporting to you" className="xl:col-span-3">
              <DataTable
                rows={d.members}
                rowKey={(r: any) => r.mrId}
                empty="Nobody reports to you yet. Ask your administrator to set up the reporting line."
                columns={[
                  { key: "name", header: "Name", render: (r: any) => (<div><div className="font-semibold">{r.name}</div><div className="text-[10px] text-slate-500">{r.employeeCode} · {r.headquarters}</div></div>), sortValue: (r: any) => r.name },
                  { key: "status", header: "Status", render: (r: any) => (<div className="space-y-0.5"><Pill tone={STATUS[r.status]?.tone}>{STATUS[r.status]?.label ?? r.status}</Pill>{r.punchIn && <div className="text-[10px] text-slate-500">in {timeLabel(r.punchIn)}{r.punchOut ? ` · out ${timeLabel(r.punchOut)}` : ""}</div>}</div>) },
                  { key: "today", header: "Today", align: "right", render: (r: any) => (<span>{r.today.completed} / {r.today.planned}{r.today.inProgress ? <span className="ml-1 text-[10px] text-sky-600">({r.today.inProgress} in call)</span> : null}</span>), sortValue: (r: any) => r.today.completed },
                  { key: "last", header: "Last call", render: (r: any) => (r.lastCallAt ? timeLabel(r.lastCallAt) : "—") },
                  { key: "tomorrow", header: "Tomorrow", align: "right", render: (r: any) => r.tomorrowPlanned, sortValue: (r: any) => r.tomorrowPlanned },
                  { key: "month", header: "Month call avg", align: "right", render: (r: any) => <PctBar value={r.month.callAverage} />, sortValue: (r: any) => r.month.callAverage },
                  { key: "tp", header: "Next month TP", render: (r: any) => (r.nextMonthTourPlan === "APPROVED" ? <Pill tone="good">Approved</Pill> : r.nextMonthTourPlan === "SUBMITTED" ? <Pill tone="info">Submitted</Pill> : <Pill tone="warn">{r.nextMonthTourPlan === "NOT_STARTED" ? "Not started" : r.nextMonthTourPlan.toLowerCase()}</Pill>) },
                  { key: "where", header: "", render: (r: any) => (r.location ? <Link href={`/live-tracking?mrId=${r.mrId}&view=street`} onClick={() => handOffDeepLink(`/live-tracking?mrId=${r.mrId}&view=street`)} className="inline-flex items-center gap-1 text-[#FF6B00] hover:underline"><MapPin className="h-3 w-3" />Where?</Link> : null) },
                  { key: "alerts", header: "Alerts", render: (r: any) => (r.alerts.length ? <ul className="space-y-0.5 text-[11px] text-amber-700 dark:text-amber-300">{r.alerts.map((a: string) => <li key={a} className="flex items-center gap-1"><AlertTriangle className="h-3 w-3 shrink-0" />{a}</li>)}</ul> : <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-label="No alerts" />) },
                ]}
              />
            </Panel>
          </div>
        </div>
      )}
    </QueryState>
  );
}

// -----------------------------------------------------------------------------
// AI consolidation
// -----------------------------------------------------------------------------

/** Renders the small markdown subset the briefing uses: ## headings, - bullets, **bold**. */
function Briefing({ text }: { text: string }) {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <React.Fragment key={i}>{part}</React.Fragment>));
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="ml-4 list-disc space-y-1">
          {list.map((li, i) => (
            <li key={i}>{inline(li)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (/^\s*[-*•]\s+/.test(line)) {
      list.push(line.replace(/^\s*[-*•]\s+/, ""));
      continue;
    }
    flush();
    if (/^#{1,4}\s+/.test(line)) blocks.push(<h3 key={blocks.length} className="mt-4 text-sm font-bold text-slate-900 first:mt-0 dark:text-slate-50">{line.replace(/^#{1,4}\s+/, "")}</h3>);
    else if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <div className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{blocks}</div>;
}

const SUGGESTIONS = ["Which doctors need attention this week?", "Who in my team needs coaching?", "Which brands are being neglected?", "Are we following the tour programme?"];

export function AiConsolidation() {
  const [range, setRange] = useRangeState(30);
  const [focus, setFocus] = React.useState("");
  const m = useMutation<AiSummary, Error, void>({ mutationFn: () => sfaService.aiSummary({ from: range.from, to: range.to, mrId: range.mrId, focus: focus.trim() || undefined }) });
  const r = m.data;
  return (
    <div className="space-y-4">
      <RangeFilter value={range} onChange={setRange} />
      <Panel title="Ask for a briefing" description="AI reads every field report for the period — doctor and chemist calls, missed calls, core doctors, tour programme, brands, joint working and DCR integrity — and writes one summary.">
        <form
          className="space-y-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300" htmlFor="ai-focus">
            Question (optional)
          </label>
          <textarea id="ai-focus" value={focus} onChange={(e) => setFocus(e.target.value)} maxLength={500} rows={2} placeholder="e.g. Which doctors need attention this week?" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => setFocus(s)} className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 hover:border-[#FF6B00] hover:text-[#FF6B00] dark:border-slate-700 dark:text-slate-300">
                {s}
              </button>
            ))}
          </div>
          <Button type="submit" variant="primary" isLoading={m.isPending}>
            <Sparkles className="mr-1.5 h-4 w-4" /> {r ? "Regenerate briefing" : "Generate briefing"}
          </Button>
          {m.isPending && <p className="flex items-center gap-1.5 text-xs text-slate-500"><Clock className="h-3.5 w-3.5" />Reading the reports and writing the briefing — this can take up to a minute.</p>}
        </form>
      </Panel>
      {m.error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">{m.error.message || "The briefing could not be generated."}</p>}
      {r && (
        <>
          <Tiles>
            {r.highlights.map((h) => (
              <StatTile key={h.label} label={h.label} value={h.value} tone={h.tone} />
            ))}
          </Tiles>
          <Panel
            title="Briefing"
            description={`${r.source === "ai" ? "Written by AI" : "Automatic summary"} · ${dateTimeLabel(r.generatedAt)}`}
            actions={r.source === "ai" ? <Pill tone="brand"><Bot className="mr-1 h-3 w-3" />AI</Pill> : <Pill>Rules</Pill>}
          >
            <div className="space-y-3 p-5">
              {r.note && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{r.note}</p>}
              <Briefing text={r.summary} />
              {r.source === "ai" && <p className="pt-2 text-[11px] text-slate-400">AI can make mistakes. Check important numbers in the individual reports.</p>}
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
