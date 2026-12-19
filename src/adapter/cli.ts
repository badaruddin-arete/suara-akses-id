#!/usr/bin/env node
/**
 * CLI `sai`: memeriksa aksesibilitas halaman, menyusun narasi pembaca layar,
 * dan merekam snapshot ARIA untuk diperiksa ulang tanpa peramban.
 */

import { readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import type { DokumenAria } from "../inti/ast.ts";
import { ATURAN, periksa, type TingkatTemuan, URUTAN_TINGKAT } from "../inti/aturan.ts";
import {
  DAFTAR_FORMAT,
  type FormatLaporan,
  melampauiAmbang,
  NAMA_ALAT,
  susunLaporan,
  teksNarasi,
  VERSI,
} from "../inti/laporan.ts";
import { narasikan } from "../inti/narasi.ts";
import type { Rekaman } from "../inti/rekaman.ts";
import { tulisRekaman } from "../inti/rekaman.ts";
import { BATAS, uraiSnapshot } from "../inti/urai.ts";
import { KRITERIA } from "../inti/wcag.ts";
import { type OpsiRekam, opsiDariLingkungan, rekamHalaman } from "./peramban.ts";

export interface Lingkungan {
  readonly tulis: (teks: string) => void;
  readonly galat: (teks: string) => void;
  readonly bacaBerkas: (jalur: string) => string;
  readonly ukuranBerkas: (jalur: string) => number;
  readonly tulisBerkas: (jalur: string, isi: string) => void;
  readonly rekam: (sumber: string, opsi: OpsiRekam) => Promise<Rekaman>;
  readonly env: NodeJS.ProcessEnv;
}

export const BANTUAN = `${NAMA_ALAT} ${VERSI}
Pemeriksa aksesibilitas dari pohon aksesibilitas ARIA, dengan narasi pembaca layar.

Pemakaian:
  sai periksa <sumber> [opsi]   Memeriksa halaman dan menulis laporan
  sai narasi <sumber> [opsi]    Menulis narasi pembaca layar
  sai rekam <sumber> --keluar <berkas.aria.yaml>
                                Merekam snapshot ARIA beserta bahasa dan judul halaman
  sai aturan                    Menampilkan daftar aturan

Sumber:
  https://...                   Halaman web, dibuka dengan Chromium (Playwright)
  berkas.html                   Berkas HTML lokal, dibuka dengan Chromium
  berkas.aria.yaml              Snapshot ARIA rekaman, diperiksa tanpa peramban

Opsi:
  --format <teks|md|json|sarif> Format laporan (bawaan: teks)
  --keluar <berkas>             Tulis ke berkas, bukan ke layar
  --narasi                      Sertakan narasi pada laporan teks atau JSON
  --gagal-pada <tingkat>        kritis, serius, saran, atau tidak (bawaan: kritis)
  --batas-waktu <ms>            Batas waktu peramban (bawaan: 30000)
  --tanpa-js                    Matikan JavaScript halaman
  --versi, --bantuan

Kode keluar: 0 lulus ambang, 1 ada temuan pada ambang atau lebih berat, 2 galat.
`;

const OPSI = {
  format: { type: "string" },
  keluar: { type: "string" },
  narasi: { type: "boolean", default: false },
  "gagal-pada": { type: "string" },
  "batas-waktu": { type: "string" },
  "tanpa-js": { type: "boolean", default: false },
  versi: { type: "boolean", default: false },
  bantuan: { type: "boolean", default: false },
} as const;

class GalatPemakaian extends Error {}

function pakaiPeramban(sumber: string): boolean {
  return /^https?:\/\//i.test(sumber) || /\.html?$/i.test(sumber);
}

function bacaAngka(nilai: string | undefined, bawaan: number): number {
  if (nilai === undefined) {
    return bawaan;
  }
  const angka = Number(nilai);
  if (!Number.isInteger(angka) || angka < 1_000 || angka > 300_000) {
    throw new GalatPemakaian("--batas-waktu harus bilangan bulat 1000–300000 (milidetik).");
  }
  return angka;
}

async function muatDokumen(
  sumber: string,
  ling: Lingkungan,
  opsi: { batasWaktuMs: number; javascript: boolean },
): Promise<{ dok: DokumenAria; rekaman: Rekaman | null }> {
  if (pakaiPeramban(sumber)) {
    const rekaman = await ling.rekam(sumber, { ...opsi, ...opsiDariLingkungan(ling.env) });
    return { dok: uraiSnapshot(rekaman.snapshot, rekaman.meta), rekaman };
  }
  let ukuran: number;
  try {
    ukuran = ling.ukuranBerkas(sumber);
  } catch {
    throw new GalatPemakaian(`Berkas tidak ditemukan: ${sumber}`);
  }
  if (ukuran > BATAS.karakter * 2) {
    throw new GalatPemakaian(`Berkas snapshot terlalu besar: ${sumber}`);
  }
  const teks = ling.bacaBerkas(sumber);
  const dok = uraiSnapshot(teks);
  return {
    dok: dok.meta.sumber === null ? { ...dok, meta: { ...dok.meta, sumber } } : dok,
    rekaman: null,
  };
}

function keluaran(ling: Lingkungan, jalur: string | undefined, isi: string): void {
  if (jalur === undefined) {
    ling.tulis(isi);
  } else {
    ling.tulisBerkas(jalur, isi);
    ling.galat(`Ditulis ke ${jalur}\n`);
  }
}

function daftarAturan(): string {
  const baris = ATURAN.map(
    (a) =>
      `${a.id}  ${a.tingkat.padEnd(6)}  ${a.jenis.padEnd(6)}  ${a.kriteria
        .map((k) => `${k} (${KRITERIA[k].tingkat})`)
        .join(", ")
        .padEnd(32)}  ${a.judul}`,
  );
  return `${["ID     tingkat jenis   WCAG 2.2                          judul", ...baris].join("\n")}\n`;
}

type Perintah = "periksa" | "narasi" | "rekam";

interface Permintaan {
  readonly perintah: Perintah;
  readonly sumber: string;
  readonly format: FormatLaporan;
  readonly ambang: TingkatTemuan | "tidak";
  readonly keluar: string | undefined;
  readonly narasi: boolean;
  readonly rekam: { batasWaktuMs: number; javascript: boolean };
}

type Nilai = ReturnType<
  typeof parseArgs<{ options: typeof OPSI; allowPositionals: true }>
>["values"];

function bacaPermintaan(perintah: string, posisi: readonly string[], values: Nilai): Permintaan {
  if (perintah !== "periksa" && perintah !== "narasi" && perintah !== "rekam") {
    throw new GalatPemakaian(`Perintah tidak dikenal: ${perintah}`);
  }
  const [sumber, ...lebih] = posisi;
  if (sumber === undefined || lebih.length > 0) {
    throw new GalatPemakaian(`Perintah ${perintah} membutuhkan tepat satu sumber.`);
  }
  const format = (values.format ?? "teks") as FormatLaporan;
  if (!DAFTAR_FORMAT.includes(format)) {
    throw new GalatPemakaian(`Format tidak dikenal: ${values.format}`);
  }
  const ambang = (values["gagal-pada"] ?? "kritis") as TingkatTemuan | "tidak";
  if (ambang !== "tidak" && !URUTAN_TINGKAT.includes(ambang)) {
    throw new GalatPemakaian(`Tingkat --gagal-pada tidak dikenal: ${values["gagal-pada"]}`);
  }
  if (perintah === "rekam" && !pakaiPeramban(sumber)) {
    throw new GalatPemakaian("rekam membutuhkan alamat http(s) atau berkas .html.");
  }
  if (perintah === "rekam" && values.keluar === undefined) {
    throw new GalatPemakaian("rekam membutuhkan --keluar <berkas.aria.yaml>.");
  }
  return {
    perintah,
    sumber,
    format,
    ambang,
    keluar: values.keluar,
    narasi: values.narasi === true,
    rekam: {
      batasWaktuMs: bacaAngka(values["batas-waktu"], 30_000),
      javascript: !values["tanpa-js"],
    },
  };
}

async function laksanakan(p: Permintaan, ling: Lingkungan): Promise<number> {
  const { dok, rekaman } = await muatDokumen(p.sumber, ling, p.rekam);
  if (p.perintah === "rekam" && rekaman !== null) {
    keluaran(ling, p.keluar, tulisRekaman(rekaman));
    return 0;
  }
  const hasil = periksa(dok);
  const narasi = narasikan(dok, hasil.temuan);
  if (p.perintah === "narasi") {
    keluaran(ling, p.keluar, `${teksNarasi(narasi).join("\n")}\n`);
    return 0;
  }
  keluaran(ling, p.keluar, susunLaporan(p.format, dok, hasil, p.narasi ? narasi : undefined));
  return melampauiAmbang(hasil, p.ambang) ? 1 : 0;
}

function laporkanGalat(galat: unknown, ling: Lingkungan): number {
  const pesan = galat instanceof Error ? galat.message : String(galat);
  ling.galat(`${NAMA_ALAT}: ${pesan}\n`);
  if (galat instanceof GalatPemakaian) {
    ling.galat("Jalankan `sai --bantuan` untuk melihat pemakaian.\n");
  }
  return 2;
}

/** Menjalankan CLI dan mengembalikan kode keluar. */
export async function jalankan(argv: readonly string[], ling: Lingkungan): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      args: [...argv],
      options: OPSI,
      allowPositionals: true,
      strict: true,
    });
    const [perintah, ...posisi] = positionals;
    if (values.versi) {
      ling.tulis(`${VERSI}\n`);
      return 0;
    }
    if (values.bantuan || perintah === undefined) {
      ling.tulis(BANTUAN);
      return 0;
    }
    if (perintah === "aturan") {
      ling.tulis(daftarAturan());
      return 0;
    }
    return await laksanakan(bacaPermintaan(perintah, posisi, values), ling);
  } catch (galat) {
    return laporkanGalat(galat, ling);
  }
}

export const LINGKUNGAN_NODE: Lingkungan = {
  tulis: (teks) => process.stdout.write(teks),
  galat: (teks) => process.stderr.write(teks),
  bacaBerkas: (jalur) => readFileSync(jalur, "utf8"),
  ukuranBerkas: (jalur) => statSync(jalur).size,
  tulisBerkas: (jalur, isi) => writeFileSync(jalur, isi, "utf8"),
  rekam: rekamHalaman,
  env: process.env,
};

/* v8 ignore start -- titik masuk proses, diuji lewat uji asap CI */
function dijalankanLangsung(): boolean {
  const skrip = process.argv[1];
  if (skrip === undefined) {
    return false;
  }
  const normal = (jalur: string): string =>
    process.platform === "win32" ? jalur.toLowerCase() : jalur;
  return normal(realpathSync(skrip)) === normal(realpathSync(fileURLToPath(import.meta.url)));
}

if (dijalankanLangsung()) {
  process.exitCode = await jalankan(process.argv.slice(2), LINGKUNGAN_NODE);
}
/* v8 ignore stop */
