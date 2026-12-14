import type { ReactNode } from "react";
import { VoterShell } from "@/components/voter/voter-shell";
import { createClient } from "@/lib/supabase/server";

export default async function VoterLayout({
  children,
}: {
  children: ReactNode;
}) {
  let schoolName = "SMPN 2 Sukamantri";
  let schoolLogoUrl: string | null = null;

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("election_settings")
      .select("school_name, school_logo_url")
      .limit(1)
      .maybeSingle();

    if (data?.school_name) {
      schoolName = data.school_name;
    }
    if (data?.school_logo_url) {
      schoolLogoUrl = data.school_logo_url;
    }
  } catch {
    // Use fallback branding
  }

  return (
    <VoterShell schoolName={schoolName} schoolLogoUrl={schoolLogoUrl}>
      {children}
    </VoterShell>
  );
}
