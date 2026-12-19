/**
 * Pohon sintaksis abstrak (AST) untuk snapshot ARIA.
 *
 * Satu simpul mewakili satu objek di pohon aksesibilitas peramban: peran
 * (role), nama yang dapat diakses (accessible name), atribut status seperti
 * `level` atau `checked`, teks sebaris, properti seperti `/url`, dan anak.
 */

/** Nilai atribut: `true` untuk atribut tanpa nilai seperti `[checked]`. */
export type NilaiAtribut = string | true;

export interface SimpulAria {
  /** Peran ARIA, misalnya `link`, `heading`, atau `text` untuk teks lepas. */
  readonly peran: string;
  /** Nama yang dapat diakses; `null` bila simpul tidak punya nama. */
  readonly nama: string | null;
  /** Atribut status di dalam kurung siku, misalnya `level` atau `checked`. */
  readonly atribut: Readonly<Record<string, NilaiAtribut>>;
  /** Teks sebaris setelah titik dua, misalnya isi paragraf atau kolom isian. */
  readonly teks: string | null;
  /** Properti berawalan garis miring, misalnya `url` dari `/url`. */
  readonly properti: Readonly<Record<string, string>>;
  readonly anak: readonly SimpulAria[];
  /** Nomor baris (mulai 1) pada teks snapshot sumber. */
  readonly baris: number;
}

/** Keterangan halaman yang tidak tercakup di snapshot ARIA. */
export interface MetaHalaman {
  /** Alamat halaman atau jalur berkas sumber. */
  readonly sumber: string | null;
  /** Nilai atribut `lang` pada elemen `<html>`; `null` bila tidak diketahui. */
  readonly bahasa: string | null;
  /** Isi `<title>`; `null` bila tidak diketahui. */
  readonly judul: string | null;
  /** Waktu perekaman dalam format ISO 8601. */
  readonly direkam: string | null;
  /** `true` bila bahasa dan judul benar-benar dibaca dari halaman. */
  readonly lengkap: boolean;
}

export interface DokumenAria {
  readonly meta: MetaHalaman;
  readonly akar: readonly SimpulAria[];
}

export const META_KOSONG: MetaHalaman = {
  sumber: null,
  bahasa: null,
  judul: null,
  direkam: null,
  lengkap: false,
};

/** Menelusuri pohon secara depth-first sesuai urutan baca. */
export function* telusuri(
  simpul: readonly SimpulAria[],
  leluhur: readonly SimpulAria[] = [],
): Generator<{ simpul: SimpulAria; leluhur: readonly SimpulAria[] }> {
  for (const s of simpul) {
    yield { simpul: s, leluhur };
    yield* telusuri(s.anak, [...leluhur, s]);
  }
}

/** Jalur logis yang mudah dibaca, misalnya `main > list > listitem[2] > link`. */
export function jalurLogis(simpul: SimpulAria, leluhur: readonly SimpulAria[]): string {
  const bagian = [...leluhur, simpul].map((s) => (s.nama ? `${s.peran} "${s.nama}"` : s.peran));
  return bagian.join(" > ");
}

/** Teks yang dibacakan untuk simpul: nama, lalu teks sebaris. */
export function teksSimpul(simpul: SimpulAria): string {
  return [simpul.nama, simpul.teks].filter((t): t is string => t !== null && t !== "").join(" ");
}
