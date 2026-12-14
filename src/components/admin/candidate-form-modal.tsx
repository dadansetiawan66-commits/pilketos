"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  UserRound,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Candidate } from "@/types/candidate";

interface CandidateFormModalProps {
  isOpen: boolean;
  candidate: Candidate | null;
  onClose: () => void;
  onSaved: (saved: Candidate, mode: "create" | "edit") => void;
}

export function CandidateFormModal({
  isOpen,
  candidate,
  onClose,
  onSaved,
}: CandidateFormModalProps) {
  const isEditMode = candidate !== null;

  const [nomorUrut, setNomorUrut] = useState<string>("1");
  const [namaKetua, setNamaKetua] = useState("");
  const [namaWakil, setNamaWakil] = useState("");
  const [visi, setVisi] = useState("");
  const [misi, setMisi] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (candidate) {
      setNomorUrut(String(candidate.nomor_urut));
      setNamaKetua(candidate.nama_ketua);
      setNamaWakil(candidate.nama_wakil);
      setVisi(candidate.visi);
      setMisi(candidate.misi);
      setPreviewUrl(candidate.foto_url);
    } else {
      setNomorUrut("1");
      setNamaKetua("");
      setNamaWakil("");
      setVisi("");
      setMisi("");
      setPreviewUrl(null);
    }
    setSelectedFile(null);
    setErrorMessage(null);
  }, [isOpen, candidate]);

  useEffect(() => {
    if (!selectedFile) return;
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  if (!isOpen) return null;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("File harus berupa gambar (JPG, PNG, WEBP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("Ukuran foto maksimal 5 MB.");
      return;
    }

    setErrorMessage(null);
    setSelectedFile(file);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const parsedNomor = Number.parseInt(nomorUrut, 10);
    if (Number.isNaN(parsedNomor) || parsedNomor < 1) {
      setErrorMessage("Nomor urut harus berupa angka minimal 1.");
      return;
    }

    if (!namaKetua.trim() || !namaWakil.trim()) {
      setErrorMessage("Nama ketua dan nama wakil wajib diisi.");
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createClient();
      let fotoUrl = candidate?.foto_url ?? null;

      if (selectedFile) {
        const fileExt =
          selectedFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const filePath = `paslon-${parsedNomor}-${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("candidate-photos")
          .upload(filePath, selectedFile, {
            cacheControl: "3600",
            upsert: true,
          });

        if (uploadError) {
          throw new Error(`Gagal mengunggah foto: ${uploadError.message}`);
        }

        const { data: publicUrlData } = supabase.storage
          .from("candidate-photos")
          .getPublicUrl(filePath);

        fotoUrl = publicUrlData.publicUrl;
      }

      const payload = {
        nomor_urut: parsedNomor,
        nama_ketua: namaKetua.trim(),
        nama_wakil: namaWakil.trim(),
        visi: visi.trim(),
        misi: misi.trim(),
        foto_url: fotoUrl,
      };

      if (isEditMode && candidate) {
        const { data, error } = await supabase
          .from("candidates")
          .update(payload)
          .eq("id", candidate.id)
          .select("*")
          .single();

        if (error) throw error;
        onSaved(data as Candidate, "edit");
      } else {
        const { data, error } = await supabase
          .from("candidates")
          .insert(payload)
          .select("*")
          .single();

        if (error) throw error;
        onSaved(data as Candidate, "create");
      }

      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan data paslon."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="candidate-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2
              id="candidate-modal-title"
              className="font-heading text-lg font-extrabold text-slate-900"
            >
              {isEditMode ? "Edit Pasangan Calon" : "Tambah Pasangan Calon"}
            </h2>
            <p className="text-xs text-slate-500">
              Lengkapi data paslon beserta foto resmi untuk surat suara.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="Tutup modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Photo Upload + Preview */}
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:flex-row sm:items-center">
            <div className="h-28 w-36 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview foto paslon"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-300">
                  <UserRound className="h-10 w-10" />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="foto_paslon"
                className="block text-sm font-semibold text-slate-800"
              >
                Foto Pasangan Calon
              </label>
              <p className="text-xs text-slate-500">
                Format JPG, PNG, atau WEBP (maks. 5 MB). Disimpan ke bucket{" "}
                <code className="rounded bg-slate-200/70 px-1 py-0.5">
                  candidate-photos
                </code>
                .
              </p>
              <label
                htmlFor="foto_paslon"
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-[#4F46E5]/40 hover:text-[#4F46E5]"
              >
                <ImagePlus className="h-4 w-4" />
                {selectedFile ? "Ganti Foto" : "Pilih File Foto"}
              </label>
              <input
                id="foto_paslon"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
              {selectedFile && (
                <p className="text-xs font-medium text-[#10B981]">
                  Terpilih: {selectedFile.name}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="nomor_urut"
                className="block text-sm font-medium text-slate-700"
              >
                Nomor Urut
              </label>
              <input
                id="nomor_urut"
                type="number"
                min={1}
                required
                value={nomorUrut}
                onChange={(e) => setNomorUrut(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="nama_ketua"
                className="block text-sm font-medium text-slate-700"
              >
                Nama Calon Ketua OSIS
              </label>
              <input
                id="nama_ketua"
                type="text"
                required
                value={namaKetua}
                onChange={(e) => setNamaKetua(e.target.value)}
                placeholder="Nama lengkap calon ketua"
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="nama_wakil"
              className="block text-sm font-medium text-slate-700"
            >
              Nama Calon Wakil Ketua OSIS
            </label>
            <input
              id="nama_wakil"
              type="text"
              required
              value={namaWakil}
              onChange={(e) => setNamaWakil(e.target.value)}
              placeholder="Nama lengkap calon wakil ketua"
              className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="visi"
              className="block text-sm font-medium text-slate-700"
            >
              Visi
            </label>
            <textarea
              id="visi"
              rows={3}
              required
              value={visi}
              onChange={(e) => setVisi(e.target.value)}
              placeholder="Tuliskan visi pasangan calon..."
              className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="misi"
              className="block text-sm font-medium text-slate-700"
            >
              Misi
            </label>
            <textarea
              id="misi"
              rows={4}
              required
              value={misi}
              onChange={(e) => setMisi(e.target.value)}
              placeholder="Tuliskan poin-poin misi pasangan calon..."
              className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : isEditMode ? (
                "Simpan Perubahan"
              ) : (
                "Tambah Paslon"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
