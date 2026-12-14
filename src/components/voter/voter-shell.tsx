"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { SchoolLogo } from "@/components/school-logo";

interface VoterShellProps {
  children: ReactNode;
  schoolName: string;
  schoolLogoUrl: string | null;
}

export function VoterShell({
  children,
  schoolName,
  schoolLogoUrl,
}: VoterShellProps) {
  const pathname = usePathname();

  // Root "/" uses a dedicated 100dvh Split-Card Kiosk layout
  if (pathname === "/") {
    return <>{children}</>;
  }

  // "/vote" uses a compact 1-screen (h-dvh) layout on desktop
  if (pathname === "/vote") {
    return (
      <div className="min-h-dvh lg:h-dvh lg:max-h-dvh lg:overflow-hidden flex flex-col bg-[#F8FAFC]">
        <header className="shrink-0 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5 group min-w-0">
              <SchoolLogo
                logoUrl={schoolLogoUrl}
                schoolName={schoolName}
                size="sm"
                className="transition-transform group-hover:scale-105"
              />
              <div className="min-w-0">
                <p className="truncate font-heading text-sm font-bold leading-none text-slate-900">
                  {schoolName}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  PILKETOS E-Voting
                </p>
              </div>
            </Link>

            <Link
              href="/admin"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#4F46E5]/40 hover:text-[#4F46E5]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#4F46E5]" />
              Panitia
            </Link>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-6xl flex-1 min-h-0 flex-col px-4 py-3 sm:px-6">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#F8FAFC]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 group min-w-0">
            <SchoolLogo
              logoUrl={schoolLogoUrl}
              schoolName={schoolName}
              size="md"
              className="transition-transform group-hover:scale-105"
            />
            <div className="min-w-0">
              <p className="truncate font-heading text-sm font-bold leading-none text-slate-900 sm:text-base">
                {schoolName}
              </p>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                PILKETOS E-Voting
              </p>
            </div>
          </Link>

          <nav className="flex shrink-0 items-center gap-2">
            <Link
              href="/vote"
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-white hover:text-[#4F46E5]"
            >
              Bilik Suara
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-[#4F46E5]/40 hover:text-[#4F46E5]"
            >
              <ShieldCheck className="h-4 w-4 text-[#4F46E5]" />
              Panitia
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>

      <footer className="border-t border-slate-200/80 bg-white/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>
            {schoolName} &bull; Sistem Pemilihan OSIS Modern &amp; Transparan
          </p>
          <p>Next.js App Router &bull; TypeScript &bull; Tailwind CSS &bull; Supabase</p>
        </div>
      </footer>
    </div>
  );
}
