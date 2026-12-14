import {
  SessionControlBanner,
  type ElectionSettingsData,
} from "@/components/admin/session-control-banner";
import {
  SchoolIdentityCard,
  type SchoolIdentityData,
} from "@/components/admin/school-identity-card";
import { RealtimeParticipation } from "@/components/admin/realtime-participation";
import { DangerZoneResetCard } from "@/components/admin/danger-zone-reset-card";
import {
  buildCategoryParticipation,
  buildClassParticipation,
} from "@/lib/stats";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  let settings: ElectionSettingsData = {
    id: null,
    is_active: false,
    judul_pemilihan: "Pemilihan Ketua & Wakil Ketua OSIS",
  };
  let schoolIdentity: SchoolIdentityData = {
    id: 1,
    school_name: "SMPN 2 Sukamantri",
    school_logo_url: null,
    period: "2026 - 2027",
  };
  let settingsError: string | null = null;

  const [settingsRes, votersRes] = await Promise.all([
    supabase
      .from("election_settings")
      .select(
        "id, is_active, judul_pemilihan, school_name, school_logo_url, period"
      )
      .limit(1)
      .maybeSingle(),
    supabase.from("voters").select("kelas, jenis, has_voted"),
  ]);

  if (settingsRes.error) {
    settingsError = `Gagal memuat election_settings: ${settingsRes.error.message}`;
  } else if (settingsRes.data) {
    settings = {
      id: settingsRes.data.id,
      is_active: Boolean(settingsRes.data.is_active),
      judul_pemilihan:
        settingsRes.data.judul_pemilihan ?? "Pemilihan Ketua & Wakil Ketua OSIS",
    };
    schoolIdentity = {
      id: settingsRes.data.id ?? 1,
      school_name: settingsRes.data.school_name?.trim() || "SMPN 2 Sukamantri",
      school_logo_url: settingsRes.data.school_logo_url ?? null,
      period: settingsRes.data.period?.trim() || "2026 - 2027",
    };
  }

  const voterRows =
    !votersRes.error && Array.isArray(votersRes.data) ? votersRes.data : [];

  const totalPemilih = voterRows.length;
  const sudahMemilih = voterRows.filter((v) => Boolean(v.has_voted)).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Dashboard Panitia
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pusat kontrol sesi pemilihan, identitas sekolah, dan evaluasi
          partisipasi pemilih.
        </p>
      </div>

      {/* Kartu Status Pemilihan */}
      <SessionControlBanner
        initialSettings={settings}
        initialError={settingsError}
      />

      {/* Kartu Identitas & Logo Sekolah */}
      <SchoolIdentityCard initialIdentity={schoolIdentity} />

      {/* Ringkasan Partisipasi Pemilih (tanpa grafik suara kandidat) */}
      <RealtimeParticipation
        initialData={{
          totalPemilih,
          sudahMemilih,
          categoryParticipation: buildCategoryParticipation(voterRows),
          classParticipation: buildClassParticipation(voterRows),
        }}
      />

      {/* Danger Zone: Reset Data Uji Coba */}
      <DangerZoneResetCard />
    </div>
  );
}
