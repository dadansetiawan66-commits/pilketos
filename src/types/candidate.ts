export interface Candidate {
  id: string;
  nomor_urut: number;
  nama_ketua: string;
  nama_wakil: string;
  visi: string;
  misi: string;
  foto_url: string | null;
  created_at?: string;
}
