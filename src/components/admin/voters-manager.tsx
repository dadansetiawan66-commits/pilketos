"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { BentoCard } from "@/components/bento-card";
import { generateQrToken } from "@/lib/qr-token";
import { createClient } from "@/lib/supabase/client";
import {
  normalizeVoterCategory,
  type Voter,
  type VoterCategory,
} from "@/types/voter";

interface VotersManagerProps {
  initialVoters: Voter[];
  initialError?: string | null;
}

type StatusFilter = "all" | "voted" | "not_voted";
type JenisFilter = "all" | VoterCategory;

const JENIS_BADGE_STYLES: Record<VoterCategory, string> = {
  Siswa: "bg-[#EEF2FF] text-[#4F46E5]",
  Guru: "bg-[#ECFDF5] text-[#059669]",
  TU: "bg-[#FFFBEB] text-[#D97706]",
};

export function VotersManager({
  initialVoters,
  initialError = null,
}: VotersManagerProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [voters, setVoters] = useState<Voter[]>(
    initialVoters.map((v) => ({
      ...v,
      jenis: normalizeVoterCategory(v.jenis),
    }))
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [jenisFilter, setJenisFilter] = useState<JenisFilter>("all");
  const [kelasFilter, setKelasFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [isImporting, setIsImporting] = useState(false);
  const [resettingId, setResettingId] = useState<string | null>(null);

  // Add / Edit Modal State
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingVoter, setEditingVoter] = useState<Voter | null>(null);
  const [nisInput, setNisInput] = useState("");
  const [namaInput, setNamaInput] = useState("");
  const [kelasInput, setKelasInput] = useState("");
  const [jenisInput, setJenisInput] = useState<VoterCategory>("Siswa");
  const [isSavingForm, setIsSavingForm] = useState(false);

  // Delete Confirmation State
  const [deletingVoter, setDeletingVoter] = useState<Voter | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(
    initialError ? { type: "error", text: initialError } : null
  );

  const kelasOptions = useMemo(() => {
    const set = new Set<string>();
    voters.forEach((v) => {
      if (v.kelas?.trim()) set.add(v.kelas.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [voters]);

  const filteredVoters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return voters.filter((voter) => {
      const matchesSearch =
        !q ||
        voter.nama.toLowerCase().includes(q) ||
        voter.nis.toLowerCase().includes(q);

      const matchesJenis =
        jenisFilter === "all" || voter.jenis === jenisFilter;

      const matchesKelas =
        kelasFilter === "all" || voter.kelas.trim() === kelasFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "voted" && voter.has_voted) ||
        (statusFilter === "not_voted" && !voter.has_voted);

      return matchesSearch && matchesJenis && matchesKelas && matchesStatus;
    });
  }, [voters, searchQuery, jenisFilter, kelasFilter, statusFilter]);

  function getExistingTokenSet() {
    return new Set(voters.map((v) => v.qr_token));
  }

  function handleDownloadCsvTemplate() {
    const csvContent = [
      "nis,nama,kelas,jenis",
      "2026001,Ahmad Fauzi,X-A,Siswa",
      "198504122010011002,Drs. Budi Santoso,Guru Mapel,Guru",
      "199008152015032001,Rina Marlina,Staf Administrasi,TU",
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "template_pemilih_osis.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setFeedback(null);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          if (results.errors.length > 0 && results.data.length === 0) {
            throw new Error(results.errors[0].message);
          }

          const tokenSet = getExistingTokenSet();
          const rowsToInsert: Array<{
            nis: string;
            nama: string;
            kelas: string;
            jenis: VoterCategory;
            qr_token: string;
            has_voted: boolean;
          }> = [];

          for (const rawRow of results.data) {
            const normalized: Record<string, string> = {};
            for (const [key, val] of Object.entries(rawRow)) {
              normalized[key.trim().toLowerCase()] = String(val ?? "").trim();
            }

            const nis = normalized.nis || "";
            const nama = normalized.nama || "";
            const jenis = normalizeVoterCategory(normalized.jenis);
            let kelas = normalized.kelas || "";

            if (!kelas && (jenis === "Guru" || jenis === "TU")) {
              kelas = jenis;
            }

            if (!nis || !nama || !kelas) continue;

            rowsToInsert.push({
              nis,
              nama,
              kelas,
              jenis,
              qr_token: generateQrToken(tokenSet, 8),
              has_voted: false,
            });
          }

          if (rowsToInsert.length === 0) {
            throw new Error(
              "Tidak ada baris valid ditemukan. Pastikan CSV memiliki kolom nis, nama, kelas, dan jenis."
            );
          }

          const supabase = createClient();
          const insertedAll: Voter[] = [];
          const chunkSize = 200;

          for (let i = 0; i < rowsToInsert.length; i += chunkSize) {
            const chunk = rowsToInsert.slice(i, i + chunkSize);
            const { data, error } = await supabase
              .from("voters")
              .insert(chunk)
              .select("*");

            if (error) throw error;
            if (data) {
              insertedAll.push(
                ...(data as Voter[]).map((v) => ({
                  ...v,
                  jenis: normalizeVoterCategory(v.jenis),
                }))
              );
            }
          }

          setVoters((prev) => [...insertedAll, ...prev]);
          setFeedback({
            type: "success",
            text: `Berhasil mengimpor ${insertedAll.length} data pemilih dengan kode QR unik.`,
          });
          router.refresh();
        } catch (err) {
          setFeedback({
            type: "error",
            text:
              err instanceof Error
                ? `Gagal impor CSV: ${err.message}`
                : "Gagal mengimpor file CSV.",
          });
        } finally {
          setIsImporting(false);
          if (fileInputRef.current) {
            fileInputRef.current.value = "";
          }
        }
      },
      error: (error) => {
        setIsImporting(false);
        setFeedback({
          type: "error",
          text: `Gagal membaca file CSV: ${error.message}`,
        });
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      },
    });
  }

  function handleOpenAddModal() {
    setEditingVoter(null);
    setNisInput("");
    setNamaInput("");
    setKelasInput("");
    setJenisInput("Siswa");
    setIsFormModalOpen(true);
  }

  function handleOpenEditModal(voter: Voter) {
    setEditingVoter(voter);
    setNisInput(voter.nis);
    setNamaInput(voter.nama);
    setKelasInput(voter.kelas);
    setJenisInput(normalizeVoterCategory(voter.jenis));
    setIsFormModalOpen(true);
  }

  async function handleSaveForm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);

    const nis = nisInput.trim();
    const nama = namaInput.trim();
    let kelas = kelasInput.trim();

    if (!kelas && (jenisInput === "Guru" || jenisInput === "TU")) {
      kelas = jenisInput;
    }

    if (!nis || !nama || !kelas) {
      setFeedback({
        type: "error",
        text: "NIS / NIP, nama, dan kelas/jabatan wajib diisi.",
      });
      return;
    }

    setIsSavingForm(true);
    try {
      const supabase = createClient();

      if (editingVoter) {
        const { data, error } = await supabase
          .from("voters")
          .update({
            nis,
            nama,
            kelas,
            jenis: jenisInput,
          })
          .eq("id", editingVoter.id)
          .select("*")
          .single();

        if (error) throw error;

        const updated: Voter = {
          ...(data as Voter),
          jenis: normalizeVoterCategory((data as Voter).jenis),
        };

        setVoters((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        setIsFormModalOpen(false);
        setEditingVoter(null);
        setFeedback({
          type: "success",
          text: `Data pemilih ${updated.nama} berhasil diperbarui.`,
        });
      } else {
        const tokenSet = getExistingTokenSet();
        const qrToken = generateQrToken(tokenSet, 8);

        const { data, error } = await supabase
          .from("voters")
          .insert({
            nis,
            nama,
            kelas,
            jenis: jenisInput,
            qr_token: qrToken,
            has_voted: false,
          })
          .select("*")
          .single();

        if (error) throw error;

        const created: Voter = {
          ...(data as Voter),
          jenis: normalizeVoterCategory((data as Voter).jenis),
        };

        setVoters((prev) => [created, ...prev]);
        setIsFormModalOpen(false);
        setFeedback({
          type: "success",
          text: `Pemilih ${created.nama} berhasil ditambahkan (Token: ${qrToken}).`,
        });
      }

      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? `Gagal menyimpan pemilih: ${err.message}`
            : "Gagal menyimpan data pemilih.",
      });
    } finally {
      setIsSavingForm(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingVoter) return;
    setIsDeleting(true);
    setFeedback(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("voters")
        .delete()
        .eq("id", deletingVoter.id);

      if (error) throw error;

      setVoters((prev) => prev.filter((v) => v.id !== deletingVoter.id));
      setFeedback({
        type: "success",
        text: `Data pemilih ${deletingVoter.nama} (${deletingVoter.nis}) berhasil dihapus.`,
      });
      setDeletingVoter(null);
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? `Gagal menghapus pemilih: ${err.message}`
            : "Gagal menghapus data pemilih.",
      });
      setDeletingVoter(null);
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleResetStatus(voter: Voter) {
    setResettingId(voter.id);
    setFeedback(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("voters")
        .update({ has_voted: false })
        .eq("id", voter.id)
        .select("*")
        .single();

      if (error) throw error;

      const updated: Voter = {
        ...(data as Voter),
        jenis: normalizeVoterCategory((data as Voter).jenis),
      };

      setVoters((prev) =>
        prev.map((item) => (item.id === voter.id ? updated : item))
      );
      setFeedback({
        type: "success",
        text: `Status memilih untuk ${voter.nama} (${voter.nis}) berhasil direset.`,
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? `Gagal mereset status: ${err.message}`
            : "Gagal mereset status pemilih.",
      });
    } finally {
      setResettingId(null);
    }
  }

  const isGuruOrTu = jenisInput === "Guru" || jenisInput === "TU";

  return (
    <div className="space-y-6">
      {/* Header & Action Buttons */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Data Pemilih
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola pemilih (Siswa, Guru, TU) via CSV (kolom{" "}
            <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-xs">
              nis, nama, kelas, jenis
            </code>
            ) atau tambah satuan dengan token QR otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadCsvTemplate}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-slate-600" />
            <span>Unduh Template CSV</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvUpload}
            className="sr-only"
            id="csv-voter-upload"
          />
          <label
            htmlFor="csv-voter-upload"
            className={`inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-[#4F46E5]/40 hover:text-[#4F46E5] ${
              isImporting ? "pointer-events-none opacity-60" : ""
            }`}
          >
            {isImporting ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#4F46E5]" />
            ) : (
              <Upload className="h-4 w-4 text-[#4F46E5]" />
            )}
            <span>{isImporting ? "Mengimpor CSV..." : "Import CSV"}</span>
          </label>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA]"
          >
            <Plus className="h-4 w-4" />
            Tambah Pemilih
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border p-4 text-sm ${
            feedback.type === "success"
              ? "border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#10B981]" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search & Filters Bento Card */}
      <BentoCard className="p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau NIS / NIP..."
              className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={jenisFilter}
              onChange={(e) => setJenisFilter(e.target.value as JenisFilter)}
              aria-label="Filter jenis pemilih"
              className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-700 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            >
              <option value="all">Semua Jenis</option>
              <option value="Siswa">Siswa</option>
              <option value="Guru">Guru</option>
              <option value="TU">TU</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={kelasFilter}
              onChange={(e) => setKelasFilter(e.target.value)}
              aria-label="Filter kelas atau unit"
              className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-700 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            >
              <option value="all">Semua Kelas / Jabatan</option>
              {kelasOptions.map((kelas) => (
                <option key={kelas} value={kelas}>
                  {kelas}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              aria-label="Filter status memilih"
              className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-700 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            >
              <option value="all">Semua Status</option>
              <option value="voted">Sudah Memilih</option>
              <option value="not_voted">Belum Memilih</option>
            </select>
          </div>
        </div>
      </BentoCard>

      {/* Voters Table */}
      <BentoCard className="overflow-hidden">
        {filteredVoters.length === 0 ? (
          <div className="p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              {voters.length === 0 ? (
                <FileSpreadsheet className="h-6 w-6" />
              ) : (
                <UserCheck className="h-6 w-6" />
              )}
            </div>
            <h2 className="mt-4 font-heading text-base font-bold text-slate-900">
              {voters.length === 0
                ? "Belum Ada Data Pemilih"
                : "Data Pemilih Tidak Ditemukan"}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              {voters.length === 0
                ? "Unggah file CSV dengan kolom nis, nama, kelas, jenis atau tambahkan pemilih secara manual."
                : "Coba ubah kata kunci pencarian atau filter jenis, kelas, dan status."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">NIS / NIP</th>
                  <th className="px-5 py-3.5">Nama Pemilih</th>
                  <th className="px-5 py-3.5">Jenis</th>
                  <th className="px-5 py-3.5">Kelas / Jabatan</th>
                  <th className="px-5 py-3.5">Token QR</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {filteredVoters.map((voter) => (
                  <tr
                    key={voter.id}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs font-medium text-slate-600">
                      {voter.nis}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {voter.nama}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          JENIS_BADGE_STYLES[voter.jenis]
                        }`}
                      >
                        {voter.jenis}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                      {voter.kelas}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-[#4F46E5]">
                        {voter.qr_token}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      {voter.has_voted ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#10B981]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                          Sudah Memilih
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                          Belum Memilih
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleResetStatus(voter)}
                          disabled={
                            !voter.has_voted || resettingId === voter.id
                          }
                          title={
                            voter.has_voted
                              ? "Reset status pemilih agar dapat memilih ulang"
                              : "Pemilih belum menggunakan hak suara"
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#F59E0B]/60 hover:bg-[#FFFBEB] hover:text-[#B45309] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {resettingId === voter.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5" />
                          )}
                          Reset Status
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(voter)}
                          title="Edit data pemilih"
                          aria-label={`Edit ${voter.nama}`}
                          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:border-[#4F46E5]/40 hover:text-[#4F46E5]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingVoter(voter)}
                          title="Hapus data pemilih"
                          aria-label={`Hapus ${voter.nama}`}
                          className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 p-1.5 text-rose-600 transition-colors hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </BentoCard>

      {/* Modal Tambah / Edit Pemilih */}
      {isFormModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="voter-form-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2
                  id="voter-form-modal-title"
                  className="font-heading text-lg font-bold text-slate-900"
                >
                  {editingVoter ? "Edit Data Pemilih" : "Tambah Pemilih Satuan"}
                </h2>
                <p className="text-xs text-slate-500">
                  {editingVoter
                    ? "Perbarui identitas atau kategori pemilih."
                    : "Kode QR token 8 karakter akan dibuat otomatis."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                disabled={isSavingForm}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4 p-6">
              <div className="space-y-1.5">
                <label
                  htmlFor="voter_jenis"
                  className="block text-sm font-medium text-slate-700"
                >
                  Jenis Pemilih
                </label>
                <select
                  id="voter_jenis"
                  value={jenisInput}
                  onChange={(e) =>
                    setJenisInput(e.target.value as VoterCategory)
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm font-medium text-slate-900 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
                >
                  <option value="Siswa">Siswa</option>
                  <option value="Guru">Guru</option>
                  <option value="TU">TU</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="voter_nis"
                  className="block text-sm font-medium text-slate-700"
                >
                  NIS / NIP
                </label>
                <input
                  id="voter_nis"
                  type="text"
                  required
                  value={nisInput}
                  onChange={(e) => setNisInput(e.target.value)}
                  placeholder={
                    isGuruOrTu
                      ? "Contoh: 198504122010011002"
                      : "Contoh: 2026001"
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm text-slate-900 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="voter_nama"
                  className="block text-sm font-medium text-slate-700"
                >
                  Nama Lengkap
                </label>
                <input
                  id="voter_nama"
                  type="text"
                  required
                  value={namaInput}
                  onChange={(e) => setNamaInput(e.target.value)}
                  placeholder={
                    isGuruOrTu
                      ? "Contoh: Drs. Budi Santoso"
                      : "Contoh: Ahmad Fauzi"
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm text-slate-900 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="voter_kelas"
                  className="block text-sm font-medium text-slate-700"
                >
                  {isGuruOrTu ? "Kelas / Jabatan" : "Kelas"}
                </label>
                <input
                  id="voter_kelas"
                  type="text"
                  required={!isGuruOrTu}
                  value={kelasInput}
                  onChange={(e) => setKelasInput(e.target.value)}
                  placeholder={
                    isGuruOrTu
                      ? "Guru Mapel / Staf TU"
                      : "Contoh: XI IPA 2"
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm text-slate-900 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
                />
                {isGuruOrTu && (
                  <p className="text-[11px] text-slate-500">
                    Jika dikosongkan, otomatis terisi &ldquo;{jenisInput}&rdquo;.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  disabled={isSavingForm}
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingForm}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#4338CA] disabled:opacity-60"
                >
                  {isSavingForm ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : editingVoter ? (
                    "Simpan Perubahan"
                  ) : (
                    "Simpan Pemilih"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dialog Konfirmasi Hapus */}
      {deletingVoter && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-voter-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <h3
                  id="delete-voter-title"
                  className="font-heading text-lg font-bold text-slate-900"
                >
                  Yakin ingin menghapus data pemilih ini?
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Data pemilih{" "}
                  <span className="font-semibold text-slate-900">
                    {deletingVoter.nama}
                  </span>{" "}
                  (NIS/NIP:{" "}
                  <span className="font-mono text-xs">{deletingVoter.nis}</span>
                  ) akan dihapus permanen dari daftar pemilih.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingVoter(null)}
                disabled={isDeleting}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 disabled:opacity-60"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  "Ya, Hapus"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
