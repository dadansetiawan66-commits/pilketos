import { normalizeVoterCategory, type VoterCategory } from "@/types/voter";

export const VOTER_SESSION_KEY = "pilketos_voter";

export interface VerifiedVoterSession {
  id: string;
  nis: string;
  nama: string;
  kelas: string;
  jenis: VoterCategory;
  token: string;
  qr_token: string;
  has_voted: boolean;
}

export function normalizeVerifiedVoter(
  record: Record<string, unknown>,
  fallbackToken = ""
): VerifiedVoterSession {
  const nestedVoter =
    record.voter && typeof record.voter === "object"
      ? (record.voter as Record<string, unknown>)
      : {};

  const merged: Record<string, unknown> = {
    ...nestedVoter,
    ...record,
  };

  const resolvedToken = String(
    merged.token ?? merged.qr_token ?? fallbackToken
  ).trim();

  return {
    id: String(merged.id ?? ""),
    nis: String(merged.nis ?? ""),
    nama: String(merged.nama ?? ""),
    kelas: String(merged.kelas ?? ""),
    jenis: normalizeVoterCategory(
      merged.jenis ? String(merged.jenis) : "Siswa"
    ),
    token: resolvedToken,
    qr_token: String(merged.qr_token ?? resolvedToken),
    has_voted: Boolean(merged.has_voted),
  };
}

export function saveVoterSession(voter: VerifiedVoterSession): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(VOTER_SESSION_KEY, JSON.stringify(voter));
}

export function readVoterSession(): VerifiedVoterSession | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(VOTER_SESSION_KEY);
  if (!raw || raw.trim().length === 0) return null;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return null;

    const normalized = normalizeVerifiedVoter(parsed);
    if (!normalized.token && !normalized.qr_token && !normalized.nama) {
      return null;
    }

    return normalized;
  } catch {
    return null;
  }
}

export function clearVoterSession(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(VOTER_SESSION_KEY);
}
