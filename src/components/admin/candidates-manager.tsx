"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { BentoCard } from "@/components/bento-card";
import { CandidateCard } from "@/components/candidate-card";
import { CandidateFormModal } from "@/components/admin/candidate-form-modal";
import { createClient } from "@/lib/supabase/client";
import type { Candidate } from "@/types/candidate";

interface CandidatesManagerProps {
  initialCandidates: Candidate[];
  initialError?: string | null;
}

export function CandidatesManager({
  initialCandidates,
  initialError = null,
}: CandidatesManagerProps) {
  const router = useRouter();
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState<Candidate | null>(
    null
  );

  const [deletingCandidate, setDeletingCandidate] = useState<Candidate | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  function sortByNomorUrut(list: Candidate[]) {
    return [...list].sort((a, b) => a.nomor_urut - b.nomor_urut);
  }

  function handleOpenCreate() {
    setEditingCandidate(null);
    setIsFormOpen(true);
  }

  function handleOpenEdit(candidate: Candidate) {
    setEditingCandidate(candidate);
    setIsFormOpen(true);
  }

  function handleSaved(saved: Candidate, mode: "create" | "edit") {
    setErrorMessage(null);
    setCandidates((prev) => {
      if (mode === "edit") {
        return sortByNomorUrut(
          prev.map((item) => (item.id === saved.id ? saved : item))
        );
      }
      return sortByNomorUrut([...prev, saved]);
    });
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deletingCandidate) return;
    setIsDeleting(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("candidates")
        .delete()
        .eq("id", deletingCandidate.id);

      if (error) throw error;

      setCandidates((prev) =>
        prev.filter((item) => item.id !== deletingCandidate.id)
      );
      setDeletingCandidate(null);
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Gagal menghapus paslon: ${err.message}`
          : "Gagal menghapus paslon."
      );
      setDeletingCandidate(null);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Kandidat OSIS
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola daftar pasangan calon Ketua &amp; Wakil Ketua OSIS (diurutkan
            berdasarkan nomor urut).
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA]"
        >
          <Plus className="h-4 w-4" />
          Tambah Paslon
        </button>
      </div>

      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Candidate Grid or Empty State */}
      {candidates.length === 0 ? (
        <BentoCard className="p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5]">
            <Users className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-heading text-lg font-bold text-slate-900">
            Belum Ada Pasangan Calon
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Tambahkan pasangan calon pertama beserta foto dan visi-misinya agar
            tampil di surat suara pemilih.
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA]"
          >
            <Plus className="h-4 w-4" />
            Tambah Paslon Pertama
          </button>
        </BentoCard>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {candidates.map((candidate) => (
            <CandidateCard
              key={candidate.id}
              candidate={candidate}
              actions={
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(candidate)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#4F46E5]/40 hover:text-[#4F46E5]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingCandidate(candidate)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                </div>
              }
            />
          ))}
        </div>
      )}

      {/* Modal Tambah / Edit Paslon */}
      <CandidateFormModal
        isOpen={isFormOpen}
        candidate={editingCandidate}
        onClose={() => setIsFormOpen(false)}
        onSaved={handleSaved}
      />

      {/* Dialog Konfirmasi Hapus */}
      {deletingCandidate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-candidate-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <h3
                  id="delete-candidate-title"
                  className="font-heading text-lg font-bold text-slate-900"
                >
                  Hapus Pasangan Calon?
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Anda yakin ingin menghapus{" "}
                  <span className="font-semibold text-slate-900">
                    Paslon No.{" "}
                    {String(deletingCandidate.nomor_urut).padStart(2, "0")} (
                    {deletingCandidate.nama_ketua} &amp;{" "}
                    {deletingCandidate.nama_wakil})
                  </span>
                  ? Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingCandidate(null)}
                disabled={isDeleting}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 disabled:opacity-60"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  "Ya, Hapus Paslon"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
