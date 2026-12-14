"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  PieChart,
  Users,
} from "lucide-react";
import { BentoCard } from "@/components/bento-card";
import {
  buildCategoryParticipation,
  buildClassParticipation,
  type CategoryParticipationRow,
  type ClassParticipationRow,
} from "@/lib/stats";
import { createClient } from "@/lib/supabase/client";
import type { VoterCategory } from "@/types/voter";

export interface ParticipationSummaryData {
  totalPemilih: number;
  sudahMemilih: number;
  categoryParticipation: CategoryParticipationRow[];
  classParticipation: ClassParticipationRow[];
}

interface RealtimeParticipationProps {
  initialData: ParticipationSummaryData;
}

const CATEGORY_BADGE_STYLE: Record<VoterCategory, string> = {
  Siswa: "bg-[#EEF2FF] text-[#4F46E5]",
  Guru: "bg-[#ECFDF5] text-[#059669]",
  TU: "bg-[#FFFBEB] text-[#D97706]",
};

export function RealtimeParticipation({
  initialData,
}: RealtimeParticipationProps) {
  const [data, setData] = useState<ParticipationSummaryData>(initialData);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const isFetchingRef = useRef(false);

  const fetchParticipation = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      const supabase = createClient();
      const { data: voterRows, error } = await supabase
        .from("voters")
        .select("kelas, jenis, has_voted");

      if (error || !Array.isArray(voterRows)) return;

      const totalPemilih = voterRows.length;
      const sudahMemilih = voterRows.filter((v) =>
        Boolean(v.has_voted)
      ).length;

      setData({
        totalPemilih,
        sudahMemilih,
        categoryParticipation: buildCategoryParticipation(voterRows),
        classParticipation: buildClassParticipation(voterRows),
      });
    } finally {
      isFetchingRef.current = false;
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel("admin-dashboard-participation")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "voters" },
        () => {
          void fetchParticipation();
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === "SUBSCRIBED");
      });

    const pollInterval = setInterval(() => {
      void fetchParticipation();
    }, 10000);

    return () => {
      clearInterval(pollInterval);
      void supabase.removeChannel(channel);
    };
  }, [fetchParticipation]);

  const belumMemilih = Math.max(0, data.totalPemilih - data.sudahMemilih);
  const persentasePartisipasi =
    data.totalPemilih > 0
      ? `${((data.sudahMemilih / data.totalPemilih) * 100).toFixed(1)}%`
      : "0%";

  const metrics = [
    {
      label: "Total DPT",
      value: data.totalPemilih.toLocaleString("id-ID"),
      description: "Pemilih terdaftar",
      icon: Users,
      iconBg: "bg-[#EEF2FF]",
      iconColor: "text-[#4F46E5]",
    },
    {
      label: "Sudah Memilih",
      value: data.sudahMemilih.toLocaleString("id-ID"),
      description: "Telah menggunakan hak suara",
      icon: CheckCircle2,
      iconBg: "bg-[#ECFDF5]",
      iconColor: "text-[#10B981]",
    },
    {
      label: "Belum Memilih",
      value: belumMemilih.toLocaleString("id-ID"),
      description: "Menunggu kehadiran",
      icon: Clock,
      iconBg: "bg-[#FFFBEB]",
      iconColor: "text-[#F59E0B]",
    },
    {
      label: "Partisipasi",
      value: persentasePartisipasi,
      description: "Persentase kehadiran",
      icon: PieChart,
      iconBg: "bg-slate-100",
      iconColor: "text-slate-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row with Quick Count Shortcut */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="font-heading text-lg font-extrabold text-slate-900">
            Ringkasan Partisipasi Pemilih
          </h2>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isRealtimeConnected
                ? "bg-[#ECFDF5] text-[#059669]"
                : "bg-[#FFFBEB] text-[#D97706]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isRealtimeConnected ? "bg-[#10B981]" : "bg-[#F59E0B]"
              }`}
            />
            {isRealtimeConnected ? "Live" : "Polling 10d"}
          </span>
        </div>

        <Link
          href="/admin/quick-count"
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-[#4F46E5]/40 hover:text-[#4F46E5]"
        >
          <BarChart3 className="h-4 w-4 text-[#10B981]" />
          Buka Quick Count &amp; Proyektor
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* 4 Kartu Metrik Ringkas */}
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
              <p className="mt-1 text-xs text-slate-500">
                {metric.description}
              </p>
            </BentoCard>
          );
        })}
      </div>

      {/* Partisipasi per Kategori (Siswa / Guru / TU) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {data.categoryParticipation.map((cat) => (
          <BentoCard key={cat.jenis} className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex rounded-full px-3 py-0.5 text-xs font-bold ${
                  CATEGORY_BADGE_STYLE[cat.jenis]
                }`}
              >
                {cat.jenis}
              </span>
              <span className="font-mono text-xs font-bold text-slate-800">
                {cat.percentage.toFixed(1)}%
              </span>
            </div>

            <div className="flex items-baseline justify-between text-xs text-slate-600">
              <span>
                Sudah memilih:{" "}
                <strong className="text-slate-900">{cat.voted}</strong>
              </span>
              <span>
                Total: <strong className="text-slate-900">{cat.total}</strong>
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#4F46E5] transition-all duration-500"
                style={{ width: `${cat.percentage}%` }}
              />
            </div>
          </BentoCard>
        ))}
      </div>

      {/* Tabel Partisipasi per Kelas / Unit */}
      <BentoCard className="overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="font-heading text-base font-extrabold text-slate-900">
            Partisipasi per Kelas / Unit
          </h3>
          <p className="text-xs text-slate-500">
            Evaluasi kehadiran pemilih di setiap kelas atau unit kerja.
          </p>
        </div>

        {data.classParticipation.length === 0 ? (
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
                  <th className="px-6 py-3">Kehadiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {data.classParticipation.map((row) => (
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
    </div>
  );
}
