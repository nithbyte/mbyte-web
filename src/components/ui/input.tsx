import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    // Filter/search fields often have only a placeholder. Use it as the accessible name unless the field
    // is labelled another way (aria-label, aria-labelledby, or an id that a <label htmlFor> can target).
    const fallbackLabel =
      !props["aria-label"] && !props["aria-labelledby"] && !props.id && typeof props.placeholder === "string"
        ? props.placeholder.replace(/\.\.\.|…/g, "").trim()
        : undefined;
    return (
      <input
        type={type}
        aria-label={fallbackLabel}
        className={cn(
          "flex h-9 w-full rounded-lg border border-[#E5E1D9] bg-white px-3 py-1 text-sm shadow-xs transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:border-[#FF6B00] focus-visible:ring-2 focus-visible:ring-[#FF6B00]/25 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#333333] dark:bg-[#242424] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus-visible:ring-[#FF6B00]",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
