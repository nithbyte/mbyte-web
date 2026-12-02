"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserX } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { toast } from "@/components/ui/toaster";
import { formatDate } from "@/lib/utils";

interface DeletionRequest {
  id: string;
  status: "PENDING" | "COMPLETED" | "REJECTED" | "CANCELLED";
  reason?: string | null;
  requestedAt: string;
  reviewedAt?: string | null;
  reviewNotes?: string | null;
  user?: { firstName?: string; lastName?: string; email?: string } | null;
  reviewedBy?: { firstName?: string; lastName?: string } | null;
}

const statusVariant: Record<DeletionRequest["status"], "warning" | "success" | "destructive" | "secondary"> = {
  PENDING: "warning",
  COMPLETED: "success",
  REJECTED: "destructive",
  CANCELLED: "secondary",
};

/**
 * Company-admin review of in-app account deletion requests (store requirement).
 * Completing a request deactivates the login and anonymises the person's details.
 */
export function AccountDeletionRequestsCard() {
  const qc = useQueryClient();
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["account-deletion-requests"],
    queryFn: () => apiClient.get<DeletionRequest[]>("/account/deletion-requests"),
  });

  const review = useMutation({
    mutationFn: ({ id, action, notes }: { id: string; action: "complete" | "reject"; notes?: string }) =>
      apiClient.post(`/account/deletion-requests/${id}/${action}`, { notes }),
    onSuccess: (_d, vars) => {
      toast.success(vars.action === "complete" ? "Account deleted" : "Request rejected");
      setRejectingId(null);
      setRejectReason("");
      qc.invalidateQueries({ queryKey: ["account-deletion-requests"] });
    },
    onError: (err: Error) => toast.error("Couldn't update the request", err.message),
  });

  const requests = Array.isArray(data) ? data : [];
  const pendingCount = requests.filter((r) => r.status === "PENDING").length;

  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-sm font-bold">
          <span className="flex items-center gap-2">
            <UserX className="h-4 w-4 text-rose-600" aria-hidden="true" />
            Account deletion requests
          </span>
          {pendingCount > 0 && <Badge variant="warning">{pendingCount} pending</Badge>}
        </CardTitle>
        <CardDescription>
          Requests made from the mobile app (Profile → Request account deletion). Completing a request signs the person
          out everywhere, disables their login and removes their name, email and phone. Visit, order and collection
          records stay for your company&apos;s books, shown as &quot;Deleted User&quot;.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2" aria-busy="true" aria-label="Loading deletion requests">
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-14 w-full rounded-lg" />
          </div>
        ) : isError ? (
          <ErrorState title="Couldn't load deletion requests" onRetry={() => refetch()} />
        ) : requests.length === 0 ? (
          <EmptyState icon={UserX} title="No deletion requests" description="Nobody in your organization has asked for their account to be deleted." />
        ) : (
          <ul className="divide-y divide-[#E5E1D9] dark:divide-[#333333]">
            {requests.map((r) => {
              const name = [r.user?.firstName, r.user?.lastName].filter(Boolean).join(" ") || "Unknown user";
              const busy = review.isPending && review.variables?.id === r.id;
              return (
                <li key={r.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{name}</span>
                      <Badge variant={statusVariant[r.status]}>{r.status.toLowerCase()}</Badge>
                    </div>
                    <p className="text-slate-500">
                      {r.user?.email} • requested {formatDate(r.requestedAt)}
                    </p>
                    {r.reason && <p className="text-slate-700 dark:text-slate-300">Reason: {r.reason}</p>}
                    {r.reviewNotes && <p className="text-slate-500">Admin note: {r.reviewNotes}</p>}
                  </div>
                  {r.status === "PENDING" && (
                    <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                      {rejectingId === r.id ? (
                        <form
                          className="flex flex-col gap-2 sm:w-72"
                          onSubmit={(e) => {
                            e.preventDefault();
                            review.mutate({ id: r.id, action: "reject", notes: rejectReason });
                          }}
                        >
                          <label htmlFor={`reject-${r.id}`} className="text-xs font-medium text-slate-600">
                            Reason shown to the user
                          </label>
                          <textarea
                            id={`reject-${r.id}`}
                            required
                            maxLength={500}
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            className="min-h-16 rounded-lg border border-[#E5E1D9] bg-white p-2 text-xs dark:border-[#333333] dark:bg-[#242424]"
                          />
                          <div className="flex gap-2">
                            <Button type="submit" size="sm" variant="destructive" isLoading={busy} disabled={!rejectReason.trim()}>
                              Reject request
                            </Button>
                            <Button type="button" size="sm" variant="outline" onClick={() => setRejectingId(null)}>
                              Cancel
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="destructive"
                            isLoading={busy}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete ${name}'s account? They will be signed out and their name, email and phone removed. This cannot be undone.`
                                )
                              ) {
                                review.mutate({ id: r.id, action: "complete" });
                              }
                            }}
                          >
                            Delete account
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setRejectingId(r.id)}>
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
