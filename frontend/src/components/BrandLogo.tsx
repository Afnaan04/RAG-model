import React from "react";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
  size?: number;
}

/**
 * Minimal geometric knowledge-network emblem in Rose Gold.
 */
export function BrandMark({
  className,
  size = 36,
}: BrandMarkProps): React.JSX.Element {
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-xl border border-rosegold/35 bg-gradient-to-br from-burgundy-700 to-burgundy-900 shadow-sm",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 36 36"
        fill="none"
        className="w-[68%] h-[68%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M18 4L29.5 10.75V24.25L18 31L6.5 24.25V10.75L18 4Z"
          stroke="url(#kwLogoGrad)"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M18 4V17.5M18 17.5L29.5 10.75M18 17.5L6.5 10.75M18 17.5V31"
          stroke="url(#kwLogoGrad)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="18" cy="17.5" r="2.8" fill="#E8BBC3" />
        <circle cx="18" cy="4" r="1.9" fill="#D9A0A9" />
        <circle cx="29.5" cy="10.75" r="1.9" fill="#D9A0A9" />
        <circle cx="6.5" cy="10.75" r="1.9" fill="#D9A0A9" />
        <circle cx="18" cy="31" r="1.9" fill="#BE667C" />
        <defs>
          <linearGradient
            id="kwLogoGrad"
            x1="6.5"
            y1="4"
            x2="29.5"
            y2="31"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#E8BBC3" />
            <stop offset="0.55" stopColor="#D9A0A9" />
            <stop offset="1" stopColor="#BE667C" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

interface BrandLogoProps {
  compact?: boolean;
  showTagline?: boolean;
  className?: string;
}

export function BrandLogo({
  compact = false,
  showTagline = true,
  className,
}: BrandLogoProps): React.JSX.Element {
  return (
    <div className={cn("flex items-center gap-3 min-w-0", className)}>
      <BrandMark size={compact ? 34 : 40} />
      {!compact && (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold tracking-[0.14em] uppercase gradient-text leading-none">
              KNOWLIX AI
            </span>
          </div>
          {showTagline && (
            <p className="mt-1 text-[10px] leading-snug text-muted-foreground line-clamp-2">
              Your Documents. Your Knowledge. One Intelligent AI.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
