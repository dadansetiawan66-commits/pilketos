import type { ReactNode } from "react";

interface BentoCardProps {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}

/**
 * Reusable Modern Bento-Clean container card with rounded-2xl,
 * subtle shadow, and crisp slate-200 border.
 */
export function BentoCard({
  children,
  className = "",
  interactive = false,
}: BentoCardProps) {
  return (
    <div
      className={`${interactive ? "bento-card-interactive" : "bento-card"} ${className}`}
    >
      {children}
    </div>
  );
}
