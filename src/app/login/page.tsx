"use client";

import Link from "next/link";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { useLogin, useSelectCompany } from "@/hooks";
import { normalizeRole } from "@/types";
import { MByteLogo } from "@/components/ui/mbyte-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getTenantSubdomain, buildTenantSubdomainUrl, getRootDomain, buildRootLoginUrl } from "@/lib/subdomain";
import { tokenStorage } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const loginMutation = useLogin();
  const selectCompanyMutation = useSelectCompany();

  // Form Fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Multi-Company Selection State (if user account has access to multiple tenants)
  const [multiCompanyData, setMultiCompanyData] = useState<{
    selectionToken: string;
    availableCompanies: Array<{
      id: string;
      name: string;
      slug: string;
      code: string;
      logoUrl?: string;
      role?: string;
    }>;
  } | null>(null);

  // Redirect to canonical root domain if accessed directly on a tenant subdomain, or redirect to dashboard if already authenticated
  useEffect(() => {
    if (typeof window !== "undefined") {
      const searchParams = new URLSearchParams(window.location.search);
      const isLoggedOutParam = searchParams.has("logged_out") || searchParams.has("logout");
      const tenantParam = searchParams.get("tenant");

      // If arrived via logout redirect or explicit logged_out flag, strictly purge all tokens and stored tenant data
      if (isLoggedOutParam) {
        tokenStorage.clearTokens();
        try {
          window.localStorage.removeItem("mbyte_tenant_slug");
          window.localStorage.removeItem("mbyte_auth_user");
          window.localStorage.removeItem("mbyte_selected_org_id");
        } catch {}
      }

      const token = tokenStorage.getAccessToken();
      const currentSubdomain = getTenantSubdomain();

      // If user is already authenticated, route them to dashboard
      // BUT NEVER auto-redirect if this was a logout action or if a tenant query param is specified
      if (token && !isLoggedOutParam) {
        const storedSlug = window.localStorage.getItem("mbyte_tenant_slug");
        // If the URL explicitly requests a specific tenant, ensure we don't bounce unless it matches
        if (tenantParam && storedSlug && tenantParam.toLowerCase() !== storedSlug.toLowerCase()) {
          return;
        }

        // Only auto-redirect to tenant subdomain if we're ALREADY on the root domain
        // AND the stored slug doesn't match a super-admin session (super admins have no slug)
        if (storedSlug && !currentSubdomain) {
          // Safety: don't redirect if slug looks like a superadmin session leftover
          // Check the Zustand-persisted user role before blindly redirecting
          try {
            const authStore = window.localStorage.getItem("mbyte_auth_user");
            const parsed = authStore ? JSON.parse(authStore) : null;
            const persistedRole = parsed?.state?.user?.role;
            if (persistedRole === "SUPER_ADMIN") {
              // Superadmin has no tenant subdomain — go to companies management
              router.replace("/companies");
              return;
            }
          } catch {}
          window.location.replace(buildTenantSubdomainUrl(storedSlug, "/"));
        } else {
          router.replace("/");
        }
        return;
      }

      // If there is no valid token, purge any orphaned tenant keys left behind on the root domain
      if (!token) {
        try {
          window.localStorage.removeItem("mbyte_admin_access_token");
          window.localStorage.removeItem("mbyte_admin_refresh_token");
          window.localStorage.removeItem("mbyte_tenant_slug");
          window.localStorage.removeItem("mbyte_auth_user");
          window.localStorage.removeItem("mbyte_selected_org_id");
        } catch {}
      }

      // If landed on a tenant subdomain without auth, redirect to root login with tenant hint
      if (currentSubdomain) {
        window.location.replace(buildRootLoginUrl(currentSubdomain));
        return;
      }
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim()) {
      setErrorMsg("Please enter your work email address.");
      return;
    }
    if (!password) {
      setErrorMsg("Please enter your password.");
      return;
    }

    try {
      const result = await loginMutation.mutateAsync({
        email: email.trim(),
        password,
      });

      if (result.requiresCompanySelection && result.selectionToken && result.availableCompanies) {
        setMultiCompanyData({
          selectionToken: result.selectionToken,
          availableCompanies: result.availableCompanies,
        });
        return;
      }

      if (result.user) {
        const canonicalRole = normalizeRole(result.user.role);
        let targetPath = "/";
        if (canonicalRole === "SUPER_ADMIN") {
          targetPath = "/companies";
        } else if (canonicalRole === "MR") {
          targetPath = "/visits";
        } else if (canonicalRole === "ADMIN" || canonicalRole === "TERRITORY_MANAGER") {
          targetPath = "/dashboard";
        }

        const orgSlug =
          result.user?.organization?.slug ||
          (result.user?.organizationName
            ? result.user.organizationName.toLowerCase().replace(/[^a-z0-9]/g, "")
            : null);
        const currentSubdomain = getTenantSubdomain();

        if (typeof window !== "undefined" && orgSlug) {
          try {
            window.localStorage.setItem("mbyte_tenant_slug", orgSlug);
          } catch {}
        }

        // Redirect tenant users to their dedicated tenant subdomain portal (in production environments)
        const isLocalHost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname.startsWith("127."));
        if (!isLocalHost && orgSlug && canonicalRole !== "SUPER_ADMIN" && currentSubdomain !== orgSlug) {
          const destinationUrl = buildTenantSubdomainUrl(orgSlug, targetPath);
          window.location.replace(destinationUrl);
          return;
        }

        router.replace(targetPath);
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          "Authentication failed. Please verify your credentials."
      );
    }
  };

  const handleSelectCompany = async (companyId: string) => {
    if (!multiCompanyData) return;
    setErrorMsg(null);

    try {
      const { user } = await selectCompanyMutation.mutateAsync({
        organizationId: companyId,
        selectionToken: multiCompanyData.selectionToken,
      });

      const canonicalRole = normalizeRole(user.role);
      let targetPath = "/";
      if (canonicalRole === "SUPER_ADMIN") {
        targetPath = "/companies";
      } else if (canonicalRole === "MR") {
        targetPath = "/visits";
      } else if (canonicalRole === "ADMIN" || canonicalRole === "TERRITORY_MANAGER") {
        targetPath = "/dashboard";
      }

      const selectedCompany = multiCompanyData.availableCompanies.find((c) => c.id === companyId);
      const orgSlug =
        user.organization?.slug ||
        selectedCompany?.slug ||
        (user.organizationName
          ? user.organizationName.toLowerCase().replace(/[^a-z0-9]/g, "")
          : null);
      const currentSubdomain = getTenantSubdomain();

      if (typeof window !== "undefined" && orgSlug) {
        try {
          window.localStorage.setItem("mbyte_tenant_slug", orgSlug);
        } catch {}
      }

      // Redirect tenant users to their dedicated tenant subdomain portal (in production environments)
      const isLocalHost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname.startsWith("127."));
      if (!isLocalHost && orgSlug && canonicalRole !== "SUPER_ADMIN" && currentSubdomain !== orgSlug) {
        const destinationUrl = buildTenantSubdomainUrl(orgSlug, targetPath);
        window.location.replace(destinationUrl);
        return;
      }

      router.replace(targetPath);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to establish tenant session.");
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 transition-colors duration-200 overflow-hidden">
      {/* Ambient Animated Liquid Mesh Glows */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-70 dark:opacity-40">
        <div className="absolute -top-[10%] -left-[10%] h-[500px] w-[500px] rounded-full bg-gradient-to-br from-orange-400/30 via-amber-300/20 to-transparent blur-[100px] animate-liquid-pulse" />
        <div className="absolute top-[40%] -right-[15%] h-[550px] w-[550px] rounded-full bg-gradient-to-bl from-sky-400/25 via-indigo-300/20 to-transparent blur-[110px] animate-liquid-float" />
        <div className="absolute -bottom-[15%] left-[20%] h-[500px] w-[500px] rounded-full bg-gradient-to-tr from-rose-400/20 via-orange-300/20 to-transparent blur-[100px] animate-liquid-pulse" />
      </div>

      {/* Top Bar */}
      <header className="relative w-full px-5 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <img
            src="/brand/kovelbyte-logo.png"
            alt="Kövelbyte"
            className="h-7 sm:h-8 w-auto dark:hidden object-contain"
          />
          <img
            src="/brand/kovelbyte-logo-dark.png"
            alt="Kövelbyte"
            className="h-7 sm:h-8 w-auto hidden dark:block object-contain"
          />
        </div>
        <ThemeToggle className="border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 shadow-sm backdrop-blur-xl scale-90 sm:scale-100 origin-right" />
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-1.5 sm:py-3">
        <div className="w-full max-w-[420px]">
          {/* Brand Logo & Header */}
          <div className="text-center mb-3 sm:mb-4">
            <div className="inline-flex items-center justify-center mb-2 sm:mb-2.5 filter drop-shadow-[0_6px_16px_rgba(255,107,0,0.12)]">
              <MByteLogo variant="full" width={180} height={48} priority />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Sign in to FieldOps
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Enter your corporate email and password to access your portal
            </p>
          </div>

          {/* Liquid Glass Form Card */}
          <div className="rounded-2xl sm:rounded-3xl border border-white/70 dark:border-white/10 bg-white/75 dark:bg-slate-900/75 backdrop-blur-2xl p-5 sm:p-6 shadow-[0_12px_32px_rgba(0,0,0,0.06)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.35)] transition-all">
            {/* Error Message */}
            {errorMsg && (
              <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-2.5 text-xs text-rose-700 dark:text-rose-300 animate-fadeIn">
                <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                <div className="flex-1 font-medium">{errorMsg}</div>
              </div>
            )}

            {/* Multi-Company Selection Mode (if user has access to multiple tenants) */}
            {multiCompanyData ? (
              <div className="space-y-3">
                <div className="mb-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Select Your Organization
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Your account has access to multiple pharmaceutical workspaces:
                  </p>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {multiCompanyData.availableCompanies.map((comp) => (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => handleSelectCompany(comp.id)}
                      disabled={selectCompanyMutation.isPending}
                      className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:bg-orange-50/50 dark:hover:bg-slate-800/70 hover:border-orange-300 dark:hover:border-orange-500/50 transition-all text-left cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-orange-600 font-bold text-xs uppercase shadow-xs">
                          {comp.code?.slice(0, 3) || "ORG"}
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                            {comp.name}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {comp.code} {comp.slug ? `· ${comp.slug}` : ""}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-orange-600 dark:group-hover:text-orange-400 group-hover:translate-x-0.5 transition-all" />
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setMultiCompanyData(null)}
                  className="w-full text-center text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 pt-1 transition-colors cursor-pointer"
                >
                  &larr; Back to login
                </button>
              </div>
            ) : (
              /* Standard Credentials Form */
              <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-3.5">
                {/* 1. Email Field */}
                <div className="space-y-1">
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail aria-hidden="true" className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="username"
                      aria-invalid={Boolean(errorMsg)}
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 pl-10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#FF6B00] focus:outline-none focus:ring-4 focus:ring-orange-500/10 transition-all"
                    />
                  </div>
                </div>

                {/* 2. Password Field */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Password
                    </label>
                    <a
                      href="#forgot-password"
                      onClick={(e) => {
                        e.preventDefault();
                        alert("Please contact your company administrator or IT helpdesk to reset your password.");
                      }}
                      className="text-xs font-medium text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300 transition-colors"
                    >
                      Forgot password?
                    </a>
                  </div>
                  <div className="relative">
                    <Lock aria-hidden="true" className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      aria-invalid={Boolean(errorMsg)}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 pl-10 pr-10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#FF6B00] focus:outline-none focus:ring-4 focus:ring-orange-500/10 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2 rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] cursor-pointer"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* 3. Remember Me */}
                <div className="flex items-center pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-[#FF6B00] focus:ring-[#FF6B00]/20 cursor-pointer accent-[#FF6B00]"
                    />
                    <span className="text-xs text-slate-600 dark:text-slate-400">
                      Remember this device
                    </span>
                  </label>
                </div>

                {/* 4. Submit Button */}
                <button
                  type="submit"
                  disabled={loginMutation.isPending}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#FF6B00] hover:bg-[#E85E00] active:scale-[0.99] px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-orange-500/20 hover:shadow-lg hover:shadow-orange-500/25 focus:outline-none focus:ring-4 focus:ring-orange-500/20 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none"
                >
                  {loginMutation.isPending ? (
                    <>
                      <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign in to FieldOps</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Subtle, Professional Footer */}
      <footer className="w-full py-3.5 pb-4 sm:pb-5 text-center text-xs text-slate-400 dark:text-slate-500 border-t border-slate-200/60 dark:border-slate-800/60 z-10">
        <div className="flex flex-col items-center justify-center gap-1 sm:gap-1.5">
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5 text-xs text-slate-600 dark:text-slate-400 font-medium">
            <span className="font-semibold text-slate-800 dark:text-slate-200">Mediqbyte</span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span>A Product of <strong className="font-semibold text-slate-800 dark:text-slate-200">Kövelbyte</strong></span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span>
              Powered by{" "}
              <a
                href="https://nithbyte.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-slate-800 dark:text-slate-200 hover:text-[#FF6B00] dark:hover:text-[#FF6B00] transition-colors underline-offset-2 hover:underline"
              >
                Nithbyte
              </a>
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-500" />
            <span>Enterprise Pharmaceutical Field Intelligence</span>
          </div>
          <nav aria-label="Legal" className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <Link href="/privacy" className="hover:text-[#FF6B00] hover:underline underline-offset-2 transition-colors">
              Privacy Policy
            </Link>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <Link href="/terms" className="hover:text-[#FF6B00] hover:underline underline-offset-2 transition-colors">
              Terms of Use
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
