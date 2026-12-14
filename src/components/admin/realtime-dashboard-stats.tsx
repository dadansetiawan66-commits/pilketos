"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  PieChart,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import { BentoCard } from "@/components/bento-card";
import { SchoolLogo } from "@/components/school-logo";
import {
  buildClassParticipation,
  type CandidateVoteSummary,
  type DashboardStatsData,
} from "@/lib/stats";
import { createClient } from "@/lib/supabase/client";

interface RealtimeDashboardStatsProps {
  initialStats: DashboardStatsData;
  electionTitle: string;
  schoolName?: string;
  schoolLogoUrl?: string | null;
  period?: string;
}

export function RealtimeDashboardStats({
  initialStats,
  electionTitle,
  schoolName = "SMPN 2 Sukamantri",
  schoolLogoUrl = null,
  period = "2026 - 2027",
}: RealtimeDashboardStatsProps) {
  const [stats, setStats] = useState<DashboardStatsData>(initialStats);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>("");
  const [isProjectorMode, setIsProjectorMode] = useState(false);
  const isFetchingRef = useRef(false);

  const fetchLatestStats = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      const supabase = createClient();

      const [votersRes, candidatesRes, votesRes] = await Promise.all([
        supabase.from("voters").select("kelas, has_voted"),
        supabase
          .from("candidates")
          .select("id, nomor_urut, nama_ketua, nama_wakil, foto_url")
          .order("nomor_urut", { ascending: true }),
        supabase.from("votes").select("candidate_id"),
      ]);

      const voterRows =
        !votersRes.error && Array.isArray(votersRes.data)
          ? votersRes.data
          : null;

      const totalPemilih = voterRows ? voterRows.length : stats.totalPemilih;
      const sudahMemilih = voterRows
        ? voterRows.filter((v) => Boolean(v.has_voted)).length
        : stats.sudahMemilih;

      const classParticipation = voterRows
        ? buildClassParticipation(voterRows)
        : stats.classParticipation;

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

      setStats({
        totalPemilih,
        sudahMemilih,
        totalSuara,
        candidateResults,
        classParticipation,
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
  }, [stats.totalPemilih, stats.sudahMemilih, stats.classParticipation]);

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
      .channel("admin-quick-count-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "votes" },
        () => {
          void fetchLatestStats();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "voters" },
        () => {
          void fetchLatestStats();
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === "SUBSCRIBED");
      });

    // Fallback auto-polling every 10 seconds
    const pollInterval = setInterval(() => {
      void fetchLatestStats();
    }, 10000);

    return () => {
      clearInterval(pollInterval);
      void supabase.removeChannel(channel);
    };
  }, [fetchLatestStats]);

  // Sync Escape key & browser fullscreen exit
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
      // Fallback gracefully to fixed fullscreen overlay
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

  const belumMemilih = Math.max(0, stats.totalPemilih - stats.sudahMemilih);
  const persentasePartisipasi =
    stats.totalPemilih > 0
      ? `${((stats.sudahMemilih / stats.totalPemilih) * 100).toFixed(1)}%`
      : "0%";

  const metrics = [
    {
      label: "Total Pemilih",
      value: stats.totalPemilih.toLocaleString("id-ID"),
      description: "Pemilih terdaftar di DPT",
      icon: Users,
      iconBg: "bg-[#EEF2FF]",
      iconColor: "text-[#4F46E5]",
    },
    {
      label: "Sudah Memilih",
      value: stats.sudahMemilih.toLocaleString("id-ID"),
      description: "Suara sah telah masuk",
      icon: CheckCircle2,
      iconBg: "bg-[#ECFDF5]",
      iconColor: "text-[#10B981]",
    },
    {
      label: "Belum Memilih",
      value: belumMemilih.toLocaleString("id-ID"),
      description: "Menunggu menggunakan hak suara",
      icon: Clock,
      iconBg: "bg-[#FFFBEB]",
      iconColor: "text-[#F59E0B]",
    },
    {
      label: "Persentase Partisipasi",
      value: persentasePartisipasi,
      description: "Tingkat kehadiran pemilih",
      icon: PieChart,
      iconBg: "bg-slate-100",
      iconColor: "text-slate-700",
    },
  ];

  const maxVotes = Math.max(
    1,
    ...stats.candidateResults.map((candidate) => candidate.votes)
  );

  const sortedLeaderboard = [...stats.candidateResults].sort(
    (a, b) => b.votes - a.votes || a.nomor_urut - b.nomor_urut
  );

  return (
    <div className="space-y-6">
      {/* Live Indicator Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">
          Statistik partisipasi &amp; perolehan suara real-time
          {lastUpdatedAt ? ` • Diperbarui ${lastUpdatedAt}` : ""}
        </p>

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

      {/* 4 Kartu Metrik Ringkas (Bento Grid) */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <BentoCard key={metric.label} className="p-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">
                  {metric.label}
                </span>
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl ${metric.iconBg} ${metric.iconColor}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-4 font-heading text-3xl font-extrabold text-slate-900">
                {metric.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{metric.description}</p>
            </BentoCard>
          );
        })}
      </div>

      {/* Grafik Perolehan Suara Quick Count */}
      <BentoCard className="p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5]">
              <BarChart3 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-extrabold text-slate-900">
                Grafik Perolehan Suara
              </h2>
              <p className="text-xs text-slate-500">
                Total suara masuk:{" "}
                <strong className="text-slate-800">
                  {stats.totalSuara.toLocaleString("id-ID")}
                </strong>{" "}
                suara
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void enterProjectorMode()}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#4F46E5]/40 hover:bg-white hover:text-[#4F46E5]"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#4F46E5]" />
            Mode Layar Proyektor
          </button>
        </div>

        {stats.candidateResults.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 text-center text-sm text-slate-500">
            Belum ada kandidat yang terdaftar.
          </div>
        ) : (
          <div className="space-y-4">
            {stats.candidateResults.map((candidate) => {
              const percentage =
                stats.totalSuara > 0
                  ? (candidate.votes / stats.totalSuara) * 100
                  : 0;
              const barWidth =
                stats.totalSuara > 0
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

                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200/80">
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

      {/* Tabel Ringkasan Partisipasi per Kelas */}
      <BentoCard className="overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-heading text-base font-extrabold text-slate-900">
            Partisipasi per Kelas / Unit
          </h2>
          <p className="text-xs text-slate-500">
            Pantau persentase kehadiran pemilih di setiap kelas atau unit.
          </p>
        </div>

        {stats.classParticipation.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            Belum ada data pemilih terdaftar.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Kelas / Unit</th>
                  <th className="px-6 py-3 text-right">Total</th>
                  <th className="px-6 py-3 text-right">Sudah Memilih</th>
                  <th className="px-6 py-3 text-right">Belum Memilih</th>
                  <th className="px-6 py-3">Persentase Kehadiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {stats.classParticipation.map((row) => (
                  <tr
                    key={row.kelas}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-6 py-3 font-semibold text-slate-900">
                      {row.kelas}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs text-slate-600">
                      {row.total.toLocaleString("id-ID")}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs font-semibold text-[#10B981]">
                      {row.voted.toLocaleString("id-ID")}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs text-slate-500">
                      {row.notVoted.toLocaleString("id-ID")}
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-[#10B981] transition-all duration-500"
                            style={{ width: `${row.percentage}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-800">
                          {row.percentage.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </BentoCard>

      {/* Fullscreen Projector / Live Event Leaderboard Mode */}
      {isProjectorMode && (
        <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-slate-950 text-white p-6 sm:p-10">
          {/* Projector Top Bar */}
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
            <div className="flex items-center gap-4">
              <SchoolLogo
                logoUrl={schoolLogoUrl}
                schoolName={schoolName}
                size="lg"
              />
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3.5 py-1 text-xs font-bold tracking-wider text-emerald-400 border border-emerald-500/30">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    </span>
                    ● LIVE QUICK COUNT
                  </span>
                  <span className="text-xs font-semibold text-slate-300">
                    {schoolName}
                  </span>
                  {lastUpdatedAt && (
                    <span className="text-xs text-slate-400">
                      • Update: {lastUpdatedAt}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 font-heading text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                  {electionTitle}
                </h2>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                  Periode {period}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 px-5 py-3 text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Total Suara Masuk
                </p>
                <p className="font-heading text-2xl font-extrabold text-white">
                  {stats.totalSuara.toLocaleString("id-ID")}{" "}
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

          {/* Projector Leaderboard */}
          <div className="mx-auto mt-8 w-full max-w-6xl flex-1 space-y-5">
            {sortedLeaderboard.map((candidate, index) => {
              const percentage =
                stats.totalSuara > 0
                  ? (candidate.votes / stats.totalSuara) * 100
                  : 0;
              const barWidth =
                stats.totalSuara > 0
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
                            <span className="inline-flex items-center gap-1 rounded-xl bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300 border border-amber-500/30">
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
