import { QrScannerBooth } from "@/components/voter/qr-scanner-booth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();

  const { data: settingsData } = await supabase
    .from("election_settings")
    .select(
      "is_active, judul_pemilihan, school_name, school_logo_url, period"
    )
    .limit(1)
    .maybeSingle();

  const isActive = Boolean(settingsData?.is_active);
  const electionTitle =
    settingsData?.judul_pemilihan?.trim() ||
    "PEMILIHAN KETUA & WAKIL KETUA OSIS";
  const schoolName =
    settingsData?.school_name?.trim() || "SMPN 2 Sukamantri";
  const schoolLogoUrl = settingsData?.school_logo_url ?? null;
  const period = settingsData?.period?.trim() || "2026 - 2027";

  return (
    <QrScannerBooth
      isActive={isActive}
      electionTitle={electionTitle}
      schoolName={schoolName}
      schoolLogoUrl={schoolLogoUrl}
      period={period}
    />
  );
}
