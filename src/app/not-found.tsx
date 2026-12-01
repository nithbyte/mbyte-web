import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-[#FF6B00] dark:bg-orange-950/30">
        <Compass className="h-7 w-7" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#FF6B00]">404</p>
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Page not found</h1>
        <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">
          The page you are looking for does not exist or has moved.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center rounded-lg bg-[#FF6B00] px-4 text-sm font-medium text-white shadow-sm hover:bg-[#F45100] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] focus-visible:ring-offset-2"
        >
          Go to dashboard
        </Link>
        <Link
          href="/login"
          className="inline-flex h-9 items-center rounded-lg border border-[#E5E1D9] bg-white px-4 text-sm font-medium text-slate-700 shadow-xs hover:bg-[#F5F3EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] focus-visible:ring-offset-2 dark:border-[#333333] dark:bg-[#242424] dark:text-slate-200"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
