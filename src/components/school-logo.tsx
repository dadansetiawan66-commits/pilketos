import { ShieldCheck } from "lucide-react";

interface SchoolLogoProps {
  logoUrl?: string | null;
  schoolName?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-14 w-14",
};

const ICON_CLASSES = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-7 w-7",
};

export function SchoolLogo({
  logoUrl,
  schoolName = "SMPN 2 Sukamantri",
  size = "md",
  className = "",
}: SchoolLogoProps) {
  if (logoUrl) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white p-0.5 shadow-xs ${SIZE_CLASSES[size]} ${className}`}
      >
        <img
          src={logoUrl}
          alt={`Logo ${schoolName}`}
          className="h-full w-full rounded-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl bg-[#4F46E5] text-white shadow-sm ${SIZE_CLASSES[size]} ${className}`}
    >
      <ShieldCheck className={ICON_CLASSES[size]} />
    </span>
  );
}
