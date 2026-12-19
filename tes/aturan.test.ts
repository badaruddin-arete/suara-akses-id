import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { SimpulAria } from "../src/inti/ast.ts";
import {
  ATURAN,
  normalkanTeks,
  periksa,
  tampakSepertiBerkas,
  URUTAN_TINGKAT,
} from "../src/inti/aturan.ts";
import { KRITERIA } from "../src/inti/wcag.ts";
import { arbPohon, dok } from "./bantu.ts";

/** Halaman dasar yang lulus semua aturan; uji menambahkan satu pelanggaran. */
const DASAR = `- banner:
  - navigation "Menu utama":
    - link "Beranda":
      - /url: /
- main:
  - heading "Layanan Akta" [level=1]
  - heading "Syarat" [level=2]`;

function idTemuan(teks: string, meta = {}): string[] {
  return periksa(dok(teks, meta)).temuan.map((t) => t.aturan);
}

describe("halaman dasar", () => {
  it("lulus tanpa temuan", () => {
    expect(idTemuan(DASAR)).toEqual([]);
  });
});

describe("setiap aturan", () => {
  it.each([
    ["SA101", "  - img"],
    ["SA102", "  - button"],
    ["SA103", "  - link:\n    - /url: /x"],
    ["SA104", "  - textbox"],
    ["SA104", '  - checkbox ""'],
    ["SA107", '  - table:\n    - row:\n      - cell "a"\n    - row:\n      - cell "b"'],
    ["SA108", '  - heading "Rincian" [level=4]'],
    ["SA111", '  - link "Klik di sini.":\n    - /url: /f'],
    ["SA112", '  - link "Panduan":\n    - /url: /a\n  - link "Panduan":\n    - /url: /b'],
    ["SA113", '  - navigation:\n    - link "x"'],
    ["SA114", '  - img "IMG_2031.JPG"'],
    ["SA115", "  - heading [level=2]"],
  ])("%s menandai pelanggaran yang disisipkan", (id, sisip) => {
    expect(idTemuan(`${DASAR}\n${sisip}`)).toContain(id);
  });

  it("SA105 menandai lang kosong dan lang tidak sah", () => {
    expect(idTemuan(DASAR, { bahasa: null })).toEqual(["SA105"]);
    expect(idTemuan(DASAR, { bahasa: "indonesia_baku" })).toEqual(["SA105"]);
    expect(idTemuan(DASAR, { bahasa: "id-ID" })).toEqual([]);
  });

  it("SA106 menandai judul halaman kosong", () => {
    expect(idTemuan(DASAR, { judul: "  " })).toEqual(["SA106"]);
  });

  it("SA109 dan SA110 menandai halaman tanpa h1 dan tanpa main", () => {
    expect(idTemuan('- heading "Syarat" [level=2]')).toEqual(["SA109", "SA110"]);
  });

  it("melewati SA105 dan SA106 bila metadata tidak lengkap", () => {
    const hasil = periksa(dok(DASAR, { lengkap: false, bahasa: null, judul: null }));
    expect(hasil.temuan).toEqual([]);
    expect(hasil.dilewati).toEqual(["SA105", "SA106"]);
  });

  it("SA107 tidak menandai tabel yang punya judul kolom atau hanya satu baris", () => {
    const tabel = `${DASAR}\n  - table:\n    - row:\n      - columnheader "Nama"\n    - row:\n      - cell "Budi"\n  - table:\n    - row:\n      - cell "a"`;
    expect(idTemuan(tabel)).toEqual([]);
  });

  it("SA108 hanya menghitung lompatan naik, bukan turun", () => {
    const turun = `${DASAR}\n  - heading "C" [level=3]\n  - heading "D" [level=2]\n  - heading "E" [level=x]`;
    expect(idTemuan(turun)).toEqual([]);
  });

  it("SA112 tidak menandai teks sama dengan tujuan sama atau teks ambigu", () => {
    const sama = `${DASAR}\n  - link "Panduan":\n    - /url: /a\n  - link "Panduan":\n    - /url: /a\n  - link "lihat":\n    - /url: /1\n  - link "lihat":\n    - /url: /2\n  - link "Tanpa url"\n  - link "Tanpa url"`;
    expect(idTemuan(sama)).toEqual(["SA111", "SA111"]);
  });

  it("SA113 tidak menandai penanda ganda berlabel unik", () => {
    expect(idTemuan(`${DASAR}\n  - navigation "Menu kaki":\n    - link "x"`)).toEqual([]);
  });

  it("SA113 menandai label ganda yang sama", () => {
    expect(idTemuan(`${DASAR}\n  - navigation "menu UTAMA":\n    - link "x"`)).toEqual(["SA113"]);
  });
});

describe("pengurutan dan ringkasan", () => {
  it("mengurutkan temuan dari kritis ke saran lalu menurut baris", () => {
    const hasil = periksa(dok('- img\n- button\n- heading "x" [level=3]'));
    const tingkat = hasil.temuan.map((t) => URUTAN_TINGKAT.indexOf(t.tingkat));
    expect(tingkat).toEqual([...tingkat].sort((a, b) => a - b));
    expect(hasil.temuan.slice(0, 2).map((t) => t.baris)).toEqual([1, 2]);
    expect(hasil.jumlahSimpul).toBe(3);
  });

  it("setiap aturan punya id unik dan merujuk kriteria yang terdaftar", () => {
    expect(new Set(ATURAN.map((a) => a.id)).size).toBe(ATURAN.length);
    for (const a of ATURAN) {
      expect(a.kriteria.length).toBeGreaterThan(0);
      for (const k of a.kriteria) {
        expect(KRITERIA[k].id).toBe(k);
      }
    }
  });
});

describe("pembantu", () => {
  it.each([
    ["  Klik  di   SINI!  ", "klik di sini"],
    ["» Selengkapnya ›", "selengkapnya"],
    ["(Unduh)", "unduh"],
  ])("normalkanTeks(%j) = %j", (masuk, keluar) => {
    expect(normalkanTeks(masuk)).toBe(keluar);
  });

  it.each([
    ["foto-kegiatan.jpeg", true],
    ["DSC_0042", true],
    ["WhatsApp Image", true],
    ["Logo", true],
    ["Lambang Kota Arunika", false],
    ["Grafik layanan 2026", false],
  ])("tampakSepertiBerkas(%j) = %s", (nama, harap) => {
    expect(tampakSepertiBerkas(nama)).toBe(harap);
  });
});

function beriNama(pohon: readonly SimpulAria[]): SimpulAria[] {
  return pohon.map((s) => ({
    ...s,
    nama: s.nama?.trim() ? s.nama : "Nama jelas",
    anak: beriNama(s.anak),
  }));
}

describe("properti aturan", () => {
  it("setiap temuan menunjuk baris yang ada atau tingkat halaman", () => {
    fc.assert(
      fc.property(arbPohon, (pohon) => {
        const d = { meta: dok("- main").meta, akar: pohon };
        for (const t of periksa(d).temuan) {
          expect(t.baris === null || typeof t.baris === "number").toBe(true);
          expect(URUTAN_TINGKAT).toContain(t.tingkat);
        }
      }),
      { numRuns: 200 },
    );
  });

  it("memberi nama pada setiap simpul menghapus semua temuan kritis", () => {
    fc.assert(
      fc.property(arbPohon, (pohon) => {
        const d = { meta: dok("- main").meta, akar: beriNama(pohon) };
        expect(periksa(d).temuan.filter((t) => t.tingkat === "kritis")).toEqual([]);
      }),
      { numRuns: 200 },
    );
  });

  it("pemeriksaan bersifat deterministik", () => {
    fc.assert(
      fc.property(arbPohon, (pohon) => {
        const d = { meta: dok("- main").meta, akar: pohon };
        expect(periksa(d)).toEqual(periksa(d));
      }),
      { numRuns: 100 },
    );
  });
});
