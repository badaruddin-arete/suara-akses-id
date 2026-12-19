/** Berkas rekaman: snapshot ARIA ditambah metadata halaman sebagai komentar YAML. */

import type { MetaHalaman } from "./ast.ts";

export interface Rekaman {
  readonly snapshot: string;
  readonly meta: MetaHalaman;
}

function nilaiMeta(nilai: string | null): string {
  return nilai === null ? "null" : JSON.stringify(nilai);
}

/**
 * Menulis rekaman dalam format `.aria.yaml`: komentar metadata di atas,
 * snapshot ARIA apa adanya di bawah. Berkas tetap YAML yang sah dan dapat
 * diurai ulang oleh `uraiSnapshot` tanpa peramban.
 */
export function tulisRekaman(r: Rekaman): string {
  const kepala = [
    `# sumber: ${nilaiMeta(r.meta.sumber)}`,
    `# bahasa: ${nilaiMeta(r.meta.bahasa)}`,
    `# judul: ${nilaiMeta(r.meta.judul)}`,
    `# direkam: ${nilaiMeta(r.meta.direkam)}`,
  ];
  const isi = r.snapshot.endsWith("\n") ? r.snapshot : `${r.snapshot}\n`;
  return `${kepala.join("\n")}\n${isi}`;
}
