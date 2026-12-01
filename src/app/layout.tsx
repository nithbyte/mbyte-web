import type { Metadata, Viewport } from "next";
import { QueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "MByte FieldOps | Pharma Field-Force Admin Portal",
  description:
    "Enterprise Multi-Tenant Field-Force Operations & Territory Management System. Real-time visit telemetry, GPS compliance, order booking, and stock analytics.",
  icons: {
    icon: "/icon.png",
    shortcut: "/favicon.png",
    apple: "/icon.png",
  },
};

/**
 * Applies the saved theme class before first paint. Without it, users whose OS prefers dark mode saw
 * the dark palette flash on every page load before React switched to the (default) light theme.
 * Keep in sync with ThemeProvider (localStorage key "mbyte-theme", default "light").
 */
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("mbyte-theme")||"light";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.add(d?"dark":"light");r.classList.remove(d?"light":"dark");r.setAttribute("data-theme",d?"dark":"light");}catch(e){}})();`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="overflow-x-hidden max-w-full">
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen max-w-full overflow-x-hidden bg-slate-50/50 text-slate-900 antialiased selection:bg-blue-600 selection:text-white dark:bg-[#011126] dark:text-slate-100 transition-colors duration-200">
        <ThemeProvider>
          <QueryProvider>{children}</QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
