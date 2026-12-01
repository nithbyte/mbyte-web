"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastTone = "error" | "success";

interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastStore {
  toasts: Toast[];
  push: (toast: Omit<Toast, "id">) => void;
  dismiss: (id: number) => void;
}

const DEDUPE_WINDOW_MS = 5000;
const AUTO_DISMISS_MS = 6000;
const MAX_TOASTS = 3;
const recent = new Map<string, number>();
let nextId = 1;

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (toast) => {
    // Several queries usually fail together (e.g. backend offline): show the message once.
    const key = `${toast.tone}:${toast.title}:${toast.description ?? ""}`;
    const now = Date.now();
    if ((recent.get(key) ?? 0) > now - DEDUPE_WINDOW_MS) return;
    recent.set(key, now);
    set((state) => ({ toasts: [...state.toasts, { ...toast, id: nextId++ }].slice(-MAX_TOASTS) }));
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

/** Imperative helpers usable outside React (e.g. from the React Query cache callbacks). */
export const toast = {
  error: (title: string, description?: string) => useToastStore.getState().push({ tone: "error", title, description }),
  success: (title: string, description?: string) => useToastStore.getState().push({ tone: "success", title, description }),
};

function ToastItem({ item }: { item: Toast }) {
  const dismiss = useToastStore((s) => s.dismiss);

  useEffect(() => {
    const timer = window.setTimeout(() => dismiss(item.id), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [item.id, dismiss]);

  const Icon = item.tone === "error" ? AlertTriangle : CheckCircle2;
  return (
    <div
      role={item.tone === "error" ? "alert" : "status"}
      className={cn(
        "pointer-events-auto flex w-full items-start gap-3 rounded-xl border bg-white p-3.5 shadow-lg dark:bg-[#1E1E1E]",
        item.tone === "error"
          ? "border-rose-200 dark:border-rose-900/60"
          : "border-emerald-200 dark:border-emerald-900/60"
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn("mt-0.5 h-4 w-4 shrink-0", item.tone === "error" ? "text-rose-600" : "text-emerald-600")}
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</p>
        {item.description && (
          <p className="mt-0.5 break-words text-xs leading-relaxed text-slate-600 dark:text-slate-400">{item.description}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => dismiss(item.id)}
        aria-label="Dismiss notification"
        className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] dark:hover:bg-[#2C2C2C] dark:hover:text-slate-200"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-3 z-[1000] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-96"
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} item={t} />
      ))}
    </div>
  );
}
