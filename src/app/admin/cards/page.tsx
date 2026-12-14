import { CardsPrinter } from "@/components/admin/cards-printer";
import { createClient } from "@/lib/supabase/server";
import type { Voter } from "@/types/voter";

export const dynamic = "force-dynamic";

export default async function AdminCardsPage() {
  const supabase = await createClient();

  const [votersRes, settingsRes] = await Promise.all([
    supabase
      .from("voters")
      .select("id, nis, nama, kelas, jenis, qr_token, has_voted, created_at")
      .order("kelas", { ascending: true })
      .order("nama", { ascending: true }),
    supabase
      .from("election_settings")
      .select("judul_pemilihan, school_name, school_logo_url, period")
      .limit(1)
      .maybeSingle(),
  ]);

  const electionTitle =
    settingsRes.data?.judul_pemilihan?.trim() ||
    "Pemilihan Ketua & Wakil Ketua OSIS";
  const schoolName =
    settingsRes.data?.school_name?.trim() || "SMPN 2 Sukamantri";
  const schoolLogoUrl = settingsRes.data?.school_logo_url ?? null;
  const period = settingsRes.data?.period?.trim() || "2026 - 2027";

  return (
    <CardsPrinter
      voters={(votersRes.data as Voter[] | null) ?? []}
      electionTitle={electionTitle}
      schoolName={schoolName}
      schoolLogoUrl={schoolLogoUrl}
      period={period}
      initialError={
        votersRes.error
          ? `Gagal memuat data pemilih: ${votersRes.error.message}`
          : null
      }
    />
  );
}
