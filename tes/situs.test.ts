import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { opsiDariLingkungan, rekamHalaman } from "../src/adapter/peramban.ts";
import { periksa } from "../src/inti/aturan.ts";
import { uraiSnapshot } from "../src/inti/urai.ts";

describe("situs GitHub Pages", () => {
  beforeAll(() => {
    execFileSync(process.execPath, ["alat/bangun-situs.ts"], { stdio: "pipe" });
  });

  it("membangun HTML, CSS, skrip, dan huruf beserta lisensinya", () => {
    for (const berkas of [
      "index.html",
      "gaya.css",
      "app.js",
      "huruf/atkinson-hyperlegible-latin-400-normal.woff2",
      "huruf/atkinson-hyperlegible-latin-700-normal.woff2",
      "huruf/OFL.txt",
    ]) {
      expect(existsSync(`situs-dist/${berkas}`), berkas).toBe(true);
    }
  });

  it("memasang CSP ketat dan tidak memuat sumber daya eksternal", () => {
    const html = readFileSync("situs/index.html", "utf8");
    expect(html).toContain("default-src 'none'; script-src 'self'; style-src 'self'");
    expect(html).not.toMatch(/<(script|link)[^>]+(src|href)="https?:/);
    const app = readFileSync("situs/app.ts", "utf8");
    expect(app).not.toMatch(/innerHTML|insertAdjacentHTML|eval\(|fetch\(/);
  });

  it("lulus pemeriksaan suara-akses-id sendiri tanpa temuan", async () => {
    const r = await rekamHalaman("situs-dist/index.html", {
      batasWaktuMs: 30_000,
      javascript: true,
      ...opsiDariLingkungan(process.env),
    });
    const hasil = periksa(uraiSnapshot(r.snapshot, r.meta));
    expect(hasil.temuan).toEqual([]);
    expect(r.snapshot).toContain('button "Dengarkan"');
    expect(r.snapshot).toMatch(/Gambar tanpa keterangan/);
  });
});
