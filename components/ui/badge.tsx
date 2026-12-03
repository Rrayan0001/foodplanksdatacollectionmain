import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant = "default" | "secondary" | "outline" | "success" | "destructive" | "warning";

const variants: Record<BadgeVariant, string> = {
  default: "bg-[var(--color-accent)] text-[var(--color-accent-fg)]",
  secondary: "bg-[var(--color-wood)]/15 text-[var(--color-wood)]",
  outline: "border border-[var(--color-wood)]/30 text-[var(--color-wood)]",
  success: "bg-[var(--badge-success-bg)] text-[var(--badge-success-fg)]",
  destructive: "bg-[var(--badge-error-bg)] text-[var(--badge-error-fg)]",
  warning: "bg-[var(--badge-warning-bg)] text-[var(--badge-warning-fg)]",
};

export function Badge({ className, variant = "secondary", ...props }: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", variants[variant], className)} {...props} />;
}
