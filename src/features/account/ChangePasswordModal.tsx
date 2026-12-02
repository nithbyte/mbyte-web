"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { describeRequestError } from "@/lib/query-client";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";

const MIN_LENGTH = 10;

/** Quick client-side check mirroring the server policy; the server stays the authority. */
function localProblem(current: string, next: string, confirm: string): string | null {
  if (!current) return "Enter your current password.";
  if (next.length < MIN_LENGTH) return `New password must be at least ${MIN_LENGTH} characters.`;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(next)).length;
  if (classes < 3) return "Use at least 3 of: lowercase, uppercase, number, symbol.";
  if (next === current) return "New password must be different from the current one.";
  if (next !== confirm) return "The new passwords don't match.";
  return null;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

/** Mount it only while open (`{open && <ChangePasswordModal ... />}`) so every opening starts empty. */
export function ChangePasswordModal({ isOpen, onClose }: Props) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => apiClient.post("/auth/change-password", { oldPassword: current, newPassword: next }),
    onSuccess: () => {
      toast.success("Password changed", "Use your new password the next time you sign in.");
      onClose();
    },
    onError: (err) => setError(describeRequestError(err) || "Your password could not be changed."),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = localProblem(current, next, confirm);
    setError(problem);
    if (!problem) mutation.mutate();
  };

  const type = show ? "text" : "password";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Change password"
      description="Choose a strong password you don't use anywhere else."
      maxWidth="sm"
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Current password</span>
          <Input
            type={type}
            aria-label="Current password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoFocus
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">New password</span>
          <Input aria-label="New password" type={type} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          <span className="block text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            At least {MIN_LENGTH} characters with 3 of: lowercase, uppercase, number, symbol. Avoid common words,
            the company name and your email name.
          </span>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Confirm new password</span>
          <Input aria-label="Confirm new password" type={type} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>

        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
        >
          {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {show ? "Hide passwords" : "Show passwords"}
        </button>

        {error ? (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={mutation.isPending}>
            <KeyRound className="h-3.5 w-3.5" />
            Change password
          </Button>
        </div>
      </form>
    </Modal>
  );
}
