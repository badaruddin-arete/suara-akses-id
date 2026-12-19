/** Kriteria keberhasilan WCAG 2.2 yang dirujuk aturan pemeriksaan. */

export type TingkatWcag = "A" | "AA" | "AAA";

export interface KriteriaWcag {
  readonly id: string;
  readonly judul: string;
  readonly tingkat: TingkatWcag;
  /** Bagian akhir alamat dokumen Understanding WCAG 2.2 dari W3C. */
  readonly slug: string;
}

export const KRITERIA = {
  "1.1.1": { id: "1.1.1", judul: "Konten Nonteks", tingkat: "A", slug: "non-text-content" },
  "1.3.1": {
    id: "1.3.1",
    judul: "Informasi dan Relasi",
    tingkat: "A",
    slug: "info-and-relationships",
  },
  "2.4.1": { id: "2.4.1", judul: "Lewati Blok", tingkat: "A", slug: "bypass-blocks" },
  "2.4.2": { id: "2.4.2", judul: "Judul Halaman", tingkat: "A", slug: "page-titled" },
  "2.4.4": {
    id: "2.4.4",
    judul: "Tujuan Tautan (Dalam Konteks)",
    tingkat: "A",
    slug: "link-purpose-in-context",
  },
  "2.4.6": { id: "2.4.6", judul: "Judul dan Label", tingkat: "AA", slug: "headings-and-labels" },
  "3.1.1": { id: "3.1.1", judul: "Bahasa Halaman", tingkat: "A", slug: "language-of-page" },
  "3.3.2": {
    id: "3.3.2",
    judul: "Label atau Instruksi",
    tingkat: "A",
    slug: "labels-or-instructions",
  },
  "4.1.2": { id: "4.1.2", judul: "Nama, Peran, Nilai", tingkat: "A", slug: "name-role-value" },
} as const satisfies Record<string, KriteriaWcag>;

export type IdKriteria = keyof typeof KRITERIA;

export function tautanKriteria(id: IdKriteria): string {
  return `https://www.w3.org/WAI/WCAG22/Understanding/${KRITERIA[id].slug}.html`;
}
