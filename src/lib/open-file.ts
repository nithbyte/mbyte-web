import { API_BASE_URL, apiClient } from "./api-client";
import { toast } from "@/components/ui/toaster";

/**
 * Files stored by the API itself (local storage driver, e.g. /api/v1/visual-aids/files/...) require the
 * Bearer token, which a plain <a href target="_blank"> never sends, so the new tab showed a 401 page.
 * Fetch those with the authenticated client and open the blob; external URLs (Cloudinary/S3) open directly.
 */
export function isApiHostedFile(url: string): boolean {
  if (!url) return false;
  try {
    const base = new URL(API_BASE_URL || "/", typeof window !== "undefined" ? window.location.href : "http://localhost");
    const target = new URL(url, base);
    return target.origin === base.origin && target.pathname.startsWith(base.pathname.replace(/\/$/, "") + "/");
  } catch {
    return false;
  }
}

export async function openFile(url?: string | null): Promise<void> {
  if (!url) {
    toast.error("File unavailable", "This item has no file attached.");
    return;
  }
  if (!isApiHostedFile(url)) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  // Open the tab synchronously (keeps the click's user-gesture so pop-up blockers allow it), then fill it.
  const tab = window.open("", "_blank");
  try {
    const blob = await apiClient.axios.get(url, { baseURL: "", responseType: "blob" }).then((r: unknown) =>
      r instanceof Blob ? r : (r as { data: Blob }).data
    );
    const objectUrl = URL.createObjectURL(blob);
    if (tab) tab.location.href = objectUrl;
    else window.open(objectUrl, "_blank");
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  } catch (err) {
    tab?.close();
    toast.error("Couldn't open file", (err as Error)?.message || "Please try again.");
  }
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
