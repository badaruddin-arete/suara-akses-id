import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { periksa } from "../src/inti/aturan.ts";
import { uraiSnapshot } from "../src/inti/urai.ts";

function muat(nama: string) {
  return uraiSnapshot(
    readFileSync(new URL(`../data/contoh/${nama}.aria.yaml`, import.meta.url), "utf8"),
  );
}

describe("data contoh layanan akta Kota Arunika (fiktif)", () => {
  it("halaman sebelum perbaikan memicu lima belas temuan dari tiga belas aturan", () => {
    const hasil = periksa(muat("akta-sebelum"));
    expect(hasil.temuan).toHaveLength(15);
    expect([...new Set(hasil.temuan.map((t) => t.aturan))].sort()).toEqual([
      "SA101",
      "SA102",
      "SA104",
      "SA105",
      "SA106",
      "SA107",
      "SA108",
      "SA109",
      "SA110",
      "SA111",
      "SA113",
      "SA114",
      "SA115",
    ]);
  });

  it("halaman sesudah perbaikan lulus semua aturan", () => {
    const hasil = periksa(muat("akta-sesudah"));
    expect(hasil.temuan).toEqual([]);
    expect(hasil.dilewati).toEqual([]);
  });
});
