"use client";

import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, GitBranch, Pencil, Plus, Settings2, Trash2, UserCog, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { useCurrentUser } from "@/hooks";
import { normalizeRole } from "@/types";
import { cn } from "@/lib/utils";
import { sfaService, type HierarchyConfig, type HierarchyNode } from "@/services/sfaService";
import { Panel, Pill, QueryState, StatTile, Tiles } from "@/features/sfa/shared";

const LEVEL_COLORS = ["bg-sky-500", "bg-violet-500", "bg-[#FF6B00]", "bg-emerald-600", "bg-rose-500", "bg-slate-700"];

function flatten(nodes: HierarchyNode[]): HierarchyNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children)]);
}

function countDownline(n: HierarchyNode): number {
  return n.children.reduce((a, c) => a + 1 + countDownline(c), 0);
}

function NodeRow({ node, depth, onEdit, canEdit, query }: { node: HierarchyNode; depth: number; onEdit: (n: HierarchyNode) => void; canEdit: boolean; query: string }) {
  const [open, setOpen] = React.useState(depth < 2);
  const has = node.children.length > 0;
  const matches = !query || `${node.name} ${node.email} ${node.employeeCode} ${node.headquarters}`.toLowerCase().includes(query);
  const childMatches = !query || flatten(node.children).some((c) => `${c.name} ${c.email} ${c.employeeCode} ${c.headquarters}`.toLowerCase().includes(query));
  if (!matches && !childMatches) return null;
  const expanded = open || (!!query && childMatches);
  return (
    <li>
      <div className={cn("group flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-white/5", !matches && "opacity-60")} style={{ paddingLeft: depth * 22 + 8 }}>
        <button type="button" onClick={() => setOpen(!open)} className={cn("flex h-5 w-5 items-center justify-center rounded text-slate-400", !has && "invisible")} aria-label={expanded ? `Collapse ${node.name}` : `Expand ${node.name}`} aria-expanded={expanded}>
          {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white", LEVEL_COLORS[node.level] || "bg-slate-500")}>
          {node.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <span className="font-semibold text-slate-900 dark:text-slate-50">{node.name}</span>
            <Pill tone={node.level === 0 ? "info" : "brand"}>{node.levelLabel}</Pill>
            {node.status !== "ACTIVE" && <Pill tone="neutral">{node.status.toLowerCase()}</Pill>}
          </div>
          <div className="truncate text-[11px] text-slate-500">
            {node.employeeCode} · {node.headquarters}
            {node.territoryName ? ` · ${node.territoryName}` : ""}
            {has ? ` · ${node.children.length} direct, ${countDownline(node)} total` : ""}
          </div>
        </div>
        {canEdit && (
          <Button size="sm" variant="ghost" className="opacity-70 group-hover:opacity-100" onClick={() => onEdit(node)} aria-label={`Change reporting for ${node.name}`}>
            <UserCog className="mr-1 h-3.5 w-3.5" /> Change
          </Button>
        )}
      </div>
      {has && expanded && (
        <ul>
          {node.children.map((c) => (
            <NodeRow key={c.mrId} node={c} depth={depth + 1} onEdit={onEdit} canEdit={canEdit} query={query} />
          ))}
        </ul>
      )}
    </li>
  );
}

function AssignDialog({ node, config, all, onClose }: { node: HierarchyNode | null; config: HierarchyConfig; all: HierarchyNode[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [level, setLevel] = React.useState(0);
  const [managerId, setManagerId] = React.useState<string>("");
  React.useEffect(() => {
    if (node) {
      setLevel(node.level);
      setManagerId(node.managerId || "");
    }
  }, [node]);
  const top = config.levels.length - 1;
  const descendants = React.useMemo(() => new Set(node ? flatten(node.children).map((n) => n.mrId) : []), [node]);
  const candidates = all.filter((p) => node && p.mrId !== node.mrId && !descendants.has(p.mrId) && (config.strictChain ? p.level === level + 1 : p.level > level));
  const save = useMutation({
    mutationFn: () => sfaService.assignReporting(node!.mrId, { level, managerId: level >= top ? null : managerId || null }),
    onSuccess: () => {
      toast.success("Reporting line updated", `${node!.name} is now ${config.levels.find((l) => l.level === level)?.label}.`);
      qc.invalidateQueries({ queryKey: ["hierarchy"] });
      qc.invalidateQueries({ queryKey: ["sfa"] });
      onClose();
    },
    onError: (e: any) => toast.error("Could not change the reporting line", e?.message),
  });
  if (!node) return null;
  const tooLowForReports = node.children.some((c) => (config.strictChain ? c.level !== level - 1 : c.level >= level));
  return (
    <Modal isOpen={!!node} onClose={onClose} title={`Reporting for ${node.name}`} description="Choose their level and who they report to. Their login role changes with the level (MR or Manager).">
      <form
        className="space-y-4 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <label className="block">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Level</span>
          <select value={level} onChange={(e) => { setLevel(Number(e.target.value)); setManagerId(""); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
            {config.levels.map((l) => (
              <option key={l.level} value={l.level}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        {level < top ? (
          <label className="block">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Reports to</span>
            <select value={managerId} onChange={(e) => setManagerId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
              <option value="">— Not assigned yet —</option>
              {candidates.map((c) => (
                <option key={c.mrId} value={c.mrId}>
                  {c.name} — {c.levelLabel} ({c.headquarters})
                </option>
              ))}
            </select>
            {candidates.length === 0 && (
              <span className="mt-1 block text-[11px] text-amber-600">
                Nobody is at the {config.strictChain ? config.levels.find((l) => l.level === level + 1)?.label : "higher"} level yet. Promote someone first.
              </span>
            )}
          </label>
        ) : (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300">The top level reports directly to the company admin.</p>
        )}
        {tooLowForReports && level !== node.level && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{node.name} has people reporting to them who would not fit under this level. Move them first.</p>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-white/5">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" size="sm" isLoading={save.isPending}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

function ConfigDialog({ open, config, onClose }: { open: boolean; config: HierarchyConfig; onClose: () => void }) {
  const qc = useQueryClient();
  const [draft, setDraft] = React.useState<HierarchyConfig>(config);
  React.useEffect(() => {
    if (open) setDraft(config);
  }, [open, config]);
  const save = useMutation({
    mutationFn: () => sfaService.updateHierarchyConfig({ ...draft, levels: draft.levels.map((l, i) => ({ ...l, level: i })) }),
    onSuccess: () => {
      toast.success("Hierarchy settings saved");
      qc.invalidateQueries({ queryKey: ["hierarchy"] });
      onClose();
    },
    onError: (e: any) => toast.error("Could not save", e?.message),
  });
  const setLevel = (i: number, patch: Partial<HierarchyConfig["levels"][number]>) => setDraft({ ...draft, levels: draft.levels.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  return (
    <Modal isOpen={open} onClose={onClose} title="Hierarchy settings" description="Name the levels of your sales organisation and decide how approvals flow." maxWidth="xl">
      <form
        className="space-y-5 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div>
          <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">Levels (bottom to top)</div>
          <ol className="space-y-2">
            {draft.levels.map((l, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white", LEVEL_COLORS[i] || "bg-slate-500")}>{i}</span>
                <Input value={l.label} onChange={(e) => setLevel(i, { label: e.target.value })} aria-label={`Level ${i} name`} placeholder="e.g. Area Manager" className="flex-1" required minLength={2} maxLength={60} />
                <Input value={l.shortLabel} onChange={(e) => setLevel(i, { shortLabel: e.target.value.toUpperCase() })} aria-label={`Level ${i} short name`} placeholder="AM" className="w-20" required maxLength={8} />
                <Button type="button" size="icon" variant="ghost" disabled={i === 0 || draft.levels.length <= 2 || i !== draft.levels.length - 1} onClick={() => setDraft({ ...draft, levels: draft.levels.slice(0, -1) })} aria-label="Remove top level">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ol>
          {draft.levels.length < 6 && (
            <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => setDraft({ ...draft, levels: [...draft.levels, { level: draft.levels.length, label: "", shortLabel: "" }] })}>
              <Plus className="mr-1 h-3.5 w-3.5" /> Add a level on top
            </Button>
          )}
          <p className="mt-1 text-[11px] text-slate-500">Level 0 is always the field representative. Everyone at the top level reports to the company admin. You can only remove the top level when nobody is in it.</p>
        </div>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={draft.strictChain} onChange={(e) => setDraft({ ...draft, strictChain: e.target.checked })} className="mt-1 h-4 w-4 accent-[#FF6B00]" />
          <span>
            <span className="font-semibold">Strict chain</span>
            <span className="block text-xs text-slate-500">Each person reports to someone exactly one level above (MR → Area Manager → Regional Manager). Turn off to allow skipping a level.</span>
          </span>
        </label>
        <label className="block">
          <span className="text-xs font-semibold">Who can approve DCRs, tour plans, leave and expenses</span>
          <select value={draft.approvalAuthority} onChange={(e) => setDraft({ ...draft, approvalAuthority: e.target.value as HierarchyConfig["approvalAuthority"] })} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
            <option value="ANY_SUPERIOR">Anyone above them in the chain</option>
            <option value="DIRECT_MANAGER">Only their direct manager</option>
          </select>
        </label>
        <label className="block">
          <span className="text-xs font-semibold">Expense approval levels</span>
          <select value={draft.expenseApprovalLevels} onChange={(e) => setDraft({ ...draft, expenseApprovalLevels: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
            {Array.from({ length: Math.max(1, draft.levels.length - 1) }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "1 — direct manager approves" : `${n} — ${draft.levels.slice(1, n + 1).map((l) => l.shortLabel || l.label).join(" then ")}`}
              </option>
            ))}
          </select>
          <span className="mt-0.5 block text-[11px] text-slate-500">A claim stays &ldquo;submitted&rdquo; until every level has approved it. Admins can always approve.</span>
        </label>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-white/5">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" size="sm" isLoading={save.isPending}>Save settings</Button>
        </div>
      </form>
    </Modal>
  );
}

function MyReportingLine() {
  const q = useQuery({ queryKey: ["hierarchy", "me"], queryFn: () => sfaService.hierarchyMe() });
  const me = q.data;
  return (
    <div className="space-y-4">
      <PageHeader title="My Reporting Line" description="Who approves your DCRs, tour plans, leave and expense claims." />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {me && (
          <Panel title="Reporting chain" description="Approvals go to your direct manager first, then up the chain as your company has configured.">
            {me.chain.length === 0 ? (
              <p className="px-4 py-6 text-xs text-slate-500">You don&apos;t have a manager assigned yet, so your company admin approves your requests.</p>
            ) : (
              <ol className="space-y-1 p-3">
                {[...me.chain].reverse().map((p, i, arr) => (
                  <li key={p.mrId} className="flex items-center gap-3 rounded-xl px-2 py-1.5" style={{ paddingLeft: i * 22 + 8 }}>
                    <span className={cn("flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-white", LEVEL_COLORS[p.level] || "bg-slate-500")}>
                      {p.name.split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase()}
                    </span>
                    <span className="text-sm font-semibold">{p.name}</span>
                    <Pill tone="brand">{me.levels?.find((l) => l.level === p.level)?.label || p.designation}</Pill>
                    {i === arr.length - 1 && <span className="text-[11px] text-slate-500">your direct manager</span>}
                  </li>
                ))}
                <li className="flex items-center gap-3 rounded-xl bg-orange-50 px-2 py-1.5 dark:bg-orange-950/30" style={{ paddingLeft: me.chain.length * 22 + 8 }}>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-500 text-[10px] font-bold text-white">You</span>
                  <span className="text-sm font-semibold">You</span>
                </li>
              </ol>
            )}
          </Panel>
        )}
      </QueryState>
      <p className="flex items-center gap-1 text-[11px] text-slate-400"><Pencil className="h-3 w-3" />Only your company admin can change reporting lines.</p>
    </div>
  );
}

export default function HierarchyPage() {
  const { data: user } = useCurrentUser();
  const role = normalizeRole(user?.role);
  if (!user) return null;
  if (role === "MR") return <MyReportingLine />;
  return <TeamHierarchy role={role} />;
}

function TeamHierarchy({ role }: { role: string }) {
  const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN";
  const q = useQuery({ queryKey: ["hierarchy", "tree"], queryFn: () => sfaService.hierarchyTree() });
  const [editing, setEditing] = React.useState<HierarchyNode | null>(null);
  const [configOpen, setConfigOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const t = q.data;
  const all = t ? flatten([...t.roots, ...t.unassigned]) : [];
  const query = search.trim().toLowerCase();
  return (
    <div className="space-y-4">
      <PageHeader
        title="Reporting Hierarchy"
        description={isAdmin ? "Who reports to whom. MRs report to Area Managers, Area Managers to Regional Managers, Regional Managers to you. Managers see and approve only their own team." : "Your team and reporting line."}
        actions={isAdmin && t ? <Button size="sm" variant="outline" onClick={() => setConfigOpen(true)}><Settings2 className="mr-1.5 h-3.5 w-3.5" />Hierarchy settings</Button> : undefined}
      />
      <QueryState isLoading={q.isLoading} error={q.error}>
        {t && (
          <>
            <Tiles>
              {t.counts
                .slice()
                .reverse()
                .map((c) => (
                  <StatTile key={c.level} label={c.label} value={c.count} />
                ))}
              <StatTile label="Not assigned" value={t.unassigned.length} tone={t.unassigned.length ? "warn" : "good"} hint="No manager yet" />
            </Tiles>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="flex items-center gap-1"><GitBranch className="h-3.5 w-3.5" />{t.config.levels.map((l) => l.label).join(" → ")} → Company admin</span>
              <span>·</span>
              <span>{t.config.strictChain ? "Strict chain" : "Levels can be skipped"}</span>
              <span>·</span>
              <span>Approvals by {t.config.approvalAuthority === "ANY_SUPERIOR" ? "anyone above" : "direct manager only"}</span>
              <span>·</span>
              <span>{t.config.expenseApprovalLevels}-level expense approval</span>
            </div>
            <div className="grid gap-4 xl:grid-cols-3">
              <Panel title="Organisation chart" className="xl:col-span-2" actions={<Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a person…" className="h-8 w-48 text-xs" aria-label="Find a person" />}>
                {t.roots.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-slate-500">
                    Nobody is at the top level yet. {isAdmin ? <>Use <strong>Change</strong> on someone below to make them a {t.config.levels[t.config.levels.length - 1]?.label}.</> : null}
                  </p>
                ) : (
                  <ul className="p-2">
                    {t.roots.map((n) => (
                      <NodeRow key={n.mrId} node={n} depth={0} onEdit={setEditing} canEdit={isAdmin} query={query} />
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel title="Waiting for a manager" description="People with no one to report to. Their approvals fall to the admin.">
                {t.unassigned.length === 0 ? (
                  <p className="flex items-center gap-2 px-4 py-6 text-xs text-slate-500"><Users className="h-4 w-4" />Everyone has a reporting line.</p>
                ) : (
                  <ul className="p-2">
                    {t.unassigned.map((n) => (
                      <NodeRow key={n.mrId} node={n} depth={0} onEdit={setEditing} canEdit={isAdmin} query={query} />
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
            {isAdmin && (
              <>
                <AssignDialog node={editing} config={t.config} all={all} onClose={() => setEditing(null)} />
                <ConfigDialog open={configOpen} config={t.config} onClose={() => setConfigOpen(false)} />
              </>
            )}
          </>
        )}
      </QueryState>
      {!isAdmin && <p className="flex items-center gap-1 text-[11px] text-slate-400"><Pencil className="h-3 w-3" />Only your company admin can change reporting lines.</p>}
    </div>
  );
}
