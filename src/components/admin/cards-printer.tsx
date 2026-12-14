"use client";

import { useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { AlertCircle, Printer, QrCode, ShieldCheck } from "lucide-react";
import { BentoCard } from "@/components/bento-card";
import {
  normalizeVoterCategory,
  type Voter,
  type VoterCategory,
} from "@/types/voter";

interface CardsPrinterProps {
  voters: Voter[];
  electionTitle: string;
  schoolName?: string;
  schoolLogoUrl?: string | null;
  period?: string;
  initialError?: string | null;
}

type JenisFilter = "all" | VoterCategory;

const VIP_THEME: Record<
  VoterCategory,
  {
    gradient: string;
    badgeLabel: string;
    cornerBorder: string;
    pillClass: string;
  }
> = {
  Siswa: {
    gradient: "bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500",
    badgeLabel: "PESERTA • SISWA",
    cornerBorder: "border-indigo-600",
    pillClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  Guru: {
    gradient: "bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600",
    badgeLabel: "DEWAN GURU",
    cornerBorder: "border-emerald-600",
    pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  TU: {
    gradient: "bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500",
    badgeLabel: "STAF TU",
    cornerBorder: "border-amber-500",
    pillClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
};

export function CardsPrinter({
  voters,
  electionTitle,
  schoolName = "SMPN 2 Sukamantri",
  schoolLogoUrl = null,
  period = "2026 - 2027",
  initialError = null,
}: CardsPrinterProps) {
  const [selectedJenis, setSelectedJenis] = useState<JenisFilter>("all");
  const [selectedKelas, setSelectedKelas] = useState("all");

  const normalizedVoters = useMemo(
    () =>
      voters.map((v) => ({
        ...v,
        jenis: normalizeVoterCategory(v.jenis),
      })),
    [voters]
  );

  const kelasOptions = useMemo(() => {
    const set = new Set<string>();
    normalizedVoters.forEach((v) => {
      if (selectedJenis !== "all" && v.jenis !== selectedJenis) return;
      if (v.kelas?.trim()) set.add(v.kelas.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [normalizedVoters, selectedJenis]);

  const filteredVoters = useMemo(() => {
    return normalizedVoters.filter((v) => {
      const matchesJenis =
        selectedJenis === "all" || v.jenis === selectedJenis;
      const matchesKelas =
        selectedKelas === "all" || v.kelas.trim() === selectedKelas;
      return matchesJenis && matchesKelas;
    });
  }, [normalizedVoters, selectedJenis, selectedKelas]);

  function handleJenisChange(value: JenisFilter) {
    setSelectedJenis(value);
    setSelectedKelas("all");
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="space-y-6">
      {/* Header & Print Controls (hidden when printing) */}
      <div className="no-print print:hidden space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Cetak Kartu QR
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Desain Modern VIP Event Pass sesuai kategori (Siswa, Guru, TU)
              dengan identitas {schoolName}.
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            disabled={filteredVoters.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            Cetak Kartu (Print / PDF)
          </button>
        </div>

        {initialError && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
            <span>{initialError}</span>
          </div>
        )}

        <BentoCard className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="filter-jenis-print"
                  className="text-sm font-semibold text-slate-700"
                >
                  Jenis:
                </label>
                <select
                  id="filter-jenis-print"
                  value={selectedJenis}
                  onChange={(e) =>
                    handleJenisChange(e.target.value as JenisFilter)
                  }
                  className="rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2 text-sm text-slate-800 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
                >
                  <option value="all">Semua</option>
                  <option value="Siswa">Siswa</option>
                  <option value="Guru">Guru</option>
                  <option value="TU">TU</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="filter-kelas-print"
                  className="text-sm font-semibold text-slate-700"
                >
                  Kelas / Jabatan:
                </label>
                <select
                  id="filter-kelas-print"
                  value={selectedKelas}
                  onChange={(e) => setSelectedKelas(e.target.value)}
                  className="rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2 text-sm text-slate-800 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
                >
                  <option value="all">Semua Kelas / Jabatan</option>
                  {kelasOptions.map((kelas) => (
                    <option key={kelas} value={kelas}>
                      {kelas}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="text-xs font-medium text-slate-500">
              Menampilkan{" "}
              <span className="font-bold text-slate-800">
                {filteredVoters.length}
              </span>{" "}
              kartu pemilih
            </p>
          </div>
        </BentoCard>
      </div>

      {/* Modern VIP Festival / Conference Pass Grid */}
      {filteredVoters.length === 0 ? (
        <BentoCard className="no-print print:hidden p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFFBEB] text-[#F59E0B]">
            <QrCode className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-heading text-lg font-bold text-slate-900">
            Belum Ada Kartu untuk Dicetak
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Tambahkan data pemilih terlebih dahulu atau ubah filter untuk
            menampilkan kartu QR.
          </p>
        </BentoCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 print:grid-cols-2">
          {filteredVoters.map((voter) => {
            const theme = VIP_THEME[voter.jenis];

            return (
              <div
                key={voter.id}
                className="qr-card-item relative flex h-auto w-full flex-col rounded-2xl border border-slate-300 bg-white shadow-sm print:h-auto print:rounded-xl print:border-slate-400 print:shadow-none"
              >
                {/* Modern Mesh Gradient + Dot Grid Header */}
                <div
                  className={`${theme.gradient} relative rounded-t-2xl px-4 py-3.5 text-white print:rounded-t-xl`}
                >
                  {/* Subtle Dot Grid Pattern Overlay */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-t-2xl print:rounded-t-xl"
                    style={{
                      backgroundImage:
                        "radial-gradient(rgba(255, 255, 255, 0.24) 1px, transparent 1px)",
                      backgroundSize: "12px 12px",
                    }}
                  />

                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
                        {schoolLogoUrl ? (
                          <img
                            src={schoolLogoUrl}
                            alt={`Logo ${schoolName}`}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <ShieldCheck className="h-5 w-5 text-slate-700" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="font-heading text-xs font-extrabold uppercase tracking-wide text-white leading-tight">
                          {schoolName}
                        </p>
                        <p className="text-[11px] font-medium text-white/90 leading-snug">
                          {electionTitle ||
                            "E-Voting Ketua & Wakil Ketua OSIS"}
                        </p>
                        <p className="text-[10px] font-semibold text-white/80 leading-snug">
                          Periode {period}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-full border border-white/30 bg-white/20 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-white backdrop-blur-sm">
                      {theme.badgeLabel}
                    </span>
                  </div>
                </div>

                {/* Ticket Stub Body */}
                <div className="flex items-center justify-between gap-4 px-4 py-4">
                  {/* Left Column: Voter Info */}
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                      NAMA PEMILIH
                    </p>
                    <p className="mt-0.5 font-heading text-lg font-extrabold leading-tight text-slate-900 break-words">
                      {voter.nama}
                    </p>

                    <div className="mt-2.5 space-y-1 rounded-lg border border-slate-200/80 bg-slate-50 p-2 text-xs text-slate-600">
                      <p className="break-words">
                        NIS/NIP:{" "}
                        <strong className="font-mono font-bold text-slate-900">
                          {voter.nis}
                        </strong>
                      </p>
                      <p className="break-words">
                        {voter.jenis === "Siswa" ? "Kelas" : "Kelas / Unit"}:{" "}
                        <strong className="font-semibold text-slate-800">
                          {voter.kelas}
                        </strong>
                      </p>
                    </div>
                  </div>

                  {/* Right Column: QR Scanner Frame */}
                  <div className="flex shrink-0 flex-col items-center gap-2">
                    <div className="relative rounded-xl border border-slate-200 bg-white p-2.5 shadow-md print:shadow-none">
                      {/* Colored Corner Brackets */}
                      <span
                        className={`pointer-events-none absolute -left-0.5 -top-0.5 h-3.5 w-3.5 rounded-tl-md border-l-2 border-t-2 ${theme.cornerBorder}`}
                      />
                      <span
                        className={`pointer-events-none absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-tr-md border-r-2 border-t-2 ${theme.cornerBorder}`}
                      />
                      <span
                        className={`pointer-events-none absolute -bottom-0.5 -left-0.5 h-3.5 w-3.5 rounded-bl-md border-b-2 border-l-2 ${theme.cornerBorder}`}
                      />
                      <span
                        className={`pointer-events-none absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-br-md border-b-2 border-r-2 ${theme.cornerBorder}`}
                      />

                      <QRCodeSVG
                        value={voter.qr_token}
                        size={76}
                        level="M"
                        bgColor="#FFFFFF"
                        fgColor="#0F172A"
                      />
                    </div>

                    <span
                      className={`rounded-full border px-3 py-0.5 font-mono text-[11px] font-bold tracking-widest ${theme.pillClass}`}
                    >
                      {voter.qr_token}
                    </span>
                  </div>
                </div>

                {/* Ticket Tear Line with Left & Right Half-Circle Cutouts */}
                <div className="relative flex items-center px-3">
                  <span
                    aria-hidden="true"
                    className="absolute -left-2.5 h-5 w-5 rounded-full border border-slate-300 bg-[#F8FAFC] print:border-slate-400 print:bg-white"
                  />
                  <div className="w-full border-t border-dashed border-slate-300 print:border-slate-400" />
                  <span
                    aria-hidden="true"
                    className="absolute -right-2.5 h-5 w-5 rounded-full border border-slate-300 bg-[#F8FAFC] print:border-slate-400 print:bg-white"
                  />
                </div>

                {/* Card Footer (No truncation, full readable text) */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[11px] leading-snug text-slate-600">
                  <span>Pindai QR atau masukkan token di bilik suara</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                    1x Pakai &bull; Rahasia
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
