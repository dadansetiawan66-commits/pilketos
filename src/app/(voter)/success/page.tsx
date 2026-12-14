"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { BentoCard } from "@/components/bento-card";

const CONFETTI_PIECES = [
  { left: "8%", delay: "0s", color: "#4F46E5", size: "h-2.5 w-2.5" },
  { left: "16%", delay: "0.3s", color: "#10B981", size: "h-3 w-2" },
  { left: "24%", delay: "0.6s", color: "#F59E0B", size: "h-2.5 w-2.5" },
  { left: "34%", delay: "0.15s", color: "#EC4899", size: "h-3 w-2" },
  { left: "44%", delay: "0.45s", color: "#4F46E5", size: "h-2.5 w-2.5" },
  { left: "54%", delay: "0.25s", color: "#10B981", size: "h-3 w-2" },
  { left: "64%", delay: "0.55s", color: "#F59E0B", size: "h-2.5 w-2.5" },
  { left: "74%", delay: "0.1s", color: "#6366F1", size: "h-3 w-2" },
  { left: "84%", delay: "0.4s", color: "#10B981", size: "h-2.5 w-2.5" },
  { left: "92%", delay: "0.2s", color: "#F59E0B", size: "h-3 w-2" },
];

export default function SuccessPage() {
  const router = useRouter();
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const timeout = setTimeout(() => {
      router.replace("/");
    }, 5000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [router]);

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg items-center justify-center py-6">
      <BentoCard className="relative w-full overflow-hidden p-8 text-center sm:p-10">
        {/* Lightweight Confetti Animation */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-64 overflow-hidden"
        >
          {CONFETTI_PIECES.map((piece, idx) => (
            <span
              key={idx}
              style={{
                left: piece.left,
                animationDelay: piece.delay,
                backgroundColor: piece.color,
              }}
              className={`confetti-piece absolute -top-3 rounded-xs ${piece.size}`}
            />
          ))}
        </div>

        <div className="relative z-10">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#ECFDF5] text-[#10B981] ring-8 ring-[#ECFDF5]/60">
            <CheckCircle2 className="h-11 w-11" />
          </div>

          <span className="mt-5 inline-flex rounded-full bg-[#ECFDF5] px-3.5 py-1 text-xs font-semibold text-[#10B981]">
            Pemilihan Berhasil
          </span>

          <h1 className="mt-3 font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Terima kasih! Suaramu telah tercatat
          </h1>

          <p className="mx-auto mt-2.5 max-w-sm text-sm leading-relaxed text-slate-600">
            Hak suara Anda telah disimpan secara aman dan rahasia. Bilik suara
            akan siap untuk pemilih berikutnya.
          </p>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-xs font-medium text-slate-600">
            Kembali ke halaman scan QR dalam{" "}
            <span className="font-heading text-sm font-extrabold text-[#4F46E5]">
              {secondsLeft}
            </span>{" "}
            detik...
          </div>

          <div className="mt-5">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA]"
            >
              Kembali Sekarang
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </BentoCard>
    </div>
  );
}
