"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function DangerZoneResetCard() {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confirmInput, setConfirmInput] = useState("");
  const [isResetting, setIsResetting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isConfirmed = confirmInput.trim() === "RESET";

  function handleOpenModal() {
    setConfirmInput("");
    setFeedback(null);
    setIsModalOpen(true);
  }

  async function handleExecuteReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isConfirmed || isResetting) return;

    setIsResetting(true);
    setFeedback(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("reset_election_data");

      if (error) {
        throw new Error(error.message);
      }

      setIsModalOpen(false);
      setConfirmInput("");
      setFeedback({
        type: "success",
        text: "Data uji coba berhasil direset. Seluruh suara masuk telah dihapus dan status semua pemilih kembali menjadi Belum Memilih.",
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? `Gagal mereset data pemilihan: ${err.message}`
            : "Terjadi kesalahan saat mereset data pemilihan.",
      });
      setIsModalOpen(false);
    } finally {
      setIsResetting(false);
    }
  }

  return (
    <>
      <section className="rounded-2xl border border-rose-200 bg-rose-50/45 p-6 shadow-bento">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-700">
                Danger Zone
              </span>
              <h2 className="mt-1.5 font-heading text-lg font-extrabold text-slate-900">
                Reset Data Uji Coba
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                Bersihkan seluruh data simulasi sebelum pemilihan resmi dimulai.
                Tindakan ini menghapus semua suara masuk di tabel{" "}
                <code className="rounded bg-rose-100/80 px-1 py-0.5 text-xs text-rose-800">
                  votes
                </code>{" "}
                dan mereset{" "}
                <code className="rounded bg-rose-100/80 px-1 py-0.5 text-xs text-rose-800">
                  has_voted = false
                </code>{" "}
                untuk seluruh pemilih.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenModal}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-rose-300 bg-rose-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-700"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Suara Masuk &amp; Status Pemilih
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mt-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium sm:text-sm ${
              feedback.type === "success"
                ? "border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]"
                : "border-rose-200 bg-white text-rose-700"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </section>

      {/* Modal Konfirmasi Ganda */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-election-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                  <Trash2 className="h-5 w-5" />
                </span>
                <div>
                  <h3
                    id="reset-election-modal-title"
                    className="font-heading text-lg font-extrabold text-slate-900"
                  >
                    Konfirmasi Reset Data
                  </h3>
                  <p className="text-xs font-semibold text-rose-600">
                    Tindakan Permanen &amp; Tidak Dapat Dibatalkan
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                disabled={isResetting}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup modal konfirmasi"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-800 sm:text-sm">
              Tindakan ini akan menghapus <strong>SELURUH</strong> perolehan
              suara masuk dan mengembalikan status semua pemilih menjadi{" "}
              <strong>Belum Memilih</strong>. Lanjutkan?
            </div>

            <form onSubmit={handleExecuteReset} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="confirm_reset_text"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Ketik kata{" "}
                  <code className="rounded bg-rose-100 px-1.5 py-0.5 font-mono font-extrabold text-rose-700">
                    RESET
                  </code>{" "}
                  untuk mengaktifkan tombol hapus:
                </label>
                <input
                  id="confirm_reset_text"
                  type="text"
                  autoComplete="off"
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder="Ketik RESET"
                  className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 font-mono text-sm font-bold tracking-widest text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isResetting}
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!isConfirmed || isResetting}
                  className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isResetting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Mereset Data...
                    </>
                  ) : (
                    "Ya, Hapus Semua Suara"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
