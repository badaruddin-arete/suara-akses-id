/**
 * Aturan pemeriksaan atas AST ARIA.
 *
 * Setiap aturan hanya memeriksa hal yang dapat diputuskan dari pohon
 * aksesibilitas dan metadata halaman. Aturan berjenis `gagal` menandai
 * kegagalan kriteria WCAG yang dapat dipastikan secara otomatis. Aturan
 * berjenis `tinjau` menandai pola yang sering bermasalah tetapi tetap perlu
 * dinilai manusia, misalnya teks tautan yang mungkin jelas dari konteksnya.
 */

import type { DokumenAria, SimpulAria } from "./ast.ts";
import { jalurLogis, telusuri } from "./ast.ts";
import type { IdKriteria } from "./wcag.ts";

export type TingkatTemuan = "kritis" | "serius" | "saran";
export type JenisTemuan = "gagal" | "tinjau";

export interface Temuan {
  readonly aturan: string;
  readonly kode: string;
  readonly judul: string;
  readonly tingkat: TingkatTemuan;
  readonly jenis: JenisTemuan;
  readonly kriteria: readonly IdKriteria[];
  readonly pesan: string;
  readonly saran: string;
  /** Baris pada snapshot; `null` untuk temuan tingkat halaman. */
  readonly baris: number | null;
  readonly jalur: string | null;
}

export interface Aturan {
  readonly id: string;
  readonly kode: string;
  readonly judul: string;
  readonly tingkat: TingkatTemuan;
  readonly jenis: JenisTemuan;
  readonly kriteria: readonly IdKriteria[];
  readonly saran: string;
  /** `true` bila aturan butuh bahasa dan judul halaman dari peramban. */
  readonly butuhMeta: boolean;
  readonly periksa: (dok: DokumenAria) => readonly Pelanggaran[];
}

/** Hasil mentah satu aturan sebelum dilengkapi keterangan aturannya. */
export interface Pelanggaran {
  readonly pesan: string;
  readonly baris: number | null;
  readonly jalur: string | null;
}

export const URUTAN_TINGKAT: readonly TingkatTemuan[] = ["kritis", "serius", "saran"];

const PERAN_ISIAN = new Set([
  "textbox",
  "searchbox",
  "combobox",
  "listbox",
  "checkbox",
  "radio",
  "spinbutton",
  "slider",
  "switch",
]);

const PERAN_PENANDA = new Set(["navigation", "region", "complementary", "form", "search"]);

/** Teks tautan yang tujuannya tidak jelas bila dibaca lepas dari konteks. */
export const TAUTAN_AMBIGU: ReadonlySet<string> = new Set([
  "klik",
  "klik di sini",
  "klik disini",
  "di sini",
  "disini",
  "sini",
  "selengkapnya",
  "baca selengkapnya",
  "lihat",
  "lihat selengkapnya",
  "lihat detail",
  "detail",
  "info",
  "informasi",
  "lanjut",
  "lanjutkan",
  "unduh",
  "download",
  "tautan",
  "link",
  "more",
  "read more",
  "click here",
  "here",
]);

const NAMA_GAMBAR_UMUM = new Set([
  "gambar",
  "image",
  "foto",
  "photo",
  "picture",
  "img",
  "logo",
  "ikon",
  "icon",
  "banner",
]);

export function normalkanTeks(teks: string): string {
  return teks
    .toLocaleLowerCase("id")
    .replace(/\s+/g, " ")
    .replace(/^[\s.,:;!?»›→>«‹←<()[\]"'-]+|[\s.,:;!?»›→>«‹←<()[\]"'-]+$/g, "");
}

function namaKosong(s: SimpulAria): boolean {
  return s.nama === null || s.nama.trim() === "";
}

function semua(dok: DokumenAria, saring: (s: SimpulAria) => boolean): Pelanggaran[] {
  const hasil: Pelanggaran[] = [];
  for (const { simpul, leluhur } of telusuri(dok.akar)) {
    if (saring(simpul)) {
      hasil.push({ pesan: "", baris: simpul.baris, jalur: jalurLogis(simpul, leluhur) });
    }
  }
  return hasil;
}

function denganPesan(daftar: Pelanggaran[], pesan: (p: Pelanggaran) => string): Pelanggaran[] {
  return daftar.map((p) => ({ ...p, pesan: pesan(p) }));
}

function tingkatJudul(s: SimpulAria): number | null {
  const level = s.atribut["level"];
  if (typeof level !== "string" || !/^[1-6]$/.test(level)) {
    return null;
  }
  return Number(level);
}

export function tampakSepertiBerkas(nama: string): boolean {
  const t = nama.trim();
  return (
    /\.(png|jpe?g|gif|svg|webp|bmp|avif|tiff?)$/i.test(t) ||
    /^(img|dsc|dscn|image|foto|gambar|pic|screenshot|whatsapp image)[\s_-]?[\d_-]*$/i.test(t) ||
    NAMA_GAMBAR_UMUM.has(normalkanTeks(t))
  );
}

function periksaLompatanJudul(dok: DokumenAria): Pelanggaran[] {
  const hasil: Pelanggaran[] = [];
  let sebelum: number | null = null;
  for (const { simpul, leluhur } of telusuri(dok.akar)) {
    if (simpul.peran !== "heading") {
      continue;
    }
    const level = tingkatJudul(simpul);
    if (level === null) {
      continue;
    }
    if (sebelum !== null && level > sebelum + 1) {
      hasil.push({
        pesan: `Judul tingkat ${level} langsung menyusul judul tingkat ${sebelum}; tingkat ${sebelum + 1} terlewati.`,
        baris: simpul.baris,
        jalur: jalurLogis(simpul, leluhur),
      });
    }
    sebelum = level;
  }
  return hasil;
}

function periksaTabel(dok: DokumenAria): Pelanggaran[] {
  const hasil: Pelanggaran[] = [];
  for (const { simpul, leluhur } of telusuri(dok.akar)) {
    if (simpul.peran !== "table") {
      continue;
    }
    let baris = 0;
    let judul = 0;
    for (const { simpul: d } of telusuri(simpul.anak)) {
      if (d.peran === "row") {
        baris += 1;
      } else if (d.peran === "columnheader" || d.peran === "rowheader") {
        judul += 1;
      }
    }
    if (baris >= 2 && judul === 0) {
      hasil.push({
        pesan: `Tabel ${baris} baris tidak punya sel judul kolom atau judul baris.`,
        baris: simpul.baris,
        jalur: jalurLogis(simpul, leluhur),
      });
    }
  }
  return hasil;
}

function periksaTautanBedaTujuan(dok: DokumenAria): Pelanggaran[] {
  const kelompok = new Map<string, { pertama: Pelanggaran; tujuan: Set<string> }>();
  for (const { simpul, leluhur } of telusuri(dok.akar)) {
    const url = simpul.properti["url"];
    if (simpul.peran !== "link" || namaKosong(simpul) || url === undefined) {
      continue;
    }
    const kunci = normalkanTeks(simpul.nama ?? "");
    if (kunci === "" || TAUTAN_AMBIGU.has(kunci)) {
      continue;
    }
    const ada = kelompok.get(kunci);
    if (ada) {
      ada.tujuan.add(url);
    } else {
      kelompok.set(kunci, {
        pertama: { pesan: "", baris: simpul.baris, jalur: jalurLogis(simpul, leluhur) },
        tujuan: new Set([url]),
      });
    }
  }
  const hasil: Pelanggaran[] = [];
  for (const [kunci, { pertama, tujuan }] of kelompok) {
    if (tujuan.size > 1) {
      hasil.push({
        ...pertama,
        pesan: `Teks tautan "${kunci}" mengarah ke ${tujuan.size} tujuan berbeda.`,
      });
    }
  }
  return hasil;
}

function periksaPenandaGanda(dok: DokumenAria): Pelanggaran[] {
  const kelompok = new Map<string, { simpul: SimpulAria; jalur: string }[]>();
  for (const { simpul, leluhur } of telusuri(dok.akar)) {
    if (PERAN_PENANDA.has(simpul.peran)) {
      const daftar = kelompok.get(simpul.peran) ?? [];
      daftar.push({ simpul, jalur: jalurLogis(simpul, leluhur) });
      kelompok.set(simpul.peran, daftar);
    }
  }
  const hasil: Pelanggaran[] = [];
  for (const [peran, daftar] of kelompok) {
    if (daftar.length < 2) {
      continue;
    }
    const nama = daftar.map((d) =>
      namaKosong(d.simpul) ? "" : normalkanTeks(d.simpul.nama ?? ""),
    );
    const bermasalah = daftar.filter((_, i) => {
      const n = nama[i];
      return n === "" || nama.indexOf(n ?? "") !== i;
    });
    const contoh = bermasalah[0];
    if (contoh) {
      hasil.push({
        pesan: `Ada ${daftar.length} penanda ${peran}; ${bermasalah.length} di antaranya tanpa label unik.`,
        baris: contoh.simpul.baris,
        jalur: contoh.jalur,
      });
    }
  }
  return hasil;
}

function adaSimpul(dok: DokumenAria, saring: (s: SimpulAria) => boolean): boolean {
  for (const { simpul } of telusuri(dok.akar)) {
    if (saring(simpul)) {
      return true;
    }
  }
  return false;
}

export const ATURAN: readonly Aturan[] = [
  {
    id: "SA101",
    kode: "gambar-tanpa-nama",
    judul: "Gambar tanpa teks alternatif",
    tingkat: "kritis",
    jenis: "gagal",
    kriteria: ["1.1.1"],
    saran:
      'Isi atribut alt dengan fungsi gambar, misalnya alt="Bagan alur pengajuan akta". Gambar hiasan diberi alt="".',
    butuhMeta: false,
    periksa: (dok) =>
      denganPesan(
        semua(dok, (s) => s.peran === "img" && namaKosong(s)),
        () => "Pembaca layar hanya mengumumkan “gambar” tanpa keterangan apa pun.",
      ),
  },
  {
    id: "SA102",
    kode: "tombol-tanpa-nama",
    judul: "Tombol tanpa nama",
    tingkat: "kritis",
    jenis: "gagal",
    kriteria: ["4.1.2"],
    saran:
      'Beri teks pada tombol, atau aria-label bila tombol hanya berisi ikon, misalnya aria-label="Cari".',
    butuhMeta: false,
    periksa: (dok) =>
      denganPesan(
        semua(dok, (s) => s.peran === "button" && namaKosong(s)),
        () => "Tombol diumumkan tanpa nama, sehingga fungsinya tidak diketahui.",
      ),
  },
  {
    id: "SA103",
    kode: "tautan-tanpa-nama",
    judul: "Tautan tanpa nama",
    tingkat: "kritis",
    jenis: "gagal",
    kriteria: ["2.4.4", "4.1.2"],
    saran:
      "Beri teks tautan yang menyebut tujuannya. Tautan berupa gambar memerlukan alt pada gambarnya.",
    butuhMeta: false,
    periksa: (dok) =>
      denganPesan(
        semua(dok, (s) => s.peran === "link" && namaKosong(s)),
        (p) => `Tautan tanpa nama di ${p.jalur ?? "halaman"}.`,
      ),
  },
  {
    id: "SA104",
    kode: "isian-tanpa-label",
    judul: "Kolom isian tanpa label",
    tingkat: "kritis",
    jenis: "gagal",
    kriteria: ["1.3.1", "3.3.2", "4.1.2"],
    saran:
      'Hubungkan label dengan kolomnya: <label for="nik">NIK</label> <input id="nik">. Placeholder bukan pengganti label.',
    butuhMeta: false,
    periksa: (dok) =>
      denganPesan(
        semua(dok, (s) => PERAN_ISIAN.has(s.peran) && namaKosong(s)),
        () => "Kolom isian diumumkan tanpa label, sehingga pengisi tidak tahu data yang diminta.",
      ),
  },
  {
    id: "SA105",
    kode: "bahasa-halaman",
    judul: "Bahasa halaman tidak dinyatakan",
    tingkat: "serius",
    jenis: "gagal",
    kriteria: ["3.1.1"],
    saran: 'Tambahkan <html lang="id"> agar pembaca layar memakai lafal bahasa Indonesia.',
    butuhMeta: true,
    periksa: (dok) => {
      const bahasa = dok.meta.bahasa?.trim() ?? "";
      if (bahasa === "") {
        return [{ pesan: "Elemen <html> tidak punya atribut lang.", baris: null, jalur: null }];
      }
      if (!/^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*$/.test(bahasa)) {
        return [
          { pesan: `Nilai lang "${bahasa}" bukan kode bahasa yang sah.`, baris: null, jalur: null },
        ];
      }
      return [];
    },
  },
  {
    id: "SA106",
    kode: "judul-halaman",
    judul: "Judul halaman kosong",
    tingkat: "serius",
    jenis: "gagal",
    kriteria: ["2.4.2"],
    saran:
      "Isi <title> dengan nama layanan dan instansi, misalnya “Pengajuan Akta Kelahiran · Disdukcapil”.",
    butuhMeta: true,
    periksa: (dok) =>
      (dok.meta.judul?.trim() ?? "") === ""
        ? [{ pesan: "Halaman tidak punya judul (<title>).", baris: null, jalur: null }]
        : [],
  },
  {
    id: "SA107",
    kode: "tabel-tanpa-judul",
    judul: "Tabel data tanpa judul kolom",
    tingkat: "serius",
    jenis: "tinjau",
    kriteria: ["1.3.1"],
    saran:
      'Pakai <th> untuk judul kolom atau baris. Tabel yang hanya untuk tata letak diberi role="presentation".',
    butuhMeta: false,
    periksa: periksaTabel,
  },
  {
    id: "SA108",
    kode: "lompatan-judul",
    judul: "Tingkat judul melompat",
    tingkat: "saran",
    jenis: "tinjau",
    kriteria: ["1.3.1"],
    saran: "Susun judul berurutan (h1, h2, h3) agar kerangka halaman dapat ditelusuri.",
    butuhMeta: false,
    periksa: periksaLompatanJudul,
  },
  {
    id: "SA109",
    kode: "tanpa-judul-utama",
    judul: "Tidak ada judul tingkat 1",
    tingkat: "saran",
    jenis: "tinjau",
    kriteria: ["2.4.6"],
    saran: "Beri satu <h1> yang menyebut isi utama halaman, misalnya nama layanan.",
    butuhMeta: false,
    periksa: (dok) =>
      adaSimpul(dok, (s) => s.peran === "heading" && tingkatJudul(s) === 1)
        ? []
        : [
            {
              pesan: "Pengguna pembaca layar tidak menemukan judul utama halaman.",
              baris: null,
              jalur: null,
            },
          ],
  },
  {
    id: "SA110",
    kode: "tanpa-konten-utama",
    judul: "Tidak ada penanda konten utama",
    tingkat: "saran",
    jenis: "tinjau",
    kriteria: ["2.4.1"],
    saran:
      "Bungkus isi utama dengan <main> agar pengguna dapat melompati menu dan langsung ke isi.",
    butuhMeta: false,
    periksa: (dok) =>
      adaSimpul(dok, (s) => s.peran === "main")
        ? []
        : [{ pesan: "Halaman tidak punya penanda main.", baris: null, jalur: null }],
  },
  {
    id: "SA111",
    kode: "tautan-ambigu",
    judul: "Teks tautan tidak menjelaskan tujuan",
    tingkat: "saran",
    jenis: "tinjau",
    kriteria: ["2.4.4"],
    saran:
      "Ganti teks seperti “klik di sini” dengan tujuan tautan, misalnya “Unduh formulir F-2.01 (PDF)”.",
    butuhMeta: false,
    periksa: (dok) => {
      const hasil: Pelanggaran[] = [];
      for (const { simpul, leluhur } of telusuri(dok.akar)) {
        if (simpul.peran === "link" && !namaKosong(simpul)) {
          const teks = normalkanTeks(simpul.nama ?? "");
          if (TAUTAN_AMBIGU.has(teks)) {
            hasil.push({
              pesan: `Tautan "${simpul.nama}" tidak menyebut tujuannya bila dibaca dari daftar tautan.`,
              baris: simpul.baris,
              jalur: jalurLogis(simpul, leluhur),
            });
          }
        }
      }
      return hasil;
    },
  },
  {
    id: "SA112",
    kode: "tautan-sama-tujuan-beda",
    judul: "Teks tautan sama untuk tujuan berbeda",
    tingkat: "saran",
    jenis: "tinjau",
    kriteria: ["2.4.4"],
    saran:
      "Bedakan teks tautan sesuai tujuannya, atau tambahkan keterangan dengan aria-describedby.",
    butuhMeta: false,
    periksa: periksaTautanBedaTujuan,
  },
  {
    id: "SA113",
    kode: "penanda-tanpa-label",
    judul: "Penanda wilayah ganda tanpa label",
    tingkat: "saran",
    jenis: "tinjau",
    kriteria: ["1.3.1"],
    saran: 'Beri label unik pada setiap penanda sejenis, misalnya <nav aria-label="Menu utama">.',
    butuhMeta: false,
    periksa: periksaPenandaGanda,
  },
  {
    id: "SA114",
    kode: "alt-nama-berkas",
    judul: "Teks alternatif berupa nama berkas",
    tingkat: "serius",
    jenis: "tinjau",
    kriteria: ["1.1.1"],
    saran: "Ganti nama berkas atau kata umum seperti “gambar” dengan isi atau fungsi gambar.",
    butuhMeta: false,
    periksa: (dok) => {
      const hasil: Pelanggaran[] = [];
      for (const { simpul, leluhur } of telusuri(dok.akar)) {
        if (
          simpul.peran === "img" &&
          !namaKosong(simpul) &&
          tampakSepertiBerkas(simpul.nama ?? "")
        ) {
          hasil.push({
            pesan: `Gambar dibacakan sebagai "${simpul.nama}".`,
            baris: simpul.baris,
            jalur: jalurLogis(simpul, leluhur),
          });
        }
      }
      return hasil;
    },
  },
  {
    id: "SA115",
    kode: "judul-kosong",
    judul: "Elemen judul kosong",
    tingkat: "serius",
    jenis: "tinjau",
    kriteria: ["1.3.1", "2.4.6"],
    saran: "Hapus elemen judul yang kosong atau isi dengan teks yang menjelaskan bagiannya.",
    butuhMeta: false,
    periksa: (dok) =>
      denganPesan(
        semua(dok, (s) => s.peran === "heading" && namaKosong(s)),
        (p) =>
          `Judul kosong di ${p.jalur ?? "halaman"} tetap muncul di daftar judul pembaca layar.`,
      ),
  },
];

export interface HasilPemeriksaan {
  readonly temuan: readonly Temuan[];
  /** Aturan yang dilewati karena metadata halaman tidak lengkap. */
  readonly dilewati: readonly string[];
  readonly jumlahSimpul: number;
}

/** Menjalankan seluruh aturan dan mengurutkan temuan menurut tingkat lalu baris. */
export function periksa(dok: DokumenAria, aturan: readonly Aturan[] = ATURAN): HasilPemeriksaan {
  const temuan: Temuan[] = [];
  const dilewati: string[] = [];
  for (const a of aturan) {
    if (a.butuhMeta && !dok.meta.lengkap) {
      dilewati.push(a.id);
      continue;
    }
    for (const p of a.periksa(dok)) {
      temuan.push({
        aturan: a.id,
        kode: a.kode,
        judul: a.judul,
        tingkat: a.tingkat,
        jenis: a.jenis,
        kriteria: a.kriteria,
        saran: a.saran,
        ...p,
      });
    }
  }
  temuan.sort(
    (x, y) =>
      URUTAN_TINGKAT.indexOf(x.tingkat) - URUTAN_TINGKAT.indexOf(y.tingkat) ||
      (x.baris ?? 0) - (y.baris ?? 0) ||
      x.aturan.localeCompare(y.aturan),
  );
  let jumlahSimpul = 0;
  for (const _ of telusuri(dok.akar)) {
    jumlahSimpul += 1;
  }
  return { temuan, dilewati, jumlahSimpul };
}
