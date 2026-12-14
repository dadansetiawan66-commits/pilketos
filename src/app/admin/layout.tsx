import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { createClient } from "@/lib/supabase/server";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  let userEmail: string | null = null;
  let schoolName = "SMPN 2 Sukamantri";
  let schoolLogoUrl: string | null = null;

  try {
    const supabase = await createClient();
    const [userRes, settingsRes] = await Promise.all([
      supabase.auth.getUser(),
      supabase
        .from("election_settings")
        .select("school_name, school_logo_url")
        .limit(1)
        .maybeSingle(),
    ]);

    userEmail = userRes.data.user?.email ?? null;
    if (settingsRes.data?.school_name) {
      schoolName = settingsRes.data.school_name;
    }
    if (settingsRes.data?.school_logo_url) {
      schoolLogoUrl = settingsRes.data.school_logo_url;
    }
  } catch {
    userEmail = null;
  }

  return (
    <AdminShell
      userEmail={userEmail}
      schoolName={schoolName}
      schoolLogoUrl={schoolLogoUrl}
    >
      {children}
    </AdminShell>
  );
}
