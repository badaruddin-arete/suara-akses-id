/**
 * Narasi pembaca layar berbahasa Indonesia.
 *
 * Narasi meniru urutan baca mode jelajah pembaca layar: setiap simpul yang
 * bermakna diumumkan dengan peran, nama, dan statusnya. Hasilnya bukan
 * rekaman NVDA, JAWS, atau TalkBack, melainkan pendekatan yang konsisten
 * agar pengembang dapat "mendengar" halaman dari pohon aksesibilitasnya,
 * termasuk bagian yang diumumkan tanpa nama.
 */

import type { DokumenAria, SimpulAria } from "./ast.ts";
import type { Temuan, TingkatTemuan } from "./aturan.ts";
import { URUTAN_TINGKAT } from "./aturan.ts";

export interface BarisNarasi {
  readonly teks: string;
  /** Baris pada snapshot sumber. */
  readonly baris: number;
  readonly kedalaman: number;
  /** Tingkat temuan terberat pada simpul ini; `null` bila tidak ada. */
  readonly masalah: TingkatTemuan | null;
}

const PENANDA: Readonly<Record<string, string>> = {
  banner: "Kepala halaman",
  navigation: "Navigasi",
  main: "Konten utama",
  contentinfo: "Kaki halaman",
  complementary: "Konten pelengkap",
  region: "Wilayah",
  search: "Pencarian",
  form: "Formulir",
  dialog: "Dialog",
  alertdialog: "Dialog peringatan",
};

const PERAN_LAIN: Readonly<Record<string, string>> = {
  textbox: "Kolom isian",
  searchbox: "Kolom pencarian",
  combobox: "Kotak pilihan",
  listbox: "Daftar pilihan",
  spinbutton: "Kolom angka",
  slider: "Penggeser",
  switch: "Sakelar",
  checkbox: "Kotak centang",
  radio: "Tombol radio",
  tab: "Tab",
  tablist: "Daftar tab",
  tabpanel: "Panel tab",
  menu: "Menu",
  menubar: "Bilah menu",
  menuitem: "Butir menu",
  option: "Pilihan",
  progressbar: "Bilah kemajuan",
  alert: "Peringatan",
  status: "Status",
  separator: "Pemisah",
  figure: "Gambar berketerangan",
  article: "Artikel",
  blockquote: "Kutipan",
  iframe: "Bingkai",
  tree: "Pohon",
  treeitem: "Butir pohon",
  grid: "Kisi",
  gridcell: "Sel kisi",
};

/** Peran yang tidak diumumkan sendiri; teks atau anaknya dibacakan langsung. */
const TRANSPARAN = new Set([
  "generic",
  "none",
  "presentation",
  "rowgroup",
  "row",
  "document",
  "group",
  "listitem",
  "paragraph",
  "strong",
  "emphasis",
  "code",
  "mark",
  "time",
  "subscript",
  "superscript",
  "insertion",
  "deletion",
  "term",
  "definition",
  "caption",
  "label",
  "legend",
]);

type AturanStatus = (nilai: string | true) => string | null;

const STATUS: readonly [string, AturanStatus][] = [
  ["expanded", (v) => (v === "false" ? "diciutkan" : "diperluas")],
  [
    "pressed",
    (v) => (v === "mixed" ? "sebagian ditekan" : v === "false" ? "tidak ditekan" : "ditekan"),
  ],
  ["selected", (v) => (v === "false" ? null : "terpilih")],
  ["disabled", (v) => (v === "false" ? null : "tidak tersedia")],
  ["required", (v) => (v === "false" ? null : "wajib diisi")],
];

const PERAN_CENTANG = new Set(["checkbox", "radio", "switch"]);

function status(s: SimpulAria): string[] {
  const hasil: string[] = [];
  if (PERAN_CENTANG.has(s.peran)) {
    const nilai = s.atribut["checked"];
    hasil.push(
      nilai === "mixed" ? "sebagian tercentang" : nilai ? "tercentang" : "tidak tercentang",
    );
  }
  for (const [kunci, ubah] of STATUS) {
    const nilai = s.atribut[kunci];
    const kata = nilai === undefined ? null : ubah(nilai);
    if (kata !== null) {
      hasil.push(kata);
    }
  }
  return hasil;
}

function gabung(...bagian: (string | null | undefined)[]): string {
  return bagian.filter((b): b is string => b !== null && b !== undefined && b !== "").join(", ");
}

function barisTabel(s: SimpulAria): SimpulAria[] {
  const hasil: SimpulAria[] = [];
  const kunjungi = (daftar: readonly SimpulAria[]): void => {
    for (const d of daftar) {
      if (d.peran === "row") {
        hasil.push(d);
      } else if (d.peran !== "table") {
        kunjungi(d.anak);
      }
    }
  };
  kunjungi(s.anak);
  return hasil;
}

interface Bagian {
  readonly simpul: SimpulAria;
  readonly nama: string | null;
  readonly teks: string | null;
  readonly keadaan: readonly string[];
}

type Pengumum = (b: Bagian) => string | null;

const PENGUMUM: Readonly<Record<string, Pengumum>> = {
  text: (b) => b.teks,
  listitem: (b) => b.teks,
  paragraph: (b) => b.teks,
  group: (b) => b.teks,
  heading: (b) => {
    const level = b.simpul.atribut["level"];
    return gabung(`Judul tingkat ${typeof level === "string" ? level : "?"}`, b.nama ?? "kosong");
  },
  link: (b) => {
    if (b.nama) {
      return gabung("Tautan", b.nama, ...b.keadaan);
    }
    const url = b.simpul.properti["url"];
    return url ? `Tautan tanpa nama, menuju ${url}` : "Tautan tanpa nama";
  },
  button: (b) =>
    b.nama ? gabung("Tombol", b.nama, ...b.keadaan) : gabung("Tombol tanpa nama", ...b.keadaan),
  img: (b) => (b.nama ? gabung("Gambar", b.nama) : "Gambar tanpa keterangan"),
  list: (b) => `Daftar, ${b.simpul.anak.filter((a) => a.peran === "listitem").length} butir`,
  table: (b) => {
    const baris = barisTabel(b.simpul);
    const kolom = Math.max(0, ...baris.map((r) => r.anak.length));
    return gabung("Tabel", b.nama, `${baris.length} baris`, `${kolom} kolom`);
  },
  columnheader: (b) => gabung("Judul kolom", b.nama ?? b.teks),
  rowheader: (b) => gabung("Judul baris", b.nama ?? b.teks),
  cell: (b) => b.nama ?? b.teks ?? "Sel kosong",
};

const PERAN_BERISI = new Set(["textbox", "searchbox", "combobox"]);

function umumkanUmum(b: Bagian): string | null {
  if (TRANSPARAN.has(b.simpul.peran)) {
    return b.teks;
  }
  const label = PERAN_LAIN[b.simpul.peran] ?? b.simpul.peran;
  const isi = b.teks && PERAN_BERISI.has(b.simpul.peran) ? `berisi “${b.teks}”` : b.teks;
  return b.nama
    ? gabung(label, b.nama, ...b.keadaan, isi)
    : gabung(`${label} tanpa label`, ...b.keadaan, isi);
}

function bersih(teks: string | null): string | null {
  const t = teks?.trim();
  return t ? t : null;
}

/** Kalimat pengumuman untuk satu simpul; `null` bila simpul tidak diumumkan. */
export function umumkan(s: SimpulAria): string | null {
  const bagian: Bagian = {
    simpul: s,
    nama: bersih(s.nama),
    teks: bersih(s.teks),
    keadaan: status(s),
  };
  const penanda = PENANDA[s.peran];
  if (penanda !== undefined) {
    return gabung(penanda, bagian.nama, bagian.teks);
  }
  return (PENGUMUM[s.peran] ?? umumkanUmum)(bagian);
}

/** Teks lepas yang sama dengan nama induknya sudah dibacakan bersama induk. */
function ulangNamaInduk(s: SimpulAria, namaInduk: string | null): boolean {
  if (namaInduk === null) {
    return false;
  }
  const isi = s.peran === "caption" ? (s.nama ?? s.teks) : s.peran === "text" ? s.teks : null;
  return isi?.trim() === namaInduk;
}

/** Menyusun narasi seluruh dokumen dan menandai baris yang bermasalah. */
export function narasikan(dok: DokumenAria, temuan: readonly Temuan[] = []): BarisNarasi[] {
  const terberat = new Map<number, TingkatTemuan>();
  for (const t of temuan) {
    if (t.baris === null) {
      continue;
    }
    const ada = terberat.get(t.baris);
    if (ada === undefined || URUTAN_TINGKAT.indexOf(t.tingkat) < URUTAN_TINGKAT.indexOf(ada)) {
      terberat.set(t.baris, t.tingkat);
    }
  }
  const hasil: BarisNarasi[] = [];
  const kunjungi = (
    daftar: readonly SimpulAria[],
    kedalaman: number,
    namaInduk: string | null,
  ): void => {
    for (const s of daftar.filter((d) => !ulangNamaInduk(d, namaInduk))) {
      const kalimat = umumkan(s);
      if (kalimat !== null) {
        hasil.push({
          teks: kalimat,
          baris: s.baris,
          kedalaman,
          masalah: terberat.get(s.baris) ?? null,
        });
      }
      kunjungi(s.anak, kalimat === null ? kedalaman : kedalaman + 1, bersih(s.nama));
    }
  };
  kunjungi(dok.akar, 0, null);
  return hasil;
}
