"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Loader2,
  Power,
  Save,
  Sparkles,
} from "lucide-react";
import { BentoCard } from "@/components/bento-card";
import { createClient } from "@/lib/supabase/client";

export interface ElectionSettingsData {
  id: string | number | null;
  is_active: boolean;
  judul_pemilihan: string;
}

interface SessionControlBannerProps {
  initialSettings: ElectionSettingsData;
  initialError?: string | null;
}

export function SessionControlBanner({
  initialSettings,
  initialError = null,
}: SessionControlBannerProps) {
  const router = useRouter();
  const [settingsId, setSettingsId] = useState<string | number | null>(
    initialSettings.id
  );
  const [isActive, setIsActive] = useState(initialSettings.is_active);
  const [title, setTitle] = useState(initialSettings.judul_pemilihan);
  const [isToggling, setIsToggling] = useState(false);
  const [isSavingTitle, setIsSavingTitle] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(
    initialError ? { type: "error", text: initialError } : null
  );

  async function persistSettings(patch: {
    is_active?: boolean;
    judul_pemilihan?: string;
  }) {
    const supabase = createClient();

    if (settingsId !== null && settingsId !== undefined) {
      const { data, error } = await supabase
        .from("election_settings")
        .update(patch)
        .eq("id", settingsId)
        .select("id, is_active, judul_pemilihan")
        .single();

      if (error) throw error;
      return data;
    }

    const { data, error } = await supabase
      .from("election_settings")
      .insert({
        is_active: patch.is_active ?? isActive,
        judul_pemilihan:
          patch.judul_pemilihan ?? (title.trim() || "Pemilihan Ketua OSIS"),
      })
      .select("id, is_active, judul_pemilihan")
      .single();

    if (error) throw error;
    if (data?.id !== undefined) {
      setSettingsId(data.id);
    }
    return data;
  }

  async function handleToggleActive() {
    const nextValue = !isActive;
    setIsToggling(true);
    setFeedback(null);

    try {
      await persistSettings({ is_active: nextValue });
      setIsActive(nextValue);
      setFeedback({
        type: "success",
        text: nextValue
          ? "Bilik suara berhasil dibuka untuk pemilih."
          : "Bilik suara berhasil ditutup sementara.",
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? `Gagal mengubah status sesi: ${err.message}`
            : "Gagal mengubah status sesi pemilihan.",
      });
    } finally {
      setIsToggling(false);
    }
  }

  async function handleSaveTitle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setFeedback({
        type: "error",
        text: "Judul pemilihan tidak boleh kosong.",
      });
      return;
    }

    setIsSavingTitle(true);
    setFeedback(null);

    try {
      await persistSettings({ judul_pemilihan: trimmed });
      setTitle(trimmed);
      setFeedback({
        type: "success",
        text: "Judul pemilihan berhasil diperbarui.",
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? `Gagal menyimpan judul: ${err.message}`
            : "Gagal menyimpan judul pemilihan.",
      });
    } finally {
      setIsSavingTitle(false);
    }
  }

  return (
    <BentoCard className="overflow-hidden">
      <div
        className={`h-1.5 w-full transition-colors ${
          isActive ? "bg-[#10B981]" : "bg-[#F59E0B]"
        }`}
      />
      <div className="p-6 sm:p-7 space-y-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#4F46E5]">
                <Sparkles className="h-3.5 w-3.5" />
                Kontrol Sesi Pemilihan
              </span>
              {isActive ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#10B981]">
                  <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
                  Bilik Suara Dibuka
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] px-3 py-1 text-xs font-semibold text-[#F59E0B]">
                  <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                  Bilik Suara Ditutup
                </span>
              )}
            </div>

            <h2 className="font-heading text-xl font-extrabold text-slate-900 sm:text-2xl">
              {title || "Pemilihan Ketua & Wakil Ketua OSIS"}
            </h2>
            <p className="text-sm text-slate-600">
              Gunakan sakelar di samping untuk membuka atau menutup akses bilik
              suara pemilih secara instan.
            </p>
          </div>

          {/* Large Toggle Switch */}
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-5 py-4 self-start lg:self-auto">
            <div className="text-right">
              <p className="text-xs font-medium text-slate-500">Status Sesi</p>
              <p
                className={`font-heading text-sm font-bold ${
                  isActive ? "text-[#10B981]" : "text-[#F59E0B]"
                }`}
              >
                {isActive ? "AKTIF (BUKA)" : "NONAKTIF (TUTUP)"}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              aria-label="Toggle status bilik suara"
              disabled={isToggling}
              onClick={handleToggleActive}
              className={`relative inline-flex h-11 w-20 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-4 focus:ring-[#4F46E5]/20 disabled:cursor-not-allowed disabled:opacity-60 ${
                isActive ? "bg-[#10B981]" : "bg-slate-300"
              }`}
            >
              <span
                className={`pointer-events-none flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-md transition-transform duration-200 ${
                  isActive ? "translate-x-9" : "translate-x-0.5"
                }`}
              >
                {isToggling ? (
                  <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
                ) : (
                  <Power
                    className={`h-4 w-4 ${
                      isActive ? "text-[#10B981]" : "text-slate-400"
                    }`}
                  />
                )}
              </span>
            </button>
          </div>
        </div>

        {/* Form Ubah Judul Pemilihan */}
        <form
          onSubmit={handleSaveTitle}
          className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="judul_pemilihan"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Judul Pemilihan
            </label>
            <input
              id="judul_pemilihan"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: PILKETOS SMA Negeri 1 2026/2027"
              className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            />
          </div>

          <button
            type="submit"
            disabled={isSavingTitle}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSavingTitle ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Simpan Judul
              </>
            )}
          </button>
        </form>

        {feedback && (
          <div
            className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-medium ${
              feedback.type === "success"
                ? "border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {feedback.type === "success" ? (
              <Check className="h-4 w-4 shrink-0 text-[#10B981]" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>
    </BentoCard>
  );
}
