/**
 * Pengurai snapshot ARIA ke AST.
 *
 * Format masukan adalah keluaran `locator.ariaSnapshot()` Playwright, yaitu
 * subset YAML: setiap baris berupa butir daftar `- ` dengan indentasi dua
 * spasi per tingkat. Kunci butir berbentuk `peran "nama" [atribut]`, dapat
 * diikuti `: teks` atau `:` bila butir punya anak. Butir berawalan `/`,
 * misalnya `- /url: /beranda`, adalah properti milik simpul induknya.
 *
 * Pengurai ditulis sendiri, bukan memakai pustaka YAML umum, agar setiap
 * baris yang menyimpang ditolak dengan nomor baris yang tepat dan agar ukuran
 * masukan dapat dibatasi sebelum memori habis.
 */

import type { DokumenAria, MetaHalaman, NilaiAtribut, SimpulAria } from "./ast.ts";

export const BATAS = {
  /** Panjang teks snapshot maksimum dalam karakter. */
  karakter: 2_000_000,
  /** Jumlah simpul maksimum. */
  simpul: 50_000,
  /** Kedalaman pohon maksimum. */
  kedalaman: 200,
} as const;

export class GalatUrai extends Error {
  readonly baris: number;

  constructor(pesan: string, baris: number) {
    super(baris > 0 ? `Baris ${baris}: ${pesan}` : pesan);
    this.name = "GalatUrai";
    this.baris = baris;
  }
}

interface SimpulBangun {
  peran: string;
  nama: string | null;
  atribut: Record<string, NilaiAtribut>;
  teks: string | null;
  properti: Record<string, string>;
  anak: SimpulBangun[];
  baris: number;
  bolehAnak: boolean;
}

interface Butir {
  kunci: string;
  nilai: string | null;
  bolehAnak: boolean;
}

const POLA_PERAN = /^[A-Za-z][A-Za-z0-9_-]*/;
const POLA_META = /^#\s*(sumber|bahasa|judul|direkam)\s*:\s*(.*)$/;

/** Membaca string YAML berkutip tunggal mulai indeks 0; `''` berarti satu kutip. */
function bacaKutipTunggal(teks: string, baris: number): { nilai: string; sisa: string } {
  let hasil = "";
  let i = 1;
  while (i < teks.length) {
    const c = teks[i];
    if (c === "'") {
      if (teks[i + 1] === "'") {
        hasil += "'";
        i += 2;
        continue;
      }
      return { nilai: hasil, sisa: teks.slice(i + 1) };
    }
    hasil += c;
    i += 1;
  }
  throw new GalatUrai("kutip tunggal tidak ditutup", baris);
}

const LOLOS_GANDA: Readonly<Record<string, string>> = {
  '"': '"',
  "\\": "\\",
  "/": "/",
  n: "\n",
  r: "\r",
  t: "\t",
  b: "\b",
  f: "\f",
  "0": "\0",
  " ": " ",
};

function bacaHeksa(teks: string, mulai: number, panjang: number, baris: number): number {
  const potong = teks.slice(mulai, mulai + panjang);
  if (potong.length !== panjang || !/^[0-9a-fA-F]+$/.test(potong)) {
    throw new GalatUrai("urutan lolos heksadesimal tidak sah", baris);
  }
  return Number.parseInt(potong, 16);
}

/** Menerjemahkan satu urutan lolos yang diawali garis miring terbalik di indeks `i`. */
function bacaLolos(teks: string, i: number, baris: number): { isi: string; langkah: number } {
  const k = teks[i + 1];
  if (k === undefined) {
    throw new GalatUrai("kutip ganda tidak ditutup", baris);
  }
  const lolos = LOLOS_GANDA[k];
  if (lolos !== undefined) {
    return { isi: lolos, langkah: 2 };
  }
  const panjang = k === "x" ? 2 : k === "u" ? 4 : k === "U" ? 8 : 0;
  if (panjang === 0) {
    throw new GalatUrai(`urutan lolos \\${k} tidak dikenal`, baris);
  }
  return {
    isi: String.fromCodePoint(bacaHeksa(teks, i + 2, panjang, baris)),
    langkah: 2 + panjang,
  };
}

/** Membaca string berkutip ganda (YAML/JSON) mulai indeks 0. */
function bacaKutipGanda(teks: string, baris: number): { nilai: string; sisa: string } {
  let hasil = "";
  let i = 1;
  while (i < teks.length) {
    const c = teks[i];
    if (c === '"') {
      return { nilai: hasil, sisa: teks.slice(i + 1) };
    }
    if (c === "\\") {
      const { isi, langkah } = bacaLolos(teks, i, baris);
      hasil += isi;
      i += langkah;
    } else {
      hasil += c;
      i += 1;
    }
  }
  throw new GalatUrai("kutip ganda tidak ditutup", baris);
}

/** Mengurai skalar nilai setelah `: `. */
function uraiSkalar(teks: string, baris: number): string {
  const t = teks.trim();
  if (t.startsWith('"') || t.startsWith("'")) {
    const { nilai, sisa } = t.startsWith('"')
      ? bacaKutipGanda(t, baris)
      : bacaKutipTunggal(t, baris);
    if (sisa.trim() !== "") {
      throw new GalatUrai("ada teks setelah kutip penutup", baris);
    }
    return nilai;
  }
  return t;
}

/** Indeks kutip ganda penutup untuk kutip pembuka di indeks `i`. */
function lewatiKutip(isi: string, i: number): number {
  let j = i + 1;
  while (j < isi.length && isi[j] !== '"') {
    j += isi[j] === "\\" ? 2 : 1;
  }
  return j;
}

/** Menemukan akhir kunci polos: titik dua di luar kutip ganda dan kurung siku. */
function akhirKunciPolos(isi: string): number {
  let dalamKurung = false;
  for (let i = 0; i < isi.length; i += 1) {
    const c = isi[i];
    if (c === '"') {
      i = lewatiKutip(isi, i);
    } else if (c === "[" || c === "]") {
      dalamKurung = c === "[";
    } else if (c === ":" && !dalamKurung && (isi[i + 1] ?? " ") === " ") {
      return i;
    }
  }
  return isi.length;
}

function uraiButir(isi: string, baris: number): Butir {
  let kunci: string;
  let sisa: string;
  if (isi.startsWith("'")) {
    ({ nilai: kunci, sisa } = bacaKutipTunggal(isi, baris));
  } else if (isi.startsWith('"')) {
    ({ nilai: kunci, sisa } = bacaKutipGanda(isi, baris));
  } else {
    const akhir = akhirKunciPolos(isi);
    kunci = isi.slice(0, akhir).trimEnd();
    sisa = isi.slice(akhir);
  }
  if (sisa === "") {
    return { kunci, nilai: null, bolehAnak: false };
  }
  if (sisa === ":") {
    return { kunci, nilai: null, bolehAnak: true };
  }
  if (sisa.startsWith(": ")) {
    return { kunci, nilai: uraiSkalar(sisa.slice(2), baris), bolehAnak: false };
  }
  throw new GalatUrai(`teks tak terduga setelah kunci: ${JSON.stringify(sisa)}`, baris);
}

/** Mengurai `peran "nama" [atribut] [atribut=nilai]`. */
export function uraiKunci(
  kunci: string,
  baris: number,
): { peran: string; nama: string | null; atribut: Record<string, NilaiAtribut> } {
  const cocok = POLA_PERAN.exec(kunci);
  if (!cocok) {
    throw new GalatUrai(`peran tidak sah: ${JSON.stringify(kunci)}`, baris);
  }
  const peran = cocok[0];
  let sisa = kunci.slice(peran.length).trimStart();
  let nama: string | null = null;
  if (sisa.startsWith('"')) {
    const hasil = bacaKutipGanda(sisa, baris);
    nama = hasil.nilai;
    sisa = hasil.sisa.trimStart();
  }
  const atribut: Record<string, NilaiAtribut> = {};
  while (sisa !== "") {
    const atr = /^\[([A-Za-z][A-Za-z0-9_-]*)(?:=([^\]]*))?\]\s*/.exec(sisa);
    if (!atr) {
      throw new GalatUrai(`atribut tidak sah: ${JSON.stringify(sisa)}`, baris);
    }
    const [utuh, namaAtr, nilaiAtr] = atr as unknown as [string, string, string | undefined];
    atribut[namaAtr] = nilaiAtr ?? true;
    sisa = sisa.slice(utuh.length);
  }
  return { peran, nama, atribut };
}

function bekukan(s: SimpulBangun): SimpulAria {
  return {
    peran: s.peran,
    nama: s.nama,
    atribut: s.atribut,
    teks: s.teks,
    properti: s.properti,
    anak: s.anak.map(bekukan),
    baris: s.baris,
  };
}

function uraiMeta(baris: readonly string[]): MetaHalaman {
  const kumpul: Record<string, string | null> = {};
  for (const b of baris) {
    const t = b.trim();
    if (t === "") {
      continue;
    }
    if (!t.startsWith("#")) {
      break;
    }
    const cocok = POLA_META.exec(t);
    if (cocok) {
      const [, kunci, mentah] = cocok as unknown as [string, string, string];
      const nilai = mentah.trim();
      kumpul[kunci] = nilai === "null" ? null : uraiSkalar(nilai, 0);
    }
  }
  return {
    sumber: kumpul["sumber"] ?? null,
    bahasa: kumpul["bahasa"] ?? null,
    judul: kumpul["judul"] ?? null,
    direkam: kumpul["direkam"] ?? null,
    lengkap: "bahasa" in kumpul && "judul" in kumpul,
  };
}

interface Bingkai {
  indent: number;
  simpul: SimpulBangun;
}

function ukurIndent(mentah: string, nomor: number): { indent: number; isi: string } {
  const indent = mentah.length - mentah.trimStart().length;
  if (mentah.slice(0, indent).includes("\t") || indent % 2 !== 0) {
    throw new GalatUrai("indentasi harus kelipatan dua spasi", nomor);
  }
  const isi = mentah.slice(indent);
  if (!isi.startsWith("- ")) {
    throw new GalatUrai('setiap butir harus diawali "- "', nomor);
  }
  return { indent, isi: isi.slice(2).trimEnd() };
}

/** Mengosongkan tumpukan sampai induk yang sah untuk indentasi ini. */
function cariInduk(tumpukan: Bingkai[], indent: number, nomor: number): Bingkai | undefined {
  while (tumpukan.length > 0 && (tumpukan.at(-1)?.indent ?? -1) >= indent) {
    tumpukan.pop();
  }
  const induk = tumpukan.at(-1);
  const harapan = induk ? induk.indent + 2 : 0;
  if (indent !== harapan) {
    throw new GalatUrai(`indentasi ${indent} tidak sesuai; diharapkan ${harapan}`, nomor);
  }
  if (induk && !induk.simpul.bolehAnak) {
    throw new GalatUrai("butir ini tidak boleh punya anak", nomor);
  }
  return induk;
}

function pasangProperti(induk: Bingkai | undefined, butir: Butir, nomor: number): void {
  if (!induk) {
    throw new GalatUrai("properti harus berada di bawah simpul", nomor);
  }
  const namaProp = butir.kunci.slice(1);
  if (!POLA_PERAN.test(namaProp) || butir.bolehAnak) {
    throw new GalatUrai(`properti tidak sah: ${JSON.stringify(butir.kunci)}`, nomor);
  }
  induk.simpul.properti[namaProp] = butir.nilai ?? "";
}

function buatSimpul(butir: Butir, nomor: number): SimpulBangun {
  const { peran, nama, atribut } = uraiKunci(butir.kunci, nomor);
  return {
    peran,
    nama,
    atribut,
    teks: butir.nilai,
    properti: {},
    anak: [],
    baris: nomor,
    bolehAnak: butir.bolehAnak,
  };
}

/**
 * Mengurai teks snapshot ARIA menjadi dokumen. Komentar `# kunci: nilai`
 * di awal berkas dibaca sebagai metadata halaman.
 */
export function uraiSnapshot(teks: string, metaLuar?: Partial<MetaHalaman>): DokumenAria {
  if (teks.length > BATAS.karakter) {
    throw new GalatUrai(`snapshot melebihi ${BATAS.karakter} karakter`, 0);
  }
  const daftarBaris = teks.replace(/\r\n?/g, "\n").split("\n");
  const akar: SimpulBangun[] = [];
  const tumpukan: Bingkai[] = [];
  let jumlah = 0;

  daftarBaris.forEach((mentah, indeks) => {
    const nomor = indeks + 1;
    if (mentah.trim() === "" || mentah.trimStart().startsWith("#")) {
      return;
    }
    const { indent, isi } = ukurIndent(mentah, nomor);
    const induk = cariInduk(tumpukan, indent, nomor);
    const butir = uraiButir(isi, nomor);
    if (butir.kunci.startsWith("/")) {
      pasangProperti(induk, butir, nomor);
      return;
    }
    jumlah += 1;
    if (jumlah > BATAS.simpul) {
      throw new GalatUrai(`snapshot melebihi ${BATAS.simpul} simpul`, nomor);
    }
    if (tumpukan.length >= BATAS.kedalaman) {
      throw new GalatUrai(`kedalaman melebihi ${BATAS.kedalaman} tingkat`, nomor);
    }
    const simpul = buatSimpul(butir, nomor);
    (induk ? induk.simpul.anak : akar).push(simpul);
    tumpukan.push({ indent, simpul });
  });

  const meta = { ...uraiMeta(daftarBaris), ...metaLuar };
  return { meta, akar: akar.map(bekukan) };
}
