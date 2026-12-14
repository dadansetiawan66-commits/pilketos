export type VoterCategory = "Siswa" | "Guru" | "TU";

export interface Voter {
  id: string;
  nis: string;
  nama: string;
  kelas: string;
  jenis: VoterCategory;
  qr_token: string;
  has_voted: boolean;
  created_at?: string;
}

export function normalizeVoterCategory(value?: string | null): VoterCategory {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "guru") return "Guru";
  if (normalized === "tu") return "TU";
  return "Siswa";
}
