import { createClient } from "./server";

export type SupabaseConnectionErrorDetail = {
  code?: string;
  message: string;
  details?: string;
  hint?: string;
  httpStatus?: number;
};

export type SupabaseConnectionState =
  | {
      status: "connected";
      message: string;
      projectUrl: string;
      latencyMs: number;
      rowCount: number;
    }
  | {
      status: "unconfigured";
      message: string;
    }
  | {
      status: "error";
      message: string;
      projectUrl?: string;
      errorDetail?: SupabaseConnectionErrorDetail;
    };

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  return (
    value.includes("your-project-ref") ||
    value.includes("your-supabase-anon-key") ||
    value.trim().length === 0
  );
}

/**
 * Verifies Supabase configuration, initializes the SSR server client,
 * and queries the `election_settings` table to verify live database access.
 */
export async function checkSupabaseConnection(): Promise<SupabaseConnectionState> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (isPlaceholder(supabaseUrl) || isPlaceholder(supabaseAnonKey)) {
    return {
      status: "unconfigured",
      message:
        "Variabel NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi di .env.local.",
    };
  }

  const normalizedUrl = supabaseUrl!.replace(/\/+$/, "");

  try {
    const supabase = await createClient();

    const startedAt = Date.now();
    const { data, error, status } = await supabase
      .from("election_settings")
      .select("*")
      .limit(1);
    const latencyMs = Date.now() - startedAt;

    if (error) {
      return {
        status: "error",
        projectUrl: normalizedUrl,
        message: `Gagal membaca tabel election_settings: ${error.message}`,
        errorDetail: {
          code: error.code,
          message: error.message,
          details: error.details ?? undefined,
          hint: error.hint ?? undefined,
          httpStatus: status,
        },
      };
    }

    return {
      status: "connected",
      projectUrl: normalizedUrl,
      latencyMs,
      rowCount: data?.length ?? 0,
      message:
        "Koneksi ke Supabase berhasil dan tabel election_settings dapat diakses.",
    };
  } catch (error) {
    const detail =
      error instanceof Error ? error.message : "Terjadi kesalahan jaringan.";
    return {
      status: "error",
      projectUrl: normalizedUrl,
      message: `Gagal terhubung ke Supabase: ${detail}`,
      errorDetail: {
        message: detail,
      },
    };
  }
}
