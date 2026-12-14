"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Check,
  ImagePlus,
  Loader2,
  Save,
} from "lucide-react";
import { BentoCard } from "@/components/bento-card";
import { SchoolLogo } from "@/components/school-logo";
import { createClient } from "@/lib/supabase/client";

export interface SchoolIdentityData {
  id: string | number | null;
  school_name: string;
  school_logo_url: string | null;
  period: string;
}

interface SchoolIdentityCardProps {
  initialIdentity: SchoolIdentityData;
}

export function SchoolIdentityCard({
  initialIdentity,
}: SchoolIdentityCardProps) {
  const router = useRouter();
  const [settingsId, setSettingsId] = useState<string | number | null>(
    initialIdentity.id
  );
  const [schoolName, setSchoolName] = useState(
    initialIdentity.school_name || "SMPN 2 Sukamantri"
  );
  const [period, setPeriod] = useState(
    initialIdentity.period || "2026 - 2027"
  );
  const [currentLogoUrl, setCurrentLogoUrl] = useState<string | null>(
    initialIdentity.school_logo_url
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    initialIdentity.school_logo_url
  );
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(currentLogoUrl);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile, currentLogoUrl]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFeedback({
        type: "error",
        text: "File logo harus berupa gambar (PNG, JPG, atau WEBP).",
      });
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setFeedback({
        type: "error",
        text: "Ukuran file logo maksimal 3 MB.",
      });
      return;
    }

    setFeedback(null);
    setSelectedFile(file);
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = schoolName.trim() || "SMPN 2 Sukamantri";
    const trimmedPeriod = period.trim() || "2026 - 2027";
    setIsSaving(true);
    setFeedback(null);

    try {
      const supabase = createClient();
      let logoUrl = currentLogoUrl;

      if (selectedFile) {
        const ext = selectedFile.name.split(".").pop()?.toLowerCase() || "png";
        const filePath = `school-logo-${Date.now()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("school-assets")
          .upload(filePath, selectedFile, {
            cacheControl: "3600",
            upsert: true,
          });

        if (uploadError) {
          throw new Error(`Gagal mengunggah logo: ${uploadError.message}`);
        }

        const { data: publicUrlData } = supabase.storage
          .from("school-assets")
          .getPublicUrl(filePath);

        logoUrl = publicUrlData.publicUrl;
      }

      const targetId = settingsId ?? 1;
      const { data, error } = await supabase
        .from("election_settings")
        .upsert(
          {
            id: targetId,
            school_name: trimmedName,
            school_logo_url: logoUrl,
            period: trimmedPeriod,
          },
          { onConflict: "id" }
        )
        .select("id, school_name, school_logo_url, period")
        .single();

      if (error) throw error;

      if (data?.id !== undefined) {
        setSettingsId(data.id);
      }
      setSchoolName(data?.school_name ?? trimmedName);
      setPeriod(data?.period ?? trimmedPeriod);
      setCurrentLogoUrl(data?.school_logo_url ?? logoUrl);
      setSelectedFile(null);
      setFeedback({
        type: "success",
        text: "Identitas & logo sekolah berhasil disimpan.",
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? `Gagal menyimpan identitas: ${err.message}`
            : "Gagal menyimpan identitas sekolah.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <BentoCard className="p-6 sm:p-7">
      <form onSubmit={handleSave} className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5]">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-extrabold text-slate-900">
                Identitas Sekolah
              </h2>
              <p className="text-xs text-slate-500">
                Ditampilkan pada halaman scan QR, surat suara, sidebar admin,
                dan kartu QR.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA] disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Simpan Identitas
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:items-center">
          {/* Logo Preview & Upload */}
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 md:col-span-5">
            <SchoolLogo
              logoUrl={previewUrl}
              schoolName={schoolName}
              size="lg"
            />
            <div className="min-w-0 space-y-1.5">
              <p className="text-xs font-semibold text-slate-800">
                Logo Sekolah
              </p>
              <p className="text-[11px] text-slate-500">
                PNG, JPG, atau WEBP ke bucket{" "}
                <code className="rounded bg-slate-200/70 px-1 py-0.5">
                  school-assets
                </code>
              </p>
              <label
                htmlFor="school_logo_upload"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-[#4F46E5]/40 hover:text-[#4F46E5]"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {selectedFile ? "Ganti File" : "Upload Logo"}
              </label>
              <input
                id="school_logo_upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
              {selectedFile && (
                <p className="truncate text-[11px] font-medium text-[#10B981]">
                  {selectedFile.name}
                </p>
              )}
            </div>
          </div>

          {/* School Name & Period Inputs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:col-span-7">
            <div className="space-y-1.5">
              <label
                htmlFor="school_name_input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Nama Sekolah
              </label>
              <input
                id="school_name_input"
                type="text"
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="SMPN 2 Sukamantri"
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="school_period_input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Periode Kepengurusan
              </label>
              <input
                id="school_period_input"
                type="text"
                required
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                placeholder="2026 - 2027"
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
              />
            </div>
          </div>
        </div>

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
      </form>
    </BentoCard>
  );
}
