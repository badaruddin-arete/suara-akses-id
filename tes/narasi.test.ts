import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { periksa } from "../src/inti/aturan.ts";
import { narasikan, umumkan } from "../src/inti/narasi.ts";
import { uraiSnapshot } from "../src/inti/urai.ts";
import { arbPohon, dok } from "./bantu.ts";

function satu(teks: string): string | null {
  const [s] = uraiSnapshot(teks).akar;
  if (!s) {
    throw new Error("kosong");
  }
  return umumkan(s);
}

describe("umumkan", () => {
  it.each([
    ['- heading "Syarat" [level=2]', "Judul tingkat 2, Syarat"],
    ["- heading [level=3]", "Judul tingkat 3, kosong"],
    ['- heading "Tanpa tingkat"', "Judul tingkat ?, Tanpa tingkat"],
    ['- link "Beranda":\n  - /url: /', "Tautan, Beranda"],
    ["- link:\n  - /url: /berkas/f-201.pdf", "Tautan tanpa nama, menuju /berkas/f-201.pdf"],
    ["- link", "Tautan tanpa nama"],
    ['- button "Menu" [expanded=false]', "Tombol, Menu, diciutkan"],
    ['- button "Tebal" [pressed]', "Tombol, Tebal, ditekan"],
    ['- button "Miring" [pressed=mixed]', "Tombol, Miring, sebagian ditekan"],
    ['- button "Garis" [pressed=false]', "Tombol, Garis, tidak ditekan"],
    ["- button [disabled]", "Tombol tanpa nama, tidak tersedia"],
    ['- img "Lambang"', "Gambar, Lambang"],
    ["- img", "Gambar tanpa keterangan"],
    ['- textbox "Nama": Budi', "Kolom isian, Nama, berisi “Budi”"],
    ["- textbox [required]", "Kolom isian tanpa label, wajib diisi"],
    ['- checkbox "Setuju" [checked]', "Kotak centang, Setuju, tercentang"],
    ['- checkbox "Semua" [checked=mixed]', "Kotak centang, Semua, sebagian tercentang"],
    ['- radio "Pria"', "Tombol radio, Pria, tidak tercentang"],
    ['- option "B" [selected]', "Pilihan, B, terpilih"],
    ['- option "C" [selected=false] [disabled=false]', "Pilihan, C"],
    ['- navigation "Menu utama":\n  - link "x"', "Navigasi, Menu utama"],
    ["- contentinfo: © 2026", "Kaki halaman, © 2026"],
    ["- list:\n  - listitem: a\n  - listitem: b", "Daftar, 2 butir"],
    ['- columnheader "Nama"', "Judul kolom, Nama"],
    ['- rowheader "Total"', "Judul baris, Total"],
    ["- cell", "Sel kosong"],
    ["- text: Halo", "Halo"],
    ["- generic", null],
    ["- paragraph", null],
    ['- progressbar "Unggah"', "Bilah kemajuan, Unggah"],
    ['- peran-baru "X"', "peran-baru, X"],
    ["- peran-baru", "peran-baru tanpa label"],
  ])("%s", (teks, harap) => {
    expect(satu(teks)).toBe(harap);
  });

  it("menghitung baris dan kolom tabel, termasuk di dalam rowgroup", () => {
    const tabel =
      '- table "Syarat":\n  - rowgroup:\n    - row:\n      - cell "a"\n      - cell "b"\n    - row:\n      - cell "c"';
    expect(satu(tabel)).toBe("Tabel, Syarat, 2 baris, 2 kolom");
    expect(satu("- table")).toBe("Tabel, 0 baris, 0 kolom");
  });
});

describe("narasikan", () => {
  it("menandai baris yang punya temuan dengan tingkat terberat", () => {
    const d = dok('- main:\n  - heading "x" [level=1]\n  - img "IMG_1.jpg"\n  - button');
    const narasi = narasikan(d, periksa(d).temuan);
    expect(narasi.map((b) => [b.teks, b.kedalaman, b.masalah])).toEqual([
      ["Konten utama", 0, null],
      ["Judul tingkat 1, x", 1, null],
      ["Gambar, IMG_1.jpg", 1, "serius"],
      ["Tombol tanpa nama", 1, "kritis"],
    ]);
  });

  it("memilih tingkat terberat bila satu baris punya beberapa temuan", () => {
    const d = dok("- img");
    const temuan = periksa(d).temuan;
    const [pertama] = temuan;
    if (!pertama) {
      throw new Error("temuan kosong");
    }
    expect(narasikan(d, [{ ...pertama, tingkat: "saran" }, pertama])[0]?.masalah).toBe("kritis");
  });

  it("tidak mengulang teks yang sama dengan nama induk", () => {
    const d = dok(
      '- table "Syarat":\n  - caption: Syarat\n  - row:\n    - cell "a"\n- link "Beranda":\n  - text: Beranda',
    );
    expect(narasikan(d).map((b) => b.teks)).toEqual([
      "Tabel, Syarat, 1 baris, 1 kolom",
      "a",
      "Tautan, Beranda",
    ]);
  });

  it("panjang narasi tidak melebihi jumlah simpul", () => {
    fc.assert(
      fc.property(arbPohon, (pohon) => {
        const d = { meta: dok("- main").meta, akar: pohon };
        expect(narasikan(d).length).toBeLessThanOrEqual(periksa(d).jumlahSimpul);
      }),
      { numRuns: 200 },
    );
  });
});
