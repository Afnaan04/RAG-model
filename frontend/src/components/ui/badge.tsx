import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-rosegold/30 bg-primary/20 text-rosegold-light hover:bg-primary/30",
        secondary:
          "border-border bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-destructive/40 bg-destructive/15 text-red-300 hover:bg-destructive/25",
        outline: "text-foreground border-border bg-transparent",
        success:
          "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
        warning:
          "border-amber-500/35 bg-amber-500/15 text-amber-300",
        info:
          "border-rosegold/40 bg-rosegold/15 text-rosegold-light",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({
  className,
  variant,
  ...props
}: BadgeProps): React.JSX.Element {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
