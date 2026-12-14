import type { ReactNode } from "react";
import { Target, Compass, UserRound } from "lucide-react";
import type { Candidate } from "@/types/candidate";

interface CandidateCardProps {
  candidate: Candidate;
  actions?: ReactNode;
  selected?: boolean;
  onSelect?: () => void;
  compact?: boolean;
}

/**
 * Reusable Modern Bento-Clean CandidateCard component.
 * Used in Admin Candidates management and reusable on the Voter Ballot page.
 */
export function CandidateCard({
  candidate,
  actions,
  selected = false,
  onSelect,
  compact = false,
}: CandidateCardProps) {
  const formattedNumber = String(candidate.nomor_urut).padStart(2, "0");

  return (
    <article
      onClick={onSelect}
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border bg-white shadow-bento transition-all duration-200 ${
        selected
          ? "border-[#4F46E5] ring-2 ring-[#4F46E5]/20 shadow-bento-hover"
          : "border-slate-200 hover:border-indigo-200 hover:shadow-bento-hover"
      } ${onSelect ? "cursor-pointer" : ""}`}
    >
      {/* Photo Header */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        {candidate.foto_url ? (
          <img
            src={candidate.foto_url}
            alt={`Paslon ${formattedNumber} - ${candidate.nama_ketua} & ${candidate.nama_wakil}`}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EEF2FF] to-slate-100 text-slate-400">
            <UserRound className="h-14 w-14 text-[#4F46E5]/40" />
            <span className="mt-2 text-xs font-medium text-slate-400">
              Belum ada foto
            </span>
          </div>
        )}

        {/* Nomor Urut Badge */}
        <div className="absolute left-3.5 top-3.5 flex items-center gap-1.5 rounded-2xl border border-white/60 bg-[#4F46E5] px-3 py-1.5 text-white shadow-sm">
          <span className="text-[11px] font-medium uppercase tracking-wider text-indigo-100">
            No.
          </span>
          <span className="font-heading text-base font-extrabold leading-none">
            {formattedNumber}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div className="space-y-4">
          {/* Names */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4F46E5]">
              Calon Ketua &amp; Wakil Ketua OSIS
            </p>
            <h3 className="mt-1 font-heading text-lg font-extrabold leading-snug text-slate-900">
              {candidate.nama_ketua}
            </h3>
            <p className="text-sm font-semibold text-slate-600">
              &amp; {candidate.nama_wakil}
            </p>
          </div>

          {/* Visi & Misi Summary */}
          <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Target className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span>Visi</span>
              </div>
              <p
                className={`mt-1 text-xs leading-relaxed text-slate-600 ${
                  compact ? "line-clamp-2" : "line-clamp-3"
                }`}
              >
                {candidate.visi || "-"}
              </p>
            </div>

            <div className="border-t border-slate-200/80 pt-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Compass className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Misi</span>
              </div>
              <p
                className={`mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-600 ${
                  compact ? "line-clamp-2" : "line-clamp-3"
                }`}
              >
                {candidate.misi || "-"}
              </p>
            </div>
          </div>
        </div>

        {/* Optional Action Footer */}
        {actions && (
          <div className="mt-4 border-t border-slate-100 pt-4">{actions}</div>
        )}
      </div>
    </article>
  );
}
