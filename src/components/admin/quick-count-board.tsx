"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Maximize2,
  Minimize2,
  PieChart,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import { BentoCard } from "@/components/bento-card";
import { SchoolLogo } from "@/components/school-logo";
import type { CandidateVoteSummary } from "@/lib/stats";
import { createClient } from "@/lib/supabase/client";

export interface QuickCountInitialData {
  totalPemilih: number;
  sudahMemilih: number;
  totalSuara: number;
  candidateResults: CandidateVoteSummary[];
}

interface QuickCountBoardProps {
  initialData: QuickCountInitialData;
  electionTitle: string;
  schoolName: string;
  schoolLogoUrl: string | null;
  period: string;
}

export function QuickCountBoard({
  initialData,
  electionTitle,
  schoolName,
  schoolLogoUrl,
  period,
}: QuickCountBoardProps) {
  const [data, setData] = useState<QuickCountInitialData>(initialData);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>("");
  const [isProjectorMode, setIsProjectorMode] = useState(false);
  const isFetchingRef = useRef(false);

  const fetchQuickCount = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      const supabase = createClient();

      const [totalRes, votedRes, candidatesRes, votesRes] = await Promise.all([
        supabase.from("voters").select("*", { count: "exact", head: true }),
        supabase
          .from("voters")
          .select("*", { count: "exact", head: true })
          .eq("has_voted", true),
        supabase
          .from("candidates")
          .select("id, nomor_urut, nama_ketua, nama_wakil, foto_url")
          .order("nomor_urut", { ascending: true }),
        supabase.from("votes").select("candidate_id"),
      ]);

      const totalPemilih =
        !totalRes.error && typeof totalRes.count === "number"
          ? totalRes.count
          : data.totalPemilih;

      const sudahMemilih =
        !votedRes.error && typeof votedRes.count === "number"
          ? votedRes.count
          : data.sudahMemilih;

      const voteCounts = new Map<string, number>();
      if (!votesRes.error && Array.isArray(votesRes.data)) {
        for (const row of votesRes.data) {
          const cid = String(row.candidate_id ?? "");
          if (cid) {
            voteCounts.set(cid, (voteCounts.get(cid) ?? 0) + 1);
          }
        }
      }

      const candidateList = Array.isArray(candidatesRes.data)
        ? candidatesRes.data
        : [];

      const candidateResults: CandidateVoteSummary[] = candidateList.map(
        (c) => ({
          id: String(c.id),
          nomor_urut: Number(c.nomor_urut),
          nama_ketua: String(c.nama_ketua),
          nama_wakil: String(c.nama_wakil),
          foto_url: c.foto_url ? String(c.foto_url) : null,
          votes: voteCounts.get(String(c.id)) ?? 0,
        })
      );

      const totalSuara = candidateResults.reduce(
        (sum, item) => sum + item.votes,
        0
      );

      setData({
        totalPemilih,
        sudahMemilih,
        totalSuara,
        candidateResults,
      });

      setLastUpdatedAt(
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    } finally {
      isFetchingRef.current = false;
    }
  }, [data.totalPemilih, data.sudahMemilih]);

  useEffect(() => {
    setLastUpdatedAt(
      new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    );

    const supabase = createClient();

    const channel = supabase
      .channel("admin-quick-count-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "votes" },
        () => {
          void fetchQuickCount();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "voters" },
        () => {
          void fetchQuickCount();
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === "SUBSCRIBED");
      });

    const pollInterval = setInterval(() => {
      void fetchQuickCount();
    }, 10000);

    return () => {
      clearInterval(pollInterval);
      void supabase.removeChannel(channel);
    };
  }, [fetchQuickCount]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isProjectorMode) {
        setIsProjectorMode(false);
      }
    }
    function handleFullscreenChange() {
      if (!document.fullscreenElement && isProjectorMode) {
        setIsProjectorMode(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [isProjectorMode]);

  async function enterProjectorMode() {
    setIsProjectorMode(true);
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fallback to fixed fullscreen overlay
    }
  }

  async function exitProjectorMode() {
    setIsProjectorMode(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore exit errors
    }
  }

  const persentasePartisipasi =
    data.totalPemilih > 0
      ? `${((data.sudahMemilih / data.totalPemilih) * 100).toFixed(1)}%`
      : "0%";

  const maxVotes = Math.max(
    1,
    ...data.candidateResults.map((candidate) => candidate.votes)
  );

  const sortedLeaderboard = [...data.candidateResults].sort(
    (a, b) => b.votes - a.votes || a.nomor_urut - b.nomor_urut
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Quick Count Real-Time
            </h1>
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                isRealtimeConnected
                  ? "border-[#10B981]/30 bg-[#ECFDF5] text-[#059669]"
                  : "border-[#F59E0B]/30 bg-[#FFFBEB] text-[#D97706]"
              }`}
            >
              <span className="relative flex h-2 w-2">
                {isRealtimeConnected && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-75" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    isRealtimeConnected ? "bg-[#10B981]" : "bg-[#F59E0B]"
                  }`}
                />
              </span>
              <span>
                {isRealtimeConnected ? "Live • Terhubung" : "Live • Polling 10d"}
              </span>
            </div>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {schoolName} &bull; Periode {period}
            {lastUpdatedAt ? ` • Diperbarui ${lastUpdatedAt}` : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void enterProjectorMode()}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA]"
        >
          <Maximize2 className="h-4 w-4" />
          Mode Proyektor (Layar Penuh)
        </button>
      </div>

      {/* Ringkasan Suara Masuk */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <BentoCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Suara Masuk
            </span>
            <CheckCircle2 className="h-5 w-5 text-[#10B981]" />
          </div>
          <p className="mt-2 font-heading text-3xl font-extrabold text-slate-900">
            {data.totalSuara.toLocaleString("id-ID")}
          </p>
        </BentoCard>

        <BentoCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total DPT
            </span>
            <Users className="h-5 w-5 text-[#4F46E5]" />
          </div>
          <p className="mt-2 font-heading text-3xl font-extrabold text-slate-900">
            {data.totalPemilih.toLocaleString("id-ID")}
          </p>
        </BentoCard>

        <BentoCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Persentase Partisipasi
            </span>
            <PieChart className="h-5 w-5 text-[#F59E0B]" />
          </div>
          <p className="mt-2 font-heading text-3xl font-extrabold text-slate-900">
            {persentasePartisipasi}
          </p>
        </BentoCard>
      </div>

      {/* Kartu Peringkat / Persentase Suara Paslon */}
      {sortedLeaderboard.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {sortedLeaderboard.map((candidate, index) => {
            const pct =
              data.totalSuara > 0
                ? (candidate.votes / data.totalSuara) * 100
                : 0;
            const isLeader = index === 0 && candidate.votes > 0;

            return (
              <BentoCard
                key={candidate.id}
                className={`p-5 ${
                  isLeader ? "border-[#4F46E5]/50 ring-2 ring-[#4F46E5]/10" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-[#EEF2FF] px-2.5 py-1 text-xs font-extrabold text-[#4F46E5]">
                    Peringkat #{index + 1} &bull; No.{" "}
                    {String(candidate.nomor_urut).padStart(2, "0")}
                  </span>
                  {isLeader && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-bold text-[#D97706]">
                      <Trophy className="h-3 w-3" />
                      Unggul
                    </span>
                  )}
                </div>

                <h2 className="mt-3 font-heading text-base font-extrabold text-slate-900">
                  {candidate.nama_ketua} &amp; {candidate.nama_wakil}
                </h2>

                <div className="mt-4 flex items-baseline justify-between">
                  <p className="font-heading text-2xl font-extrabold text-[#4F46E5]">
                    {pct.toFixed(1)}%
                  </p>
                  <p className="text-xs font-semibold text-slate-500">
                    {candidate.votes.toLocaleString("id-ID")} suara
                  </p>
                </div>
              </BentoCard>
            );
          })}
        </div>
      )}

      {/* Grafik Batang Perolehan Suara Kandidat */}
      <BentoCard className="p-6 sm:p-7 space-y-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5]">
            <BarChart3 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-heading text-lg font-extrabold text-slate-900">
              Grafik Perolehan Suara Kandidat
            </h2>
            <p className="text-xs text-slate-500">
              Otomatis diperbarui setiap ada suara masuk dari bilik suara.
            </p>
          </div>
        </div>

        {data.candidateResults.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 text-center text-sm text-slate-500">
            Belum ada kandidat yang terdaftar.
          </div>
        ) : (
          <div className="space-y-4">
            {data.candidateResults.map((candidate) => {
              const percentage =
                data.totalSuara > 0
                  ? (candidate.votes / data.totalSuara) * 100
                  : 0;
              const barWidth =
                data.totalSuara > 0
                  ? Math.max(4, (candidate.votes / maxVotes) * 100)
                  : 0;

              return (
                <div
                  key={candidate.id}
                  className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                        {candidate.foto_url ? (
                          <img
                            src={candidate.foto_url}
                            alt={`Paslon ${candidate.nomor_urut}`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-slate-300">
                            <UserRound className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded-lg bg-[#4F46E5] px-2 py-0.5 text-[11px] font-bold text-white">
                            No. {String(candidate.nomor_urut).padStart(2, "0")}
                          </span>
                          <p className="truncate font-heading text-sm font-bold text-slate-900">
                            {candidate.nama_ketua} &amp; {candidate.nama_wakil}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="font-heading text-lg font-extrabold text-slate-900">
                        {candidate.votes.toLocaleString("id-ID")}{" "}
                        <span className="text-xs font-medium text-slate-500">
                          suara
                        </span>
                      </p>
                      <p className="text-xs font-bold text-[#4F46E5]">
                        {percentage.toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className="h-full rounded-full bg-[#4F46E5] transition-all duration-500 ease-out"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </BentoCard>

      {/* Mode Proyektor (Layar Penuh) */}
      {isProjectorMode && (
        <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-slate-950 p-6 text-white sm:p-10">
          {/* Header Proyektor */}
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
            <div className="flex items-center gap-4">
              <SchoolLogo
                logoUrl={schoolLogoUrl}
                schoolName={schoolName}
                size="lg"
              />
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-1 text-xs font-bold tracking-wider text-emerald-400">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    </span>
                    ● LIVE QUICK COUNT
                  </span>
                  <span className="text-sm font-bold text-slate-200">
                    {schoolName}
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Periode {period}
                  </span>
                </div>
                <h2 className="mt-2 font-heading text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                  {electionTitle}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 px-5 py-3 text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Total Suara Masuk
                </p>
                <p className="font-heading text-2xl font-extrabold text-white">
                  {data.totalSuara.toLocaleString("id-ID")}{" "}
                  <span className="text-sm font-semibold text-emerald-400">
                    ({persentasePartisipasi})
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => void exitProjectorMode()}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800"
              >
                <Minimize2 className="h-4 w-4" />
                Keluar
              </button>
            </div>
          </div>

          {/* Grafik Leaderboard Proyektor */}
          <div className="mx-auto mt-8 w-full max-w-6xl flex-1 space-y-5">
            {sortedLeaderboard.map((candidate, index) => {
              const percentage =
                data.totalSuara > 0
                  ? (candidate.votes / data.totalSuara) * 100
                  : 0;
              const barWidth =
                data.totalSuara > 0
                  ? Math.max(4, (candidate.votes / maxVotes) * 100)
                  : 0;
              const isLeader = index === 0 && candidate.votes > 0;

              return (
                <div
                  key={candidate.id}
                  className={`rounded-2xl border p-6 transition-all duration-300 ${
                    isLeader
                      ? "border-indigo-500/60 bg-slate-900/95 shadow-[0_0_40px_-12px_rgba(79,70,229,0.5)]"
                      : "border-slate-800 bg-slate-900/70"
                  }`}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-slate-700 bg-slate-800">
                        {candidate.foto_url ? (
                          <img
                            src={candidate.foto_url}
                            alt={`Paslon ${candidate.nomor_urut}`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-slate-500">
                            <UserRound className="h-8 w-8" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-xl bg-[#4F46E5] px-3 py-1 font-heading text-xs font-extrabold text-white">
                            PASLON {String(candidate.nomor_urut).padStart(2, "0")}
                          </span>
                          {isLeader && (
                            <span className="inline-flex items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300">
                              <Trophy className="h-3.5 w-3.5" />
                              Unggul Sementara
                            </span>
                          )}
                        </div>
                        <h3 className="truncate font-heading text-xl font-extrabold text-white sm:text-2xl">
                          {candidate.nama_ketua} &amp; {candidate.nama_wakil}
                        </h3>
                      </div>
                    </div>

                    <div className="shrink-0 sm:text-right">
                      <p className="font-heading text-3xl font-extrabold text-white sm:text-4xl">
                        {percentage.toFixed(1)}%
                      </p>
                      <p className="text-sm font-medium text-slate-400">
                        {candidate.votes.toLocaleString("id-ID")} suara
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 h-4 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ease-out ${
                        isLeader
                          ? "bg-gradient-to-r from-[#4F46E5] to-[#10B981]"
                          : "bg-[#4F46E5]"
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
