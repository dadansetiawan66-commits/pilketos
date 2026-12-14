import { VotersManager } from "@/components/admin/voters-manager";
import { createClient } from "@/lib/supabase/server";
import type { Voter } from "@/types/voter";

export const dynamic = "force-dynamic";

export default async function AdminVotersPage() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("voters")
    .select("id, nis, nama, kelas, jenis, qr_token, has_voted, created_at")
    .order("kelas", { ascending: true })
    .order("nama", { ascending: true });

  return (
    <VotersManager
      initialVoters={(data as Voter[] | null) ?? []}
      initialError={
        error ? `Gagal memuat daftar pemilih: ${error.message}` : null
      }
    />
  );
}
