/** Penyusun laporan: teks terminal, Markdown, JSON, dan SARIF 2.1.0. */

import type { DokumenAria } from "./ast.ts";
import type { HasilPemeriksaan, Temuan, TingkatTemuan } from "./aturan.ts";
import { ATURAN, URUTAN_TINGKAT } from "./aturan.ts";
import type { BarisNarasi } from "./narasi.ts";
import type { IdKriteria } from "./wcag.ts";
import { KRITERIA, tautanKriteria } from "./wcag.ts";

export const NAMA_ALAT = "suara-akses-id";
export const VERSI = "1.0.0";
export const REPOSITORI = "https://github.com/badaruddin-arete/suara-akses-id";

export const CATATAN_CAKUPAN =
  "Pemeriksaan otomatis hanya mencakup sebagian kriteria WCAG. Halaman tanpa temuan belum tentu aksesibel; uji dengan pembaca layar dan libatkan pengguna penyandang disabilitas.";

export type FormatLaporan = "teks" | "md" | "json" | "sarif";
export const DAFTAR_FORMAT: readonly FormatLaporan[] = ["teks", "md", "json", "sarif"];

export interface Ringkasan {
  readonly jumlahSimpul: number;
  readonly jumlahTemuan: number;
  readonly perTingkat: Readonly<Record<TingkatTemuan, number>>;
  /** Kriteria WCAG dengan temuan berjenis `gagal`, terurut. */
  readonly kriteriaGagal: readonly IdKriteria[];
  readonly dilewati: readonly string[];
}

export function ringkas(hasil: HasilPemeriksaan): Ringkasan {
  const perTingkat: Record<TingkatTemuan, number> = { kritis: 0, serius: 0, saran: 0 };
  const gagal = new Set<IdKriteria>();
  for (const t of hasil.temuan) {
    perTingkat[t.tingkat] += 1;
    if (t.jenis === "gagal") {
      for (const k of t.kriteria) {
        gagal.add(k);
      }
    }
  }
  const urutKriteria = Object.keys(KRITERIA) as IdKriteria[];
  return {
    jumlahSimpul: hasil.jumlahSimpul,
    jumlahTemuan: hasil.temuan.length,
    perTingkat,
    kriteriaGagal: urutKriteria.filter((k) => gagal.has(k)),
    dilewati: hasil.dilewati,
  };
}

/** `true` bila ada temuan pada tingkat ambang atau lebih berat. */
export function melampauiAmbang(hasil: HasilPemeriksaan, ambang: TingkatTemuan | "tidak"): boolean {
  if (ambang === "tidak") {
    return false;
  }
  const batas = URUTAN_TINGKAT.indexOf(ambang);
  return hasil.temuan.some((t) => URUTAN_TINGKAT.indexOf(t.tingkat) <= batas);
}

function kalimatJumlah(r: Ringkasan): string {
  return URUTAN_TINGKAT.map((t) => `${r.perTingkat[t]} ${t}`).join(", ");
}

function lokasi(t: Temuan): string {
  return t.baris === null ? "tingkat halaman" : `baris ${t.baris}`;
}

export function laporanTeks(
  dok: DokumenAria,
  hasil: HasilPemeriksaan,
  narasi?: readonly BarisNarasi[],
): string {
  const r = ringkas(hasil);
  const keluar: string[] = [
    `${NAMA_ALAT} ${VERSI} · laporan pemeriksaan`,
    `Sumber   : ${dok.meta.sumber ?? "(snapshot tanpa sumber)"}`,
    `Simpul   : ${r.jumlahSimpul}`,
    `Temuan   : ${r.jumlahTemuan} (${kalimatJumlah(r)})`,
    `WCAG gagal: ${r.kriteriaGagal.length > 0 ? r.kriteriaGagal.join(", ") : "tidak ada yang terdeteksi"}`,
  ];
  if (r.dilewati.length > 0) {
    keluar.push(`Dilewati : ${r.dilewati.join(", ")} (bahasa dan judul halaman tidak terekam)`);
  }
  for (const t of hasil.temuan) {
    keluar.push(
      "",
      `${t.tingkat.toUpperCase().padEnd(7)}${t.aturan} ${t.judul} [WCAG ${t.kriteria.join(", ")}] · ${lokasi(t)}`,
    );
    if (t.jalur) {
      keluar.push(`       ${t.jalur}`);
    }
    keluar.push(`       ${t.pesan}`, `       Saran: ${t.saran}`);
  }
  if (narasi && narasi.length > 0) {
    keluar.push("", "Narasi pembaca layar", ...teksNarasi(narasi));
  }
  keluar.push("", CATATAN_CAKUPAN);
  return `${keluar.join("\n")}\n`;
}

/** Narasi berindentasi; baris bermasalah diberi tanda `!`. */
export function teksNarasi(narasi: readonly BarisNarasi[]): string[] {
  const lebar = String(narasi.length).length;
  return narasi.map((b, i) => {
    const tanda = b.masalah === null ? " " : "!";
    return `${String(i + 1).padStart(lebar)} ${tanda} ${"  ".repeat(b.kedalaman)}${b.teks}`;
  });
}

function selMd(teks: string): string {
  return teks
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/[<>]/g, (c) => (c === "<" ? "&lt;" : "&gt;"));
}

export function laporanMarkdown(dok: DokumenAria, hasil: HasilPemeriksaan): string {
  const r = ringkas(hasil);
  const keluar: string[] = [
    `# Laporan aksesibilitas: ${selMd(dok.meta.judul?.trim() || dok.meta.sumber || "snapshot")}`,
    "",
    `- **Sumber:** ${selMd(dok.meta.sumber ?? "(snapshot tanpa sumber)")}`,
    `- **Simpul diperiksa:** ${r.jumlahSimpul}`,
    `- **Temuan:** ${r.jumlahTemuan} (${kalimatJumlah(r)})`,
    `- **Kriteria WCAG 2.2 gagal:** ${
      r.kriteriaGagal.length > 0
        ? r.kriteriaGagal.map((k) => `[${k} ${KRITERIA[k].judul}](${tautanKriteria(k)})`).join(", ")
        : "tidak ada yang terdeteksi"
    }`,
  ];
  if (r.dilewati.length > 0) {
    keluar.push(
      `- **Aturan dilewati:** ${r.dilewati.join(", ")} (bahasa dan judul halaman tidak terekam)`,
    );
  }
  if (hasil.temuan.length > 0) {
    keluar.push(
      "",
      "| Tingkat | Aturan | Lokasi | Temuan | Saran |",
      "| --- | --- | --- | --- | --- |",
    );
    for (const t of hasil.temuan) {
      keluar.push(
        `| ${t.tingkat} | ${t.aturan} ${selMd(t.judul)} | ${lokasi(t)} | ${selMd(t.pesan)} | ${selMd(t.saran)} |`,
      );
    }
  }
  keluar.push("", `> ${CATATAN_CAKUPAN}`);
  return `${keluar.join("\n")}\n`;
}

export function laporanJson(
  dok: DokumenAria,
  hasil: HasilPemeriksaan,
  narasi?: readonly BarisNarasi[],
): string {
  return `${JSON.stringify(
    {
      alat: { nama: NAMA_ALAT, versi: VERSI },
      halaman: dok.meta,
      ringkasan: ringkas(hasil),
      temuan: hasil.temuan,
      ...(narasi ? { narasi } : {}),
      catatan: CATATAN_CAKUPAN,
    },
    null,
    2,
  )}\n`;
}

const LEVEL_SARIF: Readonly<Record<TingkatTemuan, "error" | "warning" | "note">> = {
  kritis: "error",
  serius: "warning",
  saran: "note",
};

/** Laporan SARIF 2.1.0 untuk GitHub code scanning dan penampil SARIF lain. */
export function laporanSarif(
  dok: DokumenAria,
  hasil: HasilPemeriksaan,
  artefak = "snapshot.aria.yaml",
): string {
  const uri = dok.meta.sumber ?? artefak;
  const aturan = ATURAN.map((a) => {
    const [utama] = a.kriteria;
    return {
      id: a.id,
      name: a.kode,
      shortDescription: { text: a.judul },
      help: { text: a.saran },
      ...(utama ? { helpUri: tautanKriteria(utama) } : {}),
      defaultConfiguration: { level: LEVEL_SARIF[a.tingkat] },
      properties: {
        tags: ["accessibility", "wcag22", ...a.kriteria.map((k) => `wcag-${k}`)],
        jenis: a.jenis,
      },
    };
  });
  const hasilSarif = hasil.temuan.map((t) => ({
    ruleId: t.aturan,
    ruleIndex: ATURAN.findIndex((a) => a.id === t.aturan),
    level: LEVEL_SARIF[t.tingkat],
    message: { text: `${t.pesan} Saran: ${t.saran}` },
    locations: [
      {
        physicalLocation: {
          artifactLocation: { uri },
          ...(t.baris === null ? {} : { region: { startLine: t.baris } }),
        },
        ...(t.jalur === null
          ? {}
          : { logicalLocations: [{ fullyQualifiedName: t.jalur, kind: "element" }] }),
      },
    ],
  }));
  const sarif = {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: { name: NAMA_ALAT, version: VERSI, informationUri: REPOSITORI, rules: aturan },
        },
        results: hasilSarif,
      },
    ],
  };
  return `${JSON.stringify(sarif, null, 2)}\n`;
}

export function susunLaporan(
  format: FormatLaporan,
  dok: DokumenAria,
  hasil: HasilPemeriksaan,
  narasi?: readonly BarisNarasi[],
): string {
  switch (format) {
    case "teks":
      return laporanTeks(dok, hasil, narasi);
    case "md":
      return laporanMarkdown(dok, hasil);
    case "json":
      return laporanJson(dok, hasil, narasi);
    case "sarif":
      return laporanSarif(dok, hasil);
  }
}
