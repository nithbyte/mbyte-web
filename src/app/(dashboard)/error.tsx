"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ErrorState } from "@/components/ui/error-state";

/**
 * Route-level error boundary for every dashboard page. Without it a render error in any page
 * blanked the whole portal; now the sidebar/header stay usable and the user can retry.
 */
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("Dashboard page crashed:", error);
  }, [error]);

  const message =
    error instanceof Error && error.message && process.env.NODE_ENV !== "production"
      ? error.message
      : "This page hit an unexpected problem. Your data is safe. Try again, or go back to the overview.";

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-4">
      <ErrorState title="Something went wrong on this page" description={message} onRetry={retry} className="w-full" />
      <Link
        href="/dashboard"
        className="text-xs font-semibold text-[#FF6B00] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] rounded"
      >
        Back to overview
      </Link>
    </div>
  );
}
