/**
 * Uji integrasi dengan Chromium sungguhan. Di CI Chromium dipasang dengan
 * `npx playwright install chromium`; di lingkungan lain jalur Chromium dapat
 * diberikan lewat SAI_CHROMIUM dan SAI_CHROMIUM_ARGS.
 */

import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  alamatSumber,
  BATAS_BERKAS_HTML,
  GalatRekam,
  type OpsiRekam,
  opsiDariLingkungan,
  rekamHalaman,
} from "../src/adapter/peramban.ts";
import { periksa } from "../src/inti/aturan.ts";
import { uraiSnapshot } from "../src/inti/urai.ts";

const OPSI: OpsiRekam = {
  batasWaktuMs: 30_000,
  javascript: true,
  ...opsiDariLingkungan(process.env),
  sekarang: () => new Date("2026-12-19T00:00:00.000Z"),
};

function isiSnapshot(berkas: string): string {
  return readFileSync(berkas, "utf8")
    .split("\n")
    .filter((b) => !b.startsWith("#"))
    .join("\n")
    .trimEnd();
}

describe("alamatSumber", () => {
  it("menerima alamat http(s) dan berkas HTML", () => {
    expect(alamatSumber("HTTPS://contoh.go.id/layanan")).toBe("https://contoh.go.id/layanan");
    expect(alamatSumber("data/contoh/akta-sesudah.html")).toMatch(
      /^file:\/\/.*akta-sesudah\.html$/,
    );
  });

  it.each([
    ["https://contoh go id", "Alamat tidak sah"],
    ["data/contoh/akta-sesudah.aria.yaml", "alamat http(s) atau berkas .html"],
    ["tidak-ada.html", "Berkas tidak ditemukan"],
    ["data/contoh", "alamat http(s) atau berkas .html"],
  ])("menolak %j", (sumber, pesan) => {
    expect(() => alamatSumber(sumber)).toThrow(pesan);
  });

  it("menolak berkas HTML yang terlalu besar", () => {
    const berkas = join(mkdtempSync(join(tmpdir(), "sai-")), "besar.html");
    writeFileSync(berkas, "a".repeat(BATAS_BERKAS_HTML + 1));
    expect(() => alamatSumber(berkas)).toThrow(GalatRekam);
  });
});

describe("opsiDariLingkungan", () => {
  it("membaca jalur dan argumen Chromium", () => {
    expect(
      opsiDariLingkungan({ SAI_CHROMIUM: " /opt/chrome ", SAI_CHROMIUM_ARGS: "--a  --b" }),
    ).toEqual({
      executablePath: "/opt/chrome",
      argumen: ["--a", "--b"],
    });
    expect(opsiDariLingkungan({ SAI_CHROMIUM: " " })).toEqual({});
  });
});

describe("rekamHalaman dengan Chromium", () => {
  let server: Server;
  let alamat = "";

  beforeAll(async () => {
    server = createServer((req, res) => {
      if (req.url === "/hilang") {
        res.writeHead(404, { "content-type": "text/html" }).end("<h1>Tidak ada</h1>");
        return;
      }
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(
        '<!doctype html><html lang="id"><title>Uji JS</title><main><h1>Uji</h1></main>' +
          '<script>document.querySelector("main").append(Object.assign(document.createElement("button"), {textContent: "Muncul"}))</script>',
      );
    });
    await new Promise<void>((selesai) => server.listen(0, "127.0.0.1", selesai));
    alamat = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise((selesai) => server.close(selesai));
  });

  it("rekaman ulang data contoh sama persis dengan berkas yang tersimpan", async () => {
    for (const nama of ["akta-sebelum", "akta-sesudah"]) {
      const r = await rekamHalaman(`data/contoh/${nama}.html`, OPSI);
      expect(r.snapshot.trimEnd()).toBe(isiSnapshot(`data/contoh/${nama}.aria.yaml`));
    }
  });

  it("membaca bahasa, judul, dan cap waktu halaman", async () => {
    const r = await rekamHalaman("data/contoh/akta-sesudah.html", OPSI);
    expect(r.meta).toEqual({
      sumber: "data/contoh/akta-sesudah.html",
      bahasa: "id",
      judul: "Layanan Akta Kelahiran · Dinas Kependudukan Kota Arunika",
      direkam: "2026-12-19T00:00:00.000Z",
      lengkap: true,
    });
    const sebelum = await rekamHalaman("data/contoh/akta-sebelum.html", OPSI);
    expect(sebelum.meta.bahasa).toBeNull();
    expect(
      periksa(uraiSnapshot(sebelum.snapshot, sebelum.meta)).temuan.map((t) => t.aturan),
    ).toContain("SA105");
  });

  it("menjalankan JavaScript halaman kecuali dimatikan", async () => {
    const hidup = await rekamHalaman(`${alamat}/`, OPSI);
    expect(hidup.snapshot).toContain('button "Muncul"');
    expect(hidup.meta.sumber).toBe(`${alamat}/`);
    const mati = await rekamHalaman(`${alamat}/`, { ...OPSI, javascript: false });
    expect(mati.snapshot).not.toContain("Muncul");
  });

  it("menolak halaman berstatus HTTP galat", async () => {
    await expect(rekamHalaman(`${alamat}/hilang`, OPSI)).rejects.toThrow("status HTTP 404");
  });

  it("membungkus kegagalan peluncuran peramban", async () => {
    await expect(
      rekamHalaman("data/contoh/akta-sesudah.html", {
        ...OPSI,
        executablePath: "/tidak/ada/chromium",
      }),
    ).rejects.toThrow(/^Peramban gagal merekam/);
  });
});
