"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Users,
  UserCheck,
  X,
  Loader2,
} from "lucide-react";
import { SchoolLogo } from "@/components/school-logo";
import { createClient } from "@/lib/supabase/client";

interface AdminShellProps {
  children: ReactNode;
  userEmail?: string | null;
  schoolName?: string;
  schoolLogoUrl?: string | null;
}

const navItems = [
  {
    label: "Dashboard",
    href: "/admin",
    icon: LayoutDashboard,
    badge: null as string | null,
  },
  {
    label: "Quick Count",
    href: "/admin/quick-count",
    icon: BarChart3,
    badge: "LIVE" as string | null,
  },
  {
    label: "Kandidat OSIS",
    href: "/admin/candidates",
    icon: Users,
    badge: null as string | null,
  },
  {
    label: "Data Pemilih",
    href: "/admin/voters",
    icon: UserCheck,
    badge: null as string | null,
  },
  {
    label: "Cetak Kartu QR",
    href: "/admin/cards",
    icon: QrCode,
    badge: null as string | null,
  },
];

export function AdminShell({
  children,
  userEmail,
  schoolName = "SMPN 2 Sukamantri",
  schoolLogoUrl = null,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/admin/login");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between px-2 pt-1">
          <Link
            href="/admin"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 min-w-0"
          >
            <SchoolLogo
              logoUrl={schoolLogoUrl}
              schoolName={schoolName}
              size="md"
            />
            <div className="min-w-0">
              <p className="truncate font-heading text-sm font-bold leading-none text-slate-900">
                {schoolName}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500">
                Panel Panitia OSIS
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5" aria-label="Menu Admin">
          {navItems.map((item) => {
            const isActive =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? "bg-[#4F46E5] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-white" : "text-slate-400"
                    }`}
                  />
                  <span>{item.label}</span>
                </span>

                {item.badge && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold tracking-wider ${
                      isActive
                        ? "bg-emerald-400/25 text-emerald-100"
                        : "bg-[#ECFDF5] text-[#10B981]"
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom User Info & Logout */}
      <div className="space-y-3 border-t border-slate-200 pt-4">
        {userEmail && (
          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Panitia Aktif
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-slate-700">
              {userEmail}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50 disabled:opacity-60"
        >
          {isLoggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4" />
          )}
          <span>{isLoggingOut ? "Keluar..." : "Logout"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden print:hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-72 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-xs print:hidden lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Mobile Sidebar Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 border-r border-slate-200 bg-white shadow-xl transition-transform duration-200 print:hidden lg:hidden ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-72 print:pl-0">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-md print:hidden lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-slate-700"
            aria-label="Buka menu"
          >
            <Menu className="h-4 w-4" />
            Menu
          </button>
          <span className="font-heading text-sm font-bold text-slate-900">
            PILKETOS Admin
          </span>
          <Link
            href="/"
            className="text-xs font-medium text-[#4F46E5] hover:underline"
          >
            Publik
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
