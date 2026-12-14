import { normalizeVoterCategory, type VoterCategory } from "@/types/voter";

export interface CandidateVoteSummary {
  id: string;
  nomor_urut: number;
  nama_ketua: string;
  nama_wakil: string;
  foto_url: string | null;
  votes: number;
}

export interface ClassParticipationRow {
  kelas: string;
  total: number;
  voted: number;
  notVoted: number;
  percentage: number;
}

export interface CategoryParticipationRow {
  jenis: VoterCategory;
  total: number;
  voted: number;
  notVoted: number;
  percentage: number;
}

export interface DashboardStatsData {
  totalPemilih: number;
  sudahMemilih: number;
  totalSuara: number;
  candidateResults: CandidateVoteSummary[];
  classParticipation: ClassParticipationRow[];
}

export function buildClassParticipation(
  votersRows: Array<{ kelas: string | null; has_voted: boolean | null }>
): ClassParticipationRow[] {
  const map = new Map<string, { total: number; voted: number }>();

  for (const row of votersRows) {
    const kelas = (row.kelas ?? "").trim() || "Lainnya";
    const current = map.get(kelas) ?? { total: 0, voted: 0 };
    current.total += 1;
    if (row.has_voted) {
      current.voted += 1;
    }
    map.set(kelas, current);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b, "id"))
    .map(([kelas, counts]) => ({
      kelas,
      total: counts.total,
      voted: counts.voted,
      notVoted: Math.max(0, counts.total - counts.voted),
      percentage:
        counts.total > 0
          ? Math.round((counts.voted / counts.total) * 1000) / 10
          : 0,
    }));
}

export function buildCategoryParticipation(
  votersRows: Array<{ jenis?: string | null; has_voted: boolean | null }>
): CategoryParticipationRow[] {
  const categories: VoterCategory[] = ["Siswa", "Guru", "TU"];
  const map = new Map<VoterCategory, { total: number; voted: number }>(
    categories.map((c) => [c, { total: 0, voted: 0 }])
  );

  for (const row of votersRows) {
    const jenis = normalizeVoterCategory(row.jenis);
    const current = map.get(jenis)!;
    current.total += 1;
    if (row.has_voted) {
      current.voted += 1;
    }
  }

  return categories.map((jenis) => {
    const counts = map.get(jenis)!;
    return {
      jenis,
      total: counts.total,
      voted: counts.voted,
      notVoted: Math.max(0, counts.total - counts.voted),
      percentage:
        counts.total > 0
          ? Math.round((counts.voted / counts.total) * 1000) / 10
          : 0,
    };
  });
}
