import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex h-11 w-full min-h-[48px] rounded-lg border border-[var(--color-wood)]/30 bg-white px-3 py-2 text-base",
        "placeholder:text-[var(--color-wood)]/50",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-amber)]",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";
