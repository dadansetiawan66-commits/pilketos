"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Html5Qrcode } from "html5-qrcode";
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Square,
} from "lucide-react";
import { BentoCard } from "@/components/bento-card";
import { SchoolLogo } from "@/components/school-logo";
import { createClient } from "@/lib/supabase/client";
import {
  normalizeVerifiedVoter,
  saveVoterSession,
  type VerifiedVoterSession,
} from "@/lib/voter-session";

interface QrScannerBoothProps {
  isActive: boolean;
  electionTitle: string;
  schoolName?: string;
  schoolLogoUrl?: string | null;
  period?: string;
}

type FacingMode = "environment" | "user";

export function QrScannerBooth({
  isActive,
  electionTitle,
  schoolName = "SMPN 2 Sukamantri",
  schoolLogoUrl = null,
  period = "2026 - 2027",
}: QrScannerBoothProps) {
  const router = useRouter();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isLockedRef = useRef(false);
  const cooldownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null
  );

  const [facingMode, setFacingMode] = useState<FacingMode>("environment");
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [cameraState, setCameraState] = useState<
    "starting" | "ready" | "stopped" | "error"
  >("starting");
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [showManualInput, setShowManualInput] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifiedVoter, setVerifiedVoter] =
    useState<VerifiedVoterSession | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);

  const clearCooldownTimer = useCallback(() => {
    if (cooldownIntervalRef.current) {
      clearInterval(cooldownIntervalRef.current);
      cooldownIntervalRef.current = null;
    }
  }, []);

  const pauseCamera = useCallback(() => {
    const instance = scannerRef.current;
    if (!instance) return;
    try {
      if (instance.isScanning) {
        instance.pause(true);
      }
    } catch {
      // Ignore if pause is unsupported in current state
    }
  }, []);

  const resumeCamera = useCallback(() => {
    const instance = scannerRef.current;
    if (!instance) return;
    try {
      instance.resume();
    } catch {
      // Ignore if already running or not started
    }
  }, []);

  const stopScanner = useCallback(async () => {
    const instance = scannerRef.current;
    if (!instance) return;
    scannerRef.current = null;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      instance.clear();
    } catch {
      // Ignore cleanup errors
    }
  }, []);

  const unlockScanner = useCallback(() => {
    clearCooldownTimer();
    isLockedRef.current = false;
    setValidationError(null);
    setCooldownSeconds(0);
    if (cameraEnabled) {
      resumeCamera();
    }
  }, [cameraEnabled, clearCooldownTimer, resumeCamera]);

  const startErrorCooldown = useCallback(
    (message: string) => {
      clearCooldownTimer();
      isLockedRef.current = true;
      pauseCamera();
      setValidationError(message);
      setCooldownSeconds(4);

      cooldownIntervalRef.current = setInterval(() => {
        setCooldownSeconds((prev) => {
          if (prev <= 1) {
            clearCooldownTimer();
            isLockedRef.current = false;
            setValidationError(null);
            if (cameraEnabled) {
              resumeCamera();
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    },
    [cameraEnabled, clearCooldownTimer, pauseCamera, resumeCamera]
  );

  const handleGoToVote = useCallback(async () => {
    await stopScanner();
    router.push("/vote");
  }, [router, stopScanner]);

  useEffect(() => {
    if (!verifiedVoter) return;

    const timer = setTimeout(() => {
      void handleGoToVote();
    }, 1200);

    return () => clearTimeout(timer);
  }, [verifiedVoter, handleGoToVote]);

  const verifyToken = useCallback(
    async (rawToken: string) => {
      if (isLockedRef.current) return;

      const kodeToken = rawToken.trim().toUpperCase();
      if (!kodeToken) {
        startErrorCooldown("Masukkan kode token terlebih dahulu.");
        return;
      }

      isLockedRef.current = true;
      pauseCamera();
      setIsVerifying(true);
      setValidationError(null);

      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("verify_voter_token", {
          p_token: kodeToken,
        });

        if (error) {
          startErrorCooldown("Kode QR tidak terdaftar");
          return;
        }

        const record = Array.isArray(data)
          ? ((data[0] as Record<string, unknown> | undefined) ?? null)
          : ((data as Record<string, unknown> | null) ?? null);

        if (!record) {
          startErrorCooldown("Kode QR tidak terdaftar");
          return;
        }

        if ("valid" in record) {
          if (record.valid !== true) {
            const msg =
              typeof record.message === "string" && record.message.trim()
                ? record.message
                : Boolean(record.has_voted)
                  ? "Maaf, kartu QR ini sudah digunakan untuk memilih"
                  : "Kode QR tidak terdaftar";
            startErrorCooldown(msg);
            return;
          }
        } else {
          if (!record.id) {
            startErrorCooldown("Kode QR tidak terdaftar");
            return;
          }
          if (Boolean(record.has_voted)) {
            startErrorCooldown(
              "Maaf, kartu QR ini sudah digunakan untuk memilih"
            );
            return;
          }
        }

        const verified = normalizeVerifiedVoter(record, kodeToken);
        saveVoterSession(verified);

        await stopScanner();
        setVerifiedVoter(verified);
      } catch {
        startErrorCooldown("Kode QR tidak terdaftar");
      } finally {
        setIsVerifying(false);
      }
    },
    [pauseCamera, startErrorCooldown, stopScanner]
  );

  useEffect(() => {
    if (!isActive || !cameraEnabled) {
      void stopScanner();
      if (!cameraEnabled) {
        setCameraState("stopped");
      }
      return;
    }

    let cancelled = false;

    async function startScanner() {
      setCameraState("starting");
      setCameraError(null);
      await stopScanner();

      if (cancelled) return;

      try {
        const { Html5Qrcode: Html5QrcodeClass } = await import("html5-qrcode");
        if (cancelled) return;

        const scanner = new Html5QrcodeClass("qr-reader-container");
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode },
          {
            fps: 10,
            qrbox: { width: 220, height: 220 },
            aspectRatio: 1.333,
          },
          (decodedText) => {
            if (isLockedRef.current) return;
            void verifyToken(decodedText);
          },
          () => {
            // Ignore per-frame scan misses
          }
        );

        if (!cancelled) {
          setCameraState("ready");
        }
      } catch {
        if (!cancelled) {
          setCameraState("error");
          setCameraError(
            "Kamera tidak dapat diakses. Gunakan Input Token Manual."
          );
        }
      }
    }

    void startScanner();

    return () => {
      cancelled = true;
      clearCooldownTimer();
      void stopScanner();
    };
  }, [
    isActive,
    cameraEnabled,
    facingMode,
    clearCooldownTimer,
    stopScanner,
    verifyToken,
  ]);

  function handleStartCamera() {
    if (isVerifying || verifiedVoter) return;
    unlockScanner();
    setCameraEnabled(true);
  }

  function handleStopCamera() {
    if (isVerifying || verifiedVoter) return;
    setCameraEnabled(false);
    setCameraState("stopped");
    void stopScanner();
  }

  function handleSwitchCamera() {
    if (isVerifying || verifiedVoter || !cameraEnabled) return;
    unlockScanner();
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  }

  function handleManualSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isVerifying || verifiedVoter) return;
    if (isLockedRef.current) {
      unlockScanner();
    }
    void verifyToken(manualToken);
  }

  // Real-time bottom status bar message
  function getStatusMessage(): string {
    if (verifiedVoter) {
      return `Identitas terverifikasi: ${verifiedVoter.nama} (${verifiedVoter.kelas}). Mengalihkan ke bilik suara...`;
    }
    if (validationError) {
      return `${validationError} (Aktif kembali dalam ${cooldownSeconds}d)`;
    }
    if (isVerifying) {
      return "Memvalidasi kartu QR ke server...";
    }
    if (cameraState === "ready") {
      return "Kamera aktif. Arahkan kartu QR ke kotak pemindai.";
    }
    if (cameraState === "starting") {
      return "Menyiapkan kamera pemindai QR...";
    }
    if (cameraState === "stopped") {
      return "Kamera dihentikan. Tekan Mulai Kamera atau gunakan Input Token Manual.";
    }
    return cameraError || "Kamera tidak tersedia. Gunakan Input Token Manual.";
  }

  if (!isActive) {
    return (
      <div className="h-dvh max-h-dvh w-full overflow-hidden p-4 md:p-6 flex items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50/60 to-indigo-100/70">
        <BentoCard className="w-full max-w-lg p-8 text-center">
          <div className="mb-4 flex flex-col items-center gap-2">
            <SchoolLogo
              logoUrl={schoolLogoUrl}
              schoolName={schoolName}
              size="lg"
            />
            <p className="font-heading text-sm font-extrabold text-slate-800">
              {schoolName}
            </p>
          </div>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFFBEB] text-[#F59E0B]">
            <Lock className="h-7 w-7" />
          </div>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] px-3 py-1 text-xs font-semibold text-[#F59E0B]">
            Sesi Tidak Aktif &bull; Periode {period}
          </span>
          <h1 className="mt-3 font-heading text-2xl font-extrabold text-slate-900">
            Bilik Suara Belum Dibuka / Sudah Ditutup
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-600">
            Saat ini sesi <strong>{electionTitle}</strong> belum dibuka atau
            telah ditutup oleh panitia.
          </p>
          <div className="mt-5">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-slate-700 hover:text-[#4F46E5]"
            >
              <ShieldCheck className="h-4 w-4 text-[#4F46E5]" />
              Panel Panitia
            </Link>
          </div>
        </BentoCard>
      </div>
    );
  }

  return (
    <div className="h-dvh max-h-dvh w-full overflow-hidden p-4 md:p-6 flex items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50/60 to-indigo-100/70">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full max-w-6xl h-full max-h-[680px]">
        {/* KOLOM KIRI (7 Kolom): Kartu Pemindai QR */}
        <section className="lg:col-span-7 flex h-full min-h-0 flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-bento">
          {/* Compact Mobile School Identity Header (visible below lg) */}
          <div className="flex lg:hidden shrink-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <SchoolLogo
                logoUrl={schoolLogoUrl}
                schoolName={schoolName}
                size="sm"
              />
              <span className="truncate font-heading text-xs font-extrabold text-slate-800">
                {schoolName}
              </span>
            </div>
            <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-[#4F46E5]">
              PERIODE {period}
            </span>
          </div>

          {/* Banner Judul Atas */}
          <div className="shrink-0 rounded-xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 px-5 py-3 text-white shadow-md">
            <h2 className="font-heading text-sm font-bold tracking-wide sm:text-base">
              Pemindai QR E-Voting Ketua dan Wakil Ketua OSIS
            </h2>
          </div>

          {/* Kontrol Kamera & Instruksi */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-600">
              Gunakan kartu QR pemilih yang telah disiapkan untuk melanjutkan
            </p>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleStartCamera}
                disabled={cameraEnabled || isVerifying || Boolean(verifiedVoter)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F46E5] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Play className="h-3 w-3" />
                Mulai Kamera
              </button>

              <button
                type="button"
                onClick={handleStopCamera}
                disabled={
                  !cameraEnabled || isVerifying || Boolean(verifiedVoter)
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Square className="h-3 w-3" />
                Hentikan Kamera
              </button>

              {cameraEnabled && (
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  disabled={isVerifying || Boolean(verifiedVoter)}
                  title="Ganti Kamera Depan/Belakang"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-[#4F46E5]/40 hover:text-[#4F46E5]"
                >
                  <RefreshCw className="h-3 w-3" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowManualInput((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  showManualInput
                    ? "border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5]"
                    : "border-slate-200 bg-white text-slate-600 hover:border-[#4F46E5]/40 hover:text-[#4F46E5]"
                }`}
              >
                <Keyboard className="h-3.5 w-3.5" />
                Input Token Manual
              </button>
            </div>
          </div>

          {/* Area Kamera Utama (flex-1 min-h-0) */}
          <div className="relative flex-1 min-h-0 overflow-hidden rounded-2xl border-2 border-amber-400/80 bg-slate-950 shadow-inner">
            {/* 4 Sudut Siku Putih di Tengah */}
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <div className="relative h-44 w-44 sm:h-52 sm:w-52">
                <span className="absolute left-0 top-0 h-7 w-7 rounded-tl-lg border-l-4 border-t-4 border-white/90" />
                <span className="absolute right-0 top-0 h-7 w-7 rounded-tr-lg border-r-4 border-t-4 border-white/90" />
                <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-lg border-b-4 border-l-4 border-white/90" />
                <span className="absolute bottom-0 right-0 h-7 w-7 rounded-br-lg border-b-4 border-r-4 border-white/90" />

                {/* Garis Animasi Laser Pemindai Halus */}
                {cameraState === "ready" &&
                  !isVerifying &&
                  !verifiedVoter &&
                  !validationError && (
                    <div
                      aria-hidden="true"
                      className="animate-scan-line absolute inset-x-2 h-0.5 rounded-full bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_12px_2px_rgba(251,191,36,0.75)]"
                    />
                  )}
              </div>
            </div>

            {/* Html5Qrcode Viewport */}
            <div
              id="qr-reader-container"
              className="h-full w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover"
            />

            {/* Camera Starting Overlay */}
            {cameraState === "starting" &&
              cameraEnabled &&
              !verifiedVoter &&
              !validationError && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-900/85 text-white">
                  <Camera className="h-8 w-8 animate-pulse text-amber-400" />
                  <p className="text-xs font-medium text-slate-200">
                    Menyiapkan kamera...
                  </p>
                </div>
              )}

            {/* Camera Stopped Overlay */}
            {cameraState === "stopped" && !verifiedVoter && !validationError && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-900/90 px-6 text-center text-white">
                <CameraOff className="h-8 w-8 text-slate-400" />
                <p className="text-xs font-medium text-slate-300">
                  Kamera dihentikan. Tekan <strong>Mulai Kamera</strong> atau
                  gunakan <strong>Input Token Manual</strong>.
                </p>
              </div>
            )}

            {/* Camera Error Overlay */}
            {cameraState === "error" && !verifiedVoter && !validationError && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-900/95 px-6 text-center text-white">
                <CameraOff className="h-8 w-8 text-amber-400" />
                <p className="text-xs leading-relaxed text-slate-300">
                  {cameraError}
                </p>
              </div>
            )}

            {/* Verifying Overlay */}
            {isVerifying && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-slate-900/85 text-white backdrop-blur-xs">
                <Loader2 className="h-8 w-8 animate-spin text-[#10B981]" />
                <p className="text-xs font-semibold">Memvalidasi kartu QR...</p>
              </div>
            )}

            {/* Verified Green Overlay */}
            {verifiedVoter && (
              <div
                role="status"
                className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2.5 bg-[#10B981]/95 px-6 text-center text-white backdrop-blur-xs"
              >
                <CheckCircle2 className="h-11 w-11" />
                <p className="font-heading text-base font-extrabold">
                  Identitas Terverifikasi! Mengalihkan ke bilik suara...
                </p>
                <div className="rounded-xl bg-white/15 px-4 py-2 text-xs">
                  <p className="font-bold">{verifiedVoter.nama}</p>
                  <p className="text-emerald-50">
                    {verifiedVoter.jenis} &bull; {verifiedVoter.kelas}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleGoToVote()}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#059669] shadow-sm transition-colors hover:bg-emerald-50"
                >
                  Lanjut ke Surat Suara &rarr;
                </button>
              </div>
            )}

            {/* Error Red Overlay */}
            {validationError && !verifiedVoter && (
              <div
                role="alert"
                className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2.5 bg-rose-950/92 px-6 text-center text-white backdrop-blur-xs"
              >
                <AlertCircle className="h-10 w-10 text-rose-400" />
                <p className="font-heading text-sm font-bold text-rose-100">
                  {validationError}
                </p>
                <p className="text-xs text-rose-200">
                  Scanner aktif kembali dalam{" "}
                  <strong className="font-mono">{cooldownSeconds}</strong> detik
                </p>
                <button
                  type="button"
                  onClick={unlockScanner}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-500"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Scan Ulang
                </button>
              </div>
            )}
          </div>

          {/* Optional 1-line Manual Token Input Bar */}
          {showManualInput && (
            <form
              onSubmit={handleManualSubmit}
              className="shrink-0 flex items-center gap-2 rounded-xl border border-indigo-200 bg-[#EEF2FF]/60 p-1.5"
            >
              <input
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value.toUpperCase())}
                placeholder="Masukkan kode token manual..."
                disabled={isVerifying || Boolean(verifiedVoter)}
                className="min-w-0 flex-1 rounded-lg bg-white px-3 py-2 font-mono text-xs font-bold tracking-widest text-slate-900 uppercase placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
              />
              <button
                type="submit"
                disabled={
                  isVerifying || !manualToken.trim() || Boolean(verifiedVoter)
                }
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#4338CA] disabled:opacity-50"
              >
                {isVerifying ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Verifikasi"
                )}
              </button>
            </form>
          )}

          {/* Bar Status Bawah */}
          <div className="shrink-0 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700">
            <span className="truncate">{getStatusMessage()}</span>
            <Link
              href="/admin"
              className="shrink-0 text-xs font-semibold text-slate-500 hover:text-[#4F46E5]"
            >
              Panitia
            </Link>
          </div>
        </section>

        {/* KOLOM KANAN (5 Kolom): Kartu Identitas Sekolah & Acara */}
        <aside className="hidden lg:flex lg:col-span-5 h-full min-h-0 flex-col items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-6 text-center shadow-bento">
          {/* Logo Sekolah */}
          <div className="flex h-24 w-24 md:h-28 md:w-28 shrink-0 items-center justify-center rounded-2xl border border-slate-100 bg-white p-2.5 shadow-md">
            {schoolLogoUrl ? (
              <img
                src={schoolLogoUrl}
                alt={`Logo ${schoolName}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <ShieldCheck className="h-14 w-14 text-[#4F46E5]" />
            )}
          </div>

          {/* Banner Judul & Periode */}
          <div className="w-full rounded-2xl border-b-4 border-amber-400 bg-gradient-to-br from-slate-900 to-blue-950 p-5 text-center text-white shadow-lg">
            <h1 className="font-heading text-lg font-extrabold leading-snug tracking-wide md:text-xl">
              PEMILIHAN KETUA DAN WAKIL KETUA OSIS
            </h1>
            <p className="mt-2 text-xs font-bold uppercase tracking-widest text-amber-300">
              PERIODE {period}
            </p>
          </div>

          {/* Nama Sekolah & Deskripsi */}
          <div className="space-y-2.5">
            <h2 className="font-heading text-xl font-extrabold text-slate-800 md:text-2xl">
              {schoolName}
            </h2>
            <p className="mx-auto max-w-sm text-sm leading-relaxed text-slate-600">
              Pemilihan Ketua OSIS secara digital untuk mewujudkan pemilihan yang
              tertib, transparan, dan bertanggung jawab.
            </p>
          </div>

          {/* Teks Penutup Ringan */}
          <p className="text-xs text-slate-400">
            Silakan pindai QR pemilih untuk memulai proses pemilihan.
          </p>
        </aside>
      </div>
    </div>
  );
}
