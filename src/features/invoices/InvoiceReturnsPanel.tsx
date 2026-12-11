"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { invoiceService } from "@/services/invoiceService";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Invoice } from "@/types/invoice";

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const inr = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Opens a printable GST tax invoice in a new window. */
export function printInvoice(inv: Invoice) {
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) return;
  const gst = inv.gst;
  const taxRows =
    gst?.supply === "INTER_STATE"
      ? `<tr><td>IGST</td><td>${inr(gst.igst)}</td></tr>`
      : gst?.supply === "INTRA_STATE"
        ? `<tr><td>CGST</td><td>${inr(gst.cgst)}</td></tr><tr><td>SGST</td><td>${inr(gst.sgst)}</td></tr>`
        : `<tr><td>GST</td><td>${inr(inv.taxAmount)}</td></tr>`;
  const lines = (inv.lines || [])
    .map(
      (l, i) =>
        `<tr><td>${i + 1}</td><td>${esc(l.productName)}</td><td>${l.quantity}</td><td>${inr(l.unitPrice)}</td><td>${l.discount}%</td><td>${l.taxRate}%</td><td>${inr(l.lineTotal)}</td></tr>`,
    )
    .join("");
  w.document.write(`<!doctype html><html><head><title>${esc(inv.invoiceNumber)}</title><style>
    body{font-family:Arial,sans-serif;font-size:12px;color:#111;margin:24px}
    h1{font-size:18px;margin:0 0 4px} table{width:100%;border-collapse:collapse;margin-top:12px}
    th,td{border:1px solid #999;padding:6px;text-align:left} th{background:#f1f1f1}
    .row{display:flex;justify-content:space-between;gap:24px} .tot{width:45%;margin-left:auto}
    .tot td:last-child{text-align:right} .muted{color:#555}
  </style></head><body>
    <h1>TAX INVOICE</h1>
    <div class="row">
      <div><b>${esc(inv.seller?.name)}</b><br>${esc(inv.seller?.address)}<br>${inv.seller?.phone ? "Ph: " + esc(inv.seller.phone) + "<br>" : ""}GSTIN: ${esc(inv.seller?.gstin || "Not set (add it in Settings)")}</div>
      <div>Invoice #: <b>${esc(inv.invoiceNumber)}</b><br>Date: ${esc(inv.invoiceDate)}<br>Due: ${esc(inv.dueDate)}${inv.order ? "<br>Order: " + esc(inv.order.orderNumber) : ""}</div>
    </div>
    <p><b>Bill to:</b> ${esc(inv.customerName)}<br>${esc(inv.buyerAddress)}<br>GSTIN: ${esc(gst?.buyerGstin || "Unregistered")}</p>
    <p class="muted">Supply: ${gst?.supply === "INTER_STATE" ? "Inter-state (IGST)" : gst?.supply === "INTRA_STATE" ? "Intra-state (CGST + SGST)" : "State not known"}</p>
    <table><thead><tr><th>#</th><th>Product</th><th>Qty</th><th>Rate</th><th>Disc</th><th>GST</th><th>Amount</th></tr></thead><tbody>${lines || '<tr><td colspan="7">No line items (invoice not generated from an order)</td></tr>'}</tbody></table>
    <table class="tot">
      <tr><td>Taxable value</td><td>${inr(inv.subtotalAmount)}</td></tr>
      ${taxRows}
      <tr><td><b>Invoice total</b></td><td><b>${inr(inv.totalAmount)}</b></td></tr>
      ${inv.creditedAmount ? `<tr><td>Less returns (credit notes)</td><td>-${inr(inv.creditedAmount)}</td></tr>` : ""}
      <tr><td>Paid</td><td>${inr(inv.paidAmount)}</td></tr>
      <tr><td><b>Balance due</b></td><td><b>${inr(inv.balanceAmount)}</b></td></tr>
    </table>
  </body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

/** Credit notes on an invoice, a form to record a sales return, and the print button. */
export function InvoiceReturnsPanel({ invoice, onChanged }: { invoice: Invoice; onChanged: (inv: Invoice) => void }) {
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const returned = new Map<string, number>();
  for (const cn of invoice.creditNotes || []) for (const it of cn.items || []) returned.set(it.productId, (returned.get(it.productId) || 0) + Number(it.quantity));
  const lines = invoice.lines || [];
  const items = Object.entries(qty)
    .map(([productId, q]) => ({ productId, quantity: parseInt(q, 10) }))
    .filter((i) => i.quantity > 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setDone("");
    setSaving(true);
    try {
      const updated = await invoiceService.createCreditNote(invoice.id, { reason: reason.trim(), items, restock });
      onChanged(updated);
      setDone("Return recorded. The invoice balance and stockist stock were updated.");
      setQty({});
      setReason("");
      setOpen(false);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || err.response?.data?.message || err.message || "Could not record the return");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border-t pt-3 space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Returns (Credit Notes)</h4>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => printInvoice(invoice)}>
            Print Invoice
          </Button>
          {lines.length > 0 && invoice.status !== "CANCELLED" && (
            <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => setOpen((o) => !o)}>
              {open ? "Cancel Return" : "Record Return"}
            </Button>
          )}
        </div>
      </div>
      {!!invoice.creditedAmount && (
        <p className="text-xs">
          Credited by returns: <span className="font-semibold">{formatCurrency(invoice.creditedAmount)}</span>
        </p>
      )}
      {done && <p className="text-xs text-emerald-600">{done}</p>}
      {(invoice.creditNotes || []).map((cn) => (
        <div key={cn.id} className="text-xs flex justify-between gap-2 rounded border p-2">
          <span>
            <span className="font-mono">{cn.creditNoteNumber}</span> · {formatDate(cn.noteDate)} · {cn.reason}{" "}
            {cn.restocked ? <Badge variant="info">Restocked</Badge> : <Badge variant="secondary">Not restocked</Badge>}
            <span className="block text-muted-foreground">
              {(cn.items || []).map((i) => `${i.productName} × ${i.quantity}`).join(", ")}
            </span>
          </span>
          <span className="font-semibold whitespace-nowrap">-{formatCurrency(cn.totalAmount)}</span>
        </div>
      ))}
      {open && (
        <form onSubmit={submit} className="space-y-2 rounded-lg border p-3">
          {lines.map((l) => {
            const left = l.quantity - (returned.get(l.productId) || 0);
            return (
              <div key={l.productId} className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor={`ret-${l.productId}`} className="flex-1">
                  {l.productName} <span className="text-muted-foreground">(billed {l.quantity}, can return {left})</span>
                </label>
                <Input
                  id={`ret-${l.productId}`}
                  type="number"
                  min={0}
                  max={left}
                  disabled={left <= 0}
                  value={qty[l.productId] || ""}
                  onChange={(e) => setQty({ ...qty, [l.productId]: e.target.value })}
                  className="h-7 w-24 text-xs"
                />
              </div>
            );
          })}
          <Input placeholder="Reason (required), e.g. Near expiry, Damaged, Wrong product" value={reason} onChange={(e) => setReason(e.target.value)} required className="h-8 text-xs" />
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
            Put the goods back into the stockist&apos;s sellable stock (untick for expired or damaged goods)
          </label>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={saving || !items.length || !reason.trim()}>
              {saving ? "Saving..." : "Save Return"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
