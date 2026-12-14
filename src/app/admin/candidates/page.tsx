import { CandidatesManager } from "@/components/admin/candidates-manager";
import { createClient } from "@/lib/supabase/server";
import type { Candidate } from "@/types/candidate";

export const dynamic = "force-dynamic";

export default async function AdminCandidatesPage() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("candidates")
    .select("id, nomor_urut, nama_ketua, nama_wakil, visi, misi, foto_url, created_at")
    .order("nomor_urut", { ascending: true });

  return (
    <CandidatesManager
      initialCandidates={(data as Candidate[] | null) ?? []}
      initialError={
        error ? `Gagal memuat daftar kandidat: ${error.message}` : null
      }
    />
  );
}
