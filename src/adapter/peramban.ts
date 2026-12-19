/**
 * Adaptor Playwright: membuka halaman di Chromium tanpa tampilan, lalu
 * merekam snapshot ARIA beserta bahasa dan judul halaman.
 *
 * Peramban dijalankan dalam konteks baru tanpa penyimpanan permanen,
 * service worker diblokir, dan unduhan ditolak. Halaman diperlakukan seperti
 * kunjungan biasa satu kali.
 */

import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Browser } from "playwright";
import { chromium } from "playwright";
import type { Rekaman } from "../inti/rekaman.ts";

export interface OpsiRekam {
  /** Batas waktu memuat halaman dan merekam snapshot, dalam milidetik. */
  readonly batasWaktuMs: number;
  /** `false` untuk mematikan JavaScript halaman. */
  readonly javascript: boolean;
  /** Jalur Chromium lain; bawaan memakai Chromium milik Playwright. */
  readonly executablePath?: string;
  /** Argumen tambahan untuk Chromium. */
  readonly argumen?: readonly string[];
  /** Sumber waktu untuk cap rekaman; dapat diganti saat pengujian. */
  readonly sekarang?: () => Date;
}

export const BATAS_BERKAS_HTML = 5 * 1024 * 1024;

export class GalatRekam extends Error {
  constructor(pesan: string) {
    super(pesan);
    this.name = "GalatRekam";
  }
}

/** Mengubah sumber menjadi alamat yang dapat dibuka peramban. */
export function alamatSumber(sumber: string): string {
  if (/^https?:\/\//i.test(sumber)) {
    let url: URL;
    try {
      url = new URL(sumber);
    } catch {
      throw new GalatRekam(`Alamat tidak sah: ${sumber}`);
    }
    return url.href;
  }
  if (!/\.html?$/i.test(sumber)) {
    throw new GalatRekam("Sumber peramban harus alamat http(s) atau berkas .html.");
  }
  const jalur = resolve(sumber);
  if (!existsSync(jalur) || !statSync(jalur).isFile()) {
    throw new GalatRekam(`Berkas tidak ditemukan: ${sumber}`);
  }
  if (statSync(jalur).size > BATAS_BERKAS_HTML) {
    throw new GalatRekam(`Berkas HTML melebihi ${BATAS_BERKAS_HTML} bita.`);
  }
  return pathToFileURL(jalur).href;
}

/** Opsi peramban dari variabel lingkungan `SAI_CHROMIUM` dan `SAI_CHROMIUM_ARGS`. */
export function opsiDariLingkungan(
  env: NodeJS.ProcessEnv,
): Pick<OpsiRekam, "executablePath" | "argumen"> {
  const jalur = env["SAI_CHROMIUM"]?.trim();
  const argumen = env["SAI_CHROMIUM_ARGS"]?.trim();
  return {
    ...(jalur ? { executablePath: jalur } : {}),
    ...(argumen ? { argumen: argumen.split(/\s+/) } : {}),
  };
}

export async function rekamHalaman(sumber: string, opsi: OpsiRekam): Promise<Rekaman> {
  const alamat = alamatSumber(sumber);
  let peramban: Browser | undefined;
  try {
    peramban = await chromium.launch({
      headless: true,
      ...(opsi.executablePath ? { executablePath: opsi.executablePath } : {}),
      args: [...(opsi.argumen ?? [])],
    });
    const konteks = await peramban.newContext({
      javaScriptEnabled: opsi.javascript,
      serviceWorkers: "block",
      acceptDownloads: false,
      locale: "id-ID",
    });
    const halaman = await konteks.newPage();
    halaman.setDefaultTimeout(opsi.batasWaktuMs);
    const jawaban = await halaman.goto(alamat, { waitUntil: "load", timeout: opsi.batasWaktuMs });
    if (jawaban && jawaban.status() >= 400) {
      throw new GalatRekam(`Halaman menjawab dengan status HTTP ${jawaban.status()}.`);
    }
    const snapshot = await halaman.locator("body").ariaSnapshot({ timeout: opsi.batasWaktuMs });
    const bahasa = await halaman.evaluate(() => document.documentElement.getAttribute("lang"));
    const judul = await halaman.title();
    const waktu = (opsi.sekarang ?? (() => new Date()))();
    return {
      snapshot,
      meta: {
        sumber: /^https?:/i.test(sumber) ? halaman.url() : sumber,
        bahasa,
        judul,
        direkam: waktu.toISOString(),
        lengkap: true,
      },
    };
  } catch (galat) {
    if (galat instanceof GalatRekam) {
      throw galat;
    }
    const pesan = galat instanceof Error ? galat.message.split("\n")[0] : String(galat);
    throw new GalatRekam(`Peramban gagal merekam ${sumber}: ${pesan}`);
  } finally {
    await peramban?.close();
  }
}
