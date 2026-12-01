import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/toaster";

interface HttpLikeError {
  statusCode?: number;
  message?: string;
}

function statusOf(error: unknown): number | undefined {
  return (error as HttpLikeError | null)?.statusCode;
}

/** Client errors (bad request, forbidden, not found...) will not succeed on retry. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  const status = statusOf(error);
  if (status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429) return false;
  return failureCount < 1;
}

/** Message shown when a request fails; null means "don't notify" (expired session is handled by the auth redirect). */
export function describeRequestError(error: unknown): string | null {
  const status = statusOf(error);
  if (status === 401) return null;
  if (status === 403) return "You don't have permission to view or change this data.";
  if (status === 0 || status === undefined || status >= 500) {
    const message = (error as HttpLikeError | null)?.message;
    if (!message || /network|timeout|unexpected error/i.test(message)) {
      return "The server could not be reached. Check your connection and try again.";
    }
  }
  return (error as HttpLikeError | null)?.message || "Something went wrong. Please try again.";
}

export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (query.meta?.silent) return;
        const message = describeRequestError(error);
        if (message) toast.error("Couldn't load data", message);
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        // Mutations with their own onError already show feedback in the form/dialog.
        if (mutation.options.onError || mutation.meta?.silent) return;
        const message = describeRequestError(error);
        if (message) toast.error("Couldn't save changes", message);
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 10 * 1000, // 10 seconds for live dashboard freshness
        gcTime: 5 * 60 * 1000, // 5 minutes
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        retry: shouldRetryQuery,
      },
    },
  });
}
