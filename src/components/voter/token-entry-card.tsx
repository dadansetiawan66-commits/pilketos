"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { BentoCard } from "@/components/bento-card";
import { createClient } from "@/lib/supabase/client";
import {
  normalizeVerifiedVoter,
  saveVoterSession,
} from "@/lib/voter-session";

interface TokenEntryCardProps {
  isActive: boolean;
  electionTitle: string;
}

export function TokenEntryCard({
  isActive,
  electionTitle,
}: TokenEntryCardProps) {
  const router = useRouter();
  const [tokenInput, setTokenInput] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleVerify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanedToken = tokenInput.trim().toUpperCase();
    if (!cleanedToken) {
      setErrorMessage("Masukkan kode token QR pada kartu pemilih Anda.");
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const { data: rpcData, error: rpcError } = await supabase.rpc(
        "verify_voter_token",
        { token_input: cleanedToken }
      );

      let voterRecord: Record<string, unknown> | null = null;

      if (!rpcError && rpcData) {
        voterRecord = Array.isArray(rpcData)
          ? ((rpcData[0] as Record<string, unknown> | undefined) ?? null)
          : (rpcData as Record<string, unknown>);
      } else {
        const { data: directData, error: directError } = await supabase
          .from("voters")
          .select("id, nis, nama, kelas, jenis, qr_token, has_voted")
          .eq("qr_token", cleanedToken)
          .maybeSingle();

        if (directError) throw directError;
        voterRecord = directData as Record<string, unknown> | null;
      }

      if (!voterRecord) {
        setErrorMessage(
          "Token tidak ditemukan. Periksa kembali kode pada kartu pemilih Anda."
        );
        return;
      }

      if (Boolean(voterRecord.has_voted)) {
        setErrorMessage(
          "Token ini sudah digunakan untuk memilih dan tidak dapat dipakai ulang."
        );
        return;
      }

      const verified = normalizeVerifiedVoter(voterRecord, cleanedToken);
      saveVoterSession(verified);

      router.push("/vote");
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Gagal memverifikasi token: ${err.message}`
          : "Terjadi kesalahan saat memverifikasi token."
      );
    } finally {
      setIsVerifying(false);
    }
  }

  return (
    <BentoCard className="p-6 sm:p-8 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5]">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-heading text-base font-bold text-slate-900">
                Verifikasi Kartu Pemilih
              </h2>
              <p className="text-xs text-slate-500">{electionTitle}</p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              isActive
                ? "bg-[#ECFDF5] text-[#10B981]"
                : "bg-[#FFFBEB] text-[#F59E0B]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isActive ? "bg-[#10B981]" : "bg-[#F59E0B]"
              }`}
            />
            {isActive ? "Bilik Dibuka" : "Bilik Ditutup"}
          </span>
        </div>

        <form onSubmit={handleVerify} className="mt-5 space-y-3.5">
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="home_voter_token"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Masukkan Token / Hasil Scan QR
            </label>
            <input
              id="home_voter_token"
              type="text"
              required
              disabled={!isActive || isVerifying}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
              placeholder="Contoh: A7K9P2QX"
              className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-center font-mono text-base font-bold tracking-widest text-slate-900 uppercase placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={!isActive || isVerifying}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isVerifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Memverifikasi Token...
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Verifikasi &amp; Lanjut Memilih
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Berlaku untuk seluruh pemilih: <strong>Siswa</strong>,{" "}
        <strong>Guru</strong>, dan <strong>Staf TU</strong>.
      </p>
    </BentoCard>
  );
}
