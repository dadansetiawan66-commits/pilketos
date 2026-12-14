import { VotingBooth } from "@/components/voter/voting-booth";
import { createClient } from "@/lib/supabase/server";
import type { Candidate } from "@/types/candidate";

export const dynamic = "force-dynamic";

export default async function VotePage() {
  const supabase = await createClient();

  const [settingsRes, candidatesRes] = await Promise.all([
    supabase
      .from("election_settings")
      .select(
        "is_active, judul_pemilihan, school_name, school_logo_url, period"
      )
      .limit(1)
      .maybeSingle(),
    supabase
      .from("candidates")
      .select("id, nomor_urut, nama_ketua, nama_wakil, visi, misi, foto_url")
      .order("nomor_urut", { ascending: true }),
  ]);

  const isActive = Boolean(settingsRes.data?.is_active);
  const electionTitle =
    settingsRes.data?.judul_pemilihan?.trim() ||
    "Pemilihan Ketua & Wakil Ketua OSIS";
  const schoolName =
    settingsRes.data?.school_name?.trim() || "SMPN 2 Sukamantri";
  const schoolLogoUrl = settingsRes.data?.school_logo_url ?? null;
  const period = settingsRes.data?.period?.trim() || "2026 - 2027";

  return (
    <VotingBooth
      isActive={isActive}
      electionTitle={electionTitle}
      schoolName={schoolName}
      schoolLogoUrl={schoolLogoUrl}
      period={period}
      candidates={(candidatesRes.data as Candidate[] | null) ?? []}
    />
  );
}
