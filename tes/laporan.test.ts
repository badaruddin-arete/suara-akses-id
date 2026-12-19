import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ATURAN, periksa } from "../src/inti/aturan.ts";
import {
  CATATAN_CAKUPAN,
  laporanJson,
  laporanMarkdown,
  laporanSarif,
  laporanTeks,
  melampauiAmbang,
  ringkas,
  susunLaporan,
  teksNarasi,
  VERSI,
} from "../src/inti/laporan.ts";
import { narasikan } from "../src/inti/narasi.ts";
import { tulisRekaman } from "../src/inti/rekaman.ts";
import { uraiSnapshot } from "../src/inti/urai.ts";
import { dok } from "./bantu.ts";

const BERMASALAH = dok('- main:\n  - img\n  - heading "a|b <c>" [level=3]', {
  bahasa: null,
  judul: "",
});
const BERSIH = dok('- main:\n  - heading "Layanan" [level=1]');

describe("ringkas dan ambang", () => {
  it("menghitung temuan per tingkat dan kriteria gagal yang terurut", () => {
    const r = ringkas(periksa(BERMASALAH));
    expect(r.perTingkat).toEqual({ kritis: 1, serius: 2, saran: 1 });
    expect(r.kriteriaGagal).toEqual(["1.1.1", "2.4.2", "3.1.1"]);
  });

  it("menerapkan ambang kode keluar", () => {
    const hasil = periksa(BERMASALAH);
    expect(melampauiAmbang(hasil, "kritis")).toBe(true);
    expect(melampauiAmbang(hasil, "tidak")).toBe(false);
    const hanyaSaran = periksa(dok('- heading "x" [level=2]'));
    expect(melampauiAmbang(hanyaSaran, "serius")).toBe(false);
    expect(melampauiAmbang(hanyaSaran, "saran")).toBe(true);
  });
});

describe("laporan teks", () => {
  it("memuat ringkasan, temuan, narasi, dan catatan cakupan", () => {
    const hasil = periksa(BERMASALAH);
    const teks = laporanTeks(BERMASALAH, hasil, narasikan(BERMASALAH, hasil.temuan));
    expect(teks).toContain(`suara-akses-id ${VERSI}`);
    expect(teks).toContain("Temuan   : 4 (1 kritis, 2 serius, 1 saran)");
    expect(teks).toContain("KRITIS SA101 Gambar tanpa teks alternatif [WCAG 1.1.1] · baris 2");
    expect(teks).toContain("Narasi pembaca layar");
    expect(teks.trimEnd().endsWith(CATATAN_CAKUPAN)).toBe(true);
  });

  it("menyebut aturan yang dilewati dan halaman bersih", () => {
    const polos = uraiSnapshot('- main:\n  - heading "x" [level=1]');
    const teks = laporanTeks(polos, periksa(polos));
    expect(teks).toContain("Sumber   : (snapshot tanpa sumber)");
    expect(teks).toContain("WCAG gagal: tidak ada yang terdeteksi");
    expect(teks).toContain("Dilewati : SA105, SA106");
  });

  it("menomori narasi dan menandai baris bermasalah", () => {
    const d = dok("- main:\n  - img");
    const baris = teksNarasi(narasikan(d, periksa(d).temuan));
    expect(baris).toEqual(["1   Konten utama", "2 !   Gambar tanpa keterangan"]);
  });
});

describe("laporan Markdown", () => {
  it("meloloskan karakter tabel dan HTML", () => {
    const md = laporanMarkdown(BERMASALAH, periksa(BERMASALAH));
    expect(md).toContain("# Laporan aksesibilitas: uji.html");
    expect(md).toContain("&lt;html&gt;");
    expect(md).toContain(
      "[1.1.1 Konten Nonteks](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html)",
    );
    expect(md).not.toMatch(/<html>/);
  });

  it("tanpa tabel bila tidak ada temuan dan menyebut aturan yang dilewati", () => {
    const md = laporanMarkdown(BERSIH, periksa(BERSIH));
    expect(md).not.toContain("| Tingkat |");
    expect(md).toContain("# Laporan aksesibilitas: Halaman uji");
    const polos = uraiSnapshot("- main");
    expect(laporanMarkdown(polos, periksa(polos))).toContain("**Aturan dilewati:** SA105, SA106");
  });
});

describe("laporan JSON dan SARIF", () => {
  it("JSON memuat ringkasan, temuan, dan narasi bila diminta", () => {
    const hasil = periksa(BERMASALAH);
    const data = JSON.parse(laporanJson(BERMASALAH, hasil, narasikan(BERMASALAH)));
    expect(data.alat).toEqual({ nama: "suara-akses-id", versi: VERSI });
    expect(data.temuan).toHaveLength(4);
    expect(data.narasi).toHaveLength(3);
    expect(JSON.parse(laporanJson(BERSIH, periksa(BERSIH))).narasi).toBeUndefined();
  });

  it("SARIF 2.1.0 memuat seluruh aturan dan lokasi temuan", () => {
    const sarif = JSON.parse(laporanSarif(BERMASALAH, periksa(BERMASALAH)));
    expect(sarif.version).toBe("2.1.0");
    const run = sarif.runs[0];
    expect(run.tool.driver.rules).toHaveLength(ATURAN.length);
    expect(run.tool.driver.rules[0].helpUri).toBe(
      "https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html",
    );
    const gambar = run.results.find((r: { ruleId: string }) => r.ruleId === "SA101");
    expect(gambar.level).toBe("error");
    expect(gambar.ruleIndex).toBe(0);
    expect(gambar.locations[0].physicalLocation).toEqual({
      artifactLocation: { uri: "uji.html" },
      region: { startLine: 2 },
    });
    expect(gambar.locations[0].logicalLocations[0].fullyQualifiedName).toBe("main > img");
    const halaman = run.results.find((r: { ruleId: string }) => r.ruleId === "SA105");
    expect(halaman.locations[0].physicalLocation.region).toBeUndefined();
    expect(halaman.locations[0].logicalLocations).toBeUndefined();
  });

  it("SARIF memakai nama artefak cadangan untuk snapshot tanpa sumber", () => {
    const polos = uraiSnapshot("- img");
    const sarif = JSON.parse(laporanSarif(polos, periksa(polos)));
    expect(sarif.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri).toBe(
      "snapshot.aria.yaml",
    );
  });

  it("susunLaporan memilih penyusun sesuai format", () => {
    const hasil = periksa(BERSIH);
    expect(susunLaporan("teks", BERSIH, hasil)).toBe(laporanTeks(BERSIH, hasil));
    expect(susunLaporan("md", BERSIH, hasil)).toBe(laporanMarkdown(BERSIH, hasil));
    expect(susunLaporan("json", BERSIH, hasil)).toBe(laporanJson(BERSIH, hasil));
    expect(susunLaporan("sarif", BERSIH, hasil)).toBe(laporanSarif(BERSIH, hasil));
  });
});

describe("rekaman", () => {
  it("menulis kepala metadata yang dapat diurai ulang", () => {
    const meta = {
      sumber: "https://contoh.go.id/",
      bahasa: null,
      judul: 'A "B"',
      direkam: "2026-12-19T00:00:00.000Z",
      lengkap: true,
    };
    const teks = tulisRekaman({ snapshot: "- main", meta });
    expect(teks.split("\n")[1]).toBe("# bahasa: null");
    expect(uraiSnapshot(teks).meta).toEqual(meta);
    expect(tulisRekaman({ snapshot: "- main\n", meta })).toBe(teks);
  });

  it("versi pustaka sama dengan package.json", () => {
    const paket = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    expect(VERSI).toBe(paket.version);
  });
});
