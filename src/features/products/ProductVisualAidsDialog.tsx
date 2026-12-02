"use client";

import React from "react";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import type { Product } from "@/types";
import { ExternalLink, Upload, Loader2, Trash2, FileText } from "lucide-react";
import { useVisualAids } from "@/hooks/useProducts";
import { openFile, formatFileSize } from "@/lib/open-file";

interface ProductVisualAidsDialogProps {
  product: Product | null;
  onClose: () => void;
  onOpenUploadVA?: (product: Product) => void;
  onDeleteVisualAid?: (id: string) => Promise<any>;
  isDeleting?: boolean;
}

export const ProductVisualAidsDialog: React.FC<ProductVisualAidsDialogProps> = ({
  product,
  onClose,
  onOpenUploadVA,
  onDeleteVisualAid,
  isDeleting,
}) => {
  const { data: fetchedVisualAids, isLoading } = useVisualAids(
    product?.id ? { productId: product.id } : undefined
  );

  // Strictly isolate visual aids belonging exclusively to this specific product
  const productAids = (fetchedVisualAids || product?.visualAids || []).filter(
    (va) => va.productId === product?.id
  );

  return (
    <Modal
      isOpen={Boolean(product)}
      onClose={onClose}
      title={`Clinical Visual Aids: ${product?.name}`}
      description="Interactive detailing presentations, clinical trial evidence, and promotional collateral for medical representatives."
    >
      <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
        {isLoading ? (
          <div className="py-8 flex flex-col items-center justify-center space-y-2 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-sky-600" />
            <p className="text-xs">Loading product visual aids...</p>
          </div>
        ) : productAids.length > 0 ? (
          <div className="grid grid-cols-1 gap-3">
            {productAids.map((va) => (
              <div
                key={va.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-start gap-3"
              >
                <div className="h-16 w-16 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 shrink-0 flex items-center justify-center">
                  {va.type === "IMAGE" && (va.thumbnailUrl || va.fileUrl) ? (
                    <img
                      src={va.thumbnailUrl || va.fileUrl}
                      alt={va.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <FileText className="h-7 w-7 text-amber-600" />
                  )}
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-100 dark:bg-amber-950 dark:text-amber-300 px-1.5 py-0.5 rounded">
                      {va.type} Deck
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-mono text-slate-400">
                        v{va.version}{va.publishedDate || va.publishedAt ? ` • ${formatDate(va.publishedDate || va.publishedAt || "")}` : ""}
                      </span>
                      {onDeleteVisualAid && (
                        <button
                          type="button"
                          onClick={() => onDeleteVisualAid(va.id)}
                          disabled={isDeleting}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Remove visual aid from this product"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <h4 className="font-bold text-xs text-slate-900 dark:text-white">
                    {va.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {va.description || "Product clinical evidence detailing deck for healthcare professional detailing."}
                  </p>
                  <div className="pt-2 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-400">
                      {formatFileSize(va.fileSizeBytes) || "Optimized for Tablet"}
                    </span>
                    <button
                      type="button"
                      onClick={() => openFile(va.fileUrl)}
                      className="inline-flex items-center gap-1 rounded text-xs font-semibold text-sky-600 hover:text-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                    >
                      <span>Open Detailing Deck</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center space-y-3">
            <p className="text-xs text-slate-500">
              No visual aids uploaded for this product formulation yet.
            </p>
            {onOpenUploadVA && product && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onClose();
                  onOpenUploadVA(product);
                }}
                className="gap-1.5 text-xs mx-auto"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Visual Aid for {product.name}
              </Button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
          {onOpenUploadVA && product && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onOpenUploadVA(product);
              }}
              className="gap-1.5 text-xs"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Another Deck
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="ml-auto"
          >
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
