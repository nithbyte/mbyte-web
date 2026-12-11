"use client";

import React, { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient } from "@/lib/api-client";

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;

/** Company GSTIN: printed on tax invoices and used to decide CGST + SGST vs IGST. */
export function CompanyGstinCard({ organizationId }: { organizationId: string }) {
  const [gstin, setGstin] = useState("");
  const [saved, setSaved] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get<any>(`/organizations/${organizationId}`)
      .then((org) => {
        setGstin(org?.gstin || "");
        setSaved(org?.gstin || "");
      })
      .catch(() => setMsg({ ok: false, text: "Could not load the company GSTIN." }));
  }, [organizationId]);

  const value = gstin.trim().toUpperCase();
  const valid = value === "" || GSTIN_RE.test(value);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const org = await apiClient.put<any>(`/organizations/${organizationId}`, { gstin: value || null });
      setSaved(org?.gstin || "");
      setGstin(org?.gstin || "");
      setMsg({ ok: true, text: "GSTIN saved. New invoice prints use it." });
    } catch (err: any) {
      setMsg({ ok: false, text: err.response?.data?.error?.message || err.response?.data?.message || err.message || "Could not save" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-bold">Company GSTIN</CardTitle>
        <CardDescription>Printed on tax invoices. Its state code decides CGST + SGST (same state) or IGST (other state).</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-2 text-xs">
          <label htmlFor="company-gstin" className="text-slate-500 block">GSTIN (15 characters)</label>
          <div className="flex gap-2">
            <Input id="company-gstin" value={gstin} onChange={(e) => setGstin(e.target.value)} placeholder="33ABCDE1234F1Z5" maxLength={15} className="h-8 text-xs font-mono uppercase" />
            <Button type="submit" size="sm" disabled={saving || !valid || value === saved}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
          {!valid && <p className="text-rose-600">Enter a valid GSTIN, e.g. 33ABCDE1234F1Z5.</p>}
          {msg && <p className={msg.ok ? "text-emerald-600" : "text-rose-600"}>{msg.text}</p>}
        </form>
      </CardContent>
    </Card>
  );
}
