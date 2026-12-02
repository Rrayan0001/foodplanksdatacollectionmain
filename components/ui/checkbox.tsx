import * as React from "react";
import { cn } from "@/lib/utils";

export const Checkbox = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      type="checkbox"
      className={cn(
        "h-6 w-6 min-h-[24px] min-w-[24px] rounded border-[var(--color-wood)]/40 accent-[var(--color-accent)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-amber)]",
        className,
      )}
      {...props}
    />
  ),
);
Checkbox.displayName = "Checkbox";
