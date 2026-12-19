"use client";

import React, { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Tag } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { doctorService } from "@/services/doctorService";
import type { DoctorTaggedProduct } from "@/types";
import { BrandTagPicker } from "./DoctorSfaFields";

/** Shows the brands tagged to a doctor and lets admins, managers and MRs change them. */
export function DoctorBrandTagsCard({ doctorId, doctorName, canEdit = true }: { doctorId: string; doctorName: string; canEdit?: boolean }) {
  const queryClient = useQueryClient();
  const [tags, setTags] = useState<DoctorTaggedProduct[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    doctorService
      .getDoctorProducts(doctorId)
      .then((t) => alive && setTags(t))
      .catch((e) => alive && (setTags([]), setError(e?.message || "Could not load tagged brands")));
    return () => {
      alive = false;
    };
  }, [doctorId]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const next = await doctorService.setDoctorProducts(doctorId, draft);
      setTags(next);
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["doctors"] });
      toast.success("Tagged brands updated", `${next.length} brand${next.length === 1 ? "" : "s"} will be shown to the MR for ${doctorName}.`);
    } catch (e: any) {
      setError(e?.message || "Could not save the tagged brands");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100"><Tag className="h-4 w-4 text-[#FF6B00]" /> Tagged brands</h2>
            <p className="text-xs text-slate-500">Only these brands are shown to the MR while visiting {doctorName}.</p>
          </div>
          {canEdit && !editing && (
            <Button size="sm" variant="outline" onClick={() => { setDraft((tags || []).map((t) => t.productId)); setEditing(true); }} disabled={tags === null}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit brands
            </Button>
          )}
        </div>
        {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}
        {editing ? (
          <>
            <BrandTagPicker value={draft} onChange={setDraft} />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
              <Button size="sm" variant="primary" onClick={save} isLoading={saving}>Save brands</Button>
            </div>
          </>
        ) : tags === null ? (
          <p className="text-xs text-slate-500">Loading…</p>
        ) : tags.length === 0 ? (
          <p className="text-xs text-slate-500">No brands tagged yet. The MR sees the whole catalog during visits.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <span key={t.productId} className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-[#C2410C] dark:border-orange-900/60 dark:bg-[#FF6B00]/10 dark:text-orange-300">
                {t.brandName} <span className="font-normal text-slate-500">{t.genericName}</span>
              </span>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
