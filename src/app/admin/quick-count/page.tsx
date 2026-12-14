import { QuickCountBoard } from "@/components/admin/quick-count-board";
import type { CandidateVoteSummary } from "@/lib/stats";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminQuickCountPage() {
  const supabase = await createClient();

  const [settingsRes, totalRes, votedRes, candidatesRes, votesRes] =
    await Promise.all([
      supabase
        .from("election_settings")
        .select("judul_pemilihan, school_name, school_logo_url, period")
        .limit(1)
        .maybeSingle(),
      supabase.from("voters").select("*", { count: "exact", head: true }),
      supabase
        .from("voters")
        .select("*", { count: "exact", head: true })
        .eq("has_voted", true),
      supabase
        .from("candidates")
        .select("id, nomor_urut, nama_ketua, nama_wakil, foto_url")
        .order("nomor_urut", { ascending: true }),
      supabase.from("votes").select("candidate_id"),
    ]);

  const electionTitle =
    settingsRes.data?.judul_pemilihan?.trim() ||
    "Pemilihan Ketua & Wakil Ketua OSIS";
  const schoolName =
    settingsRes.data?.school_name?.trim() || "SMPN 2 Sukamantri";
  const schoolLogoUrl = settingsRes.data?.school_logo_url ?? null;
  const period = settingsRes.data?.period?.trim() || "2026 - 2027";

  const totalPemilih =
    !totalRes.error && typeof totalRes.count === "number" ? totalRes.count : 0;
  const sudahMemilih =
    !votedRes.error && typeof votedRes.count === "number" ? votedRes.count : 0;

  const voteCounts = new Map<string, number>();
  if (!votesRes.error && Array.isArray(votesRes.data)) {
    for (const row of votesRes.data) {
      const cid = String(row.candidate_id ?? "");
      if (cid) {
        voteCounts.set(cid, (voteCounts.get(cid) ?? 0) + 1);
      }
    }
  }

  const candidateResults: CandidateVoteSummary[] = Array.isArray(
    candidatesRes.data
  )
    ? candidatesRes.data.map((c) => ({
        id: String(c.id),
        nomor_urut: Number(c.nomor_urut),
        nama_ketua: String(c.nama_ketua),
        nama_wakil: String(c.nama_wakil),
        foto_url: c.foto_url ? String(c.foto_url) : null,
        votes: voteCounts.get(String(c.id)) ?? 0,
      }))
    : [];

  const totalSuara = candidateResults.reduce((sum, c) => sum + c.votes, 0);

  return (
    <QuickCountBoard
      electionTitle={electionTitle}
      schoolName={schoolName}
      schoolLogoUrl={schoolLogoUrl}
      period={period}
      initialData={{
        totalPemilih,
        sudahMemilih,
        totalSuara,
        candidateResults,
      }}
    />
  );
}
