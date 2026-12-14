"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Eye,
  Loader2,
  Lock,
  Target,
  UserRound,
  Vote,
  X,
} from "lucide-react";
import { BentoCard } from "@/components/bento-card";
import { createClient } from "@/lib/supabase/client";
import {
  clearVoterSession,
  readVoterSession,
  type VerifiedVoterSession,
} from "@/lib/voter-session";
import type { Candidate } from "@/types/candidate";
import type { VoterCategory } from "@/types/voter";

interface VotingBoothProps {
  isActive: boolean;
  electionTitle: string;
  schoolName?: string;
  schoolLogoUrl?: string | null;
  period?: string;
  candidates: Candidate[];
}

const VOTER_JENIS_BADGE: Record<VoterCategory, string> = {
  Guru: "border border-[#4F46E5]/20 bg-[#EEF2FF] text-[#4F46E5]",
  TU: "border border-[#F59E0B]/25 bg-[#FFFBEB] text-[#D97706]",
  Siswa: "border border-[#10B981]/25 bg-[#ECFDF5] text-[#059669]",
};

function getDynamicGreeting(voter: VerifiedVoterSession): string {
  if (voter.jenis === "Guru" || voter.jenis === "TU") {
    return `Selamat Datang, Bapak/Ibu ${voter.nama}`;
  }
  return `Halo, ${voter.nama}`;
}

function getCategorySubtitle(voter: VerifiedVoterSession): string {
  const unit = voter.kelas.trim();
  if (!unit) return "";
  if (voter.jenis === "Siswa") {
    return unit.toLowerCase().startsWith("kelas") ? unit : `Kelas ${unit}`;
  }
  return unit;
}

export function VotingBooth({
  isActive,
  electionTitle,
  period = "2026 - 2027",
  candidates,
}: VotingBoothProps) {
  const router = useRouter();

  const [verifiedVoter, setVerifiedVoter] =
    useState<VerifiedVoterSession | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  const [visionModalCandidate, setVisionModalCandidate] =
    useState<Candidate | null>(null);
  const [confirmCandidate, setConfirmCandidate] = useState<Candidate | null>(
    null
  );

  const [isSubmittingVote, setIsSubmittingVote] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const saved = readVoterSession();
    if (!saved || saved.has_voted) {
      router.replace("/");
      return;
    }
    setVerifiedVoter(saved);
    setIsCheckingSession(false);
  }, [router]);

  if (!isActive) {
    return (
      <div className="mx-auto flex flex-1 items-center justify-center py-6">
        <BentoCard className="w-full max-w-lg p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFFBEB] text-[#F59E0B]">
            <Lock className="h-7 w-7" />
          </div>
          <span className="mt-4 inline-flex rounded-full bg-[#FFFBEB] px-3 py-1 text-xs font-semibold text-[#F59E0B]">
            Sesi Ditutup
          </span>
          <h1 className="mt-3 font-heading text-2xl font-extrabold text-slate-900">
            Bilik Suara Belum Dibuka / Sudah Ditutup
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            Sesi <strong>{electionTitle}</strong> saat ini sedang ditutup oleh
            panitia.
          </p>
        </BentoCard>
      </div>
    );
  }

  if (isCheckingSession || !verifiedVoter) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-[#4F46E5]" />
        <p className="text-sm font-medium text-slate-500">
          Memeriksa sesi pemilih...
        </p>
      </div>
    );
  }

  async function handleConfirmVote() {
    if (!verifiedVoter || !confirmCandidate) return;
    setIsSubmittingVote(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();

      const { error } = await supabase.rpc("submit_vote", {
        p_token: verifiedVoter.token || verifiedVoter.qr_token,
        p_candidate_id: confirmCandidate.id,
      });

      if (error) {
        throw new Error(error.message);
      }

      clearVoterSession();
      router.replace("/success");
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Gagal mengirim suara: ${err.message}`
          : "Terjadi kesalahan saat menyimpan suara."
      );
      setConfirmCandidate(null);
    } finally {
      setIsSubmittingVote(false);
    }
  }

  const categorySubtitle = getCategorySubtitle(verifiedVoter);

  return (
    <div className="flex flex-1 min-h-0 flex-col justify-between gap-3">
      {/* Compact Voter Greeting Bar (shrink-0, no duplicate school logo) */}
      <BentoCard className="shrink-0 px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                VOTER_JENIS_BADGE[verifiedVoter.jenis]
              }`}
            >
              {verifiedVoter.jenis}
              {categorySubtitle ? ` • ${categorySubtitle}` : ""}
            </span>

            <h1 className="font-heading text-base font-extrabold text-slate-900 sm:text-lg">
              {getDynamicGreeting(verifiedVoter)}
            </h1>

            <span className="text-xs text-slate-500">
              Baca visi &amp; misi calon, lalu klik{" "}
              <strong className="text-slate-700">PILIH PASLON INI</strong>.
            </span>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1 text-[11px] font-semibold text-slate-600">
            <Vote className="h-3.5 w-3.5 text-[#4F46E5]" />
            {electionTitle} &bull; Periode {period}
          </span>
        </div>
      </BentoCard>

      {errorMessage && (
        <div
          role="alert"
          className="shrink-0 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs sm:text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Candidate Grid (flex-1 min-h-0) */}
      {candidates.length === 0 ? (
        <BentoCard className="flex-1 flex items-center justify-center p-8 text-center">
          <p className="text-sm text-slate-600">
            Belum ada pasangan calon yang terdaftar untuk pemilihan ini.
          </p>
        </BentoCard>
      ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 py-1">
          {candidates.map((candidate) => {
            const formattedNumber = String(candidate.nomor_urut).padStart(
              2,
              "0"
            );

            return (
              <article
                key={candidate.id}
                className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-bento transition-all duration-200 hover:border-indigo-200 hover:shadow-bento-hover"
              >
                {/* Proportional Candidate Photo (No Cropping) */}
                <div className="relative h-44 sm:h-48 lg:flex-1 lg:min-h-0 w-full overflow-hidden border-b border-slate-100 bg-slate-50 flex items-center justify-center">
                  {candidate.foto_url ? (
                    <img
                      src={candidate.foto_url}
                      alt={`Paslon ${formattedNumber} - ${candidate.nama_ketua} & ${candidate.nama_wakil}`}
                      className="h-full w-full object-contain p-2"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EEF2FF] to-slate-100 text-slate-400">
                      <UserRound className="h-14 w-14 text-[#4F46E5]/40" />
                    </div>
                  )}

                  <div className="absolute left-3 top-3 flex h-11 w-11 flex-col items-center justify-center rounded-xl border border-white/50 bg-[#4F46E5] text-white shadow-md">
                    <span className="text-[9px] font-semibold uppercase tracking-wider text-indigo-100 leading-none">
                      No.
                    </span>
                    <span className="font-heading text-lg font-extrabold leading-tight">
                      {formattedNumber}
                    </span>
                  </div>
                </div>

                {/* Names & Action Buttons (Compact Spacing) */}
                <div className="flex shrink-0 flex-col gap-3 p-3.5 sm:p-4">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#4F46E5]">
                      Calon Ketua &amp; Wakil Ketua OSIS
                    </p>
                    <h2 className="mt-0.5 font-heading text-base font-extrabold leading-snug text-slate-900 sm:text-lg">
                      {candidate.nama_ketua}
                    </h2>
                    <p className="text-xs font-semibold text-slate-600 sm:text-sm">
                      &amp; {candidate.nama_wakil}
                    </p>
                  </div>

                  <div className="shrink-0 space-y-2">
                    <button
                      type="button"
                      onClick={() => setVisionModalCandidate(candidate)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#4F46E5]/40 hover:bg-white hover:text-[#4F46E5]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Lihat Visi &amp; Misi
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmCandidate(candidate)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2.5 text-xs sm:text-sm font-extrabold tracking-wide text-white shadow-sm transition-colors hover:bg-[#4338CA]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      PILIH PASLON INI
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Visi & Misi */}
      {visionModalCandidate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="visi-misi-modal-title"
        >
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <span className="inline-flex rounded-lg bg-[#EEF2FF] px-2.5 py-0.5 text-xs font-bold text-[#4F46E5]">
                  Paslon No.{" "}
                  {String(visionModalCandidate.nomor_urut).padStart(2, "0")}
                </span>
                <h3
                  id="visi-misi-modal-title"
                  className="mt-1 font-heading text-lg font-extrabold text-slate-900"
                >
                  {visionModalCandidate.nama_ketua} &amp;{" "}
                  {visionModalCandidate.nama_wakil}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVisionModalCandidate(null)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup modal visi misi"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Target className="h-4 w-4 text-[#4F46E5]" />
                  <span>Visi</span>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {visionModalCandidate.visi || "-"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Compass className="h-4 w-4 text-[#10B981]" />
                  <span>Misi</span>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {visionModalCandidate.misi || "-"}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={() => setVisionModalCandidate(null)}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = visionModalCandidate;
                  setVisionModalCandidate(null);
                  setConfirmCandidate(chosen);
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA]"
              >
                <CheckCircle2 className="h-4 w-4" />
                PILIH PASLON INI
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Pilihan */}
      {confirmCandidate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-vote-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF2FF] font-heading text-xl font-extrabold text-[#4F46E5]">
                {String(confirmCandidate.nomor_urut).padStart(2, "0")}
              </div>
              <h3
                id="confirm-vote-title"
                className="mt-4 font-heading text-lg font-extrabold text-slate-900"
              >
                Apakah kamu yakin memilih Paslon Nomor{" "}
                {confirmCandidate.nomor_urut}?
              </h3>
              <p className="mt-1.5 text-sm font-semibold text-[#4F46E5]">
                {confirmCandidate.nama_ketua} &amp; {confirmCandidate.nama_wakil}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Pilihan tidak dapat diubah setelah suara dikirim.
              </p>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmCandidate(null)}
                disabled={isSubmittingVote}
                className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmVote}
                disabled={isSubmittingVote}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#059669] disabled:opacity-60"
              >
                {isSubmittingVote ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Mengirim...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Ya, Kirim Suara
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
