/** Alat bantu pengujian CLI: lingkungan berkas dan keluaran palsu. */

import type { Lingkungan } from "../src/adapter/cli.ts";
import type { Rekaman } from "../src/inti/rekaman.ts";

export interface LingkunganUji extends Lingkungan {
  readonly keluaran: string[];
  readonly galatKeluar: string[];
  readonly berkas: Map<string, string>;
}

export function lingkunganUji(
  berkas: Record<string, string> = {},
  rekaman?: Rekaman,
): LingkunganUji {
  const peta = new Map(Object.entries(berkas));
  const keluaran: string[] = [];
  const galatKeluar: string[] = [];
  return {
    keluaran,
    galatKeluar,
    berkas: peta,
    tulis: (t) => keluaran.push(t),
    galat: (t) => galatKeluar.push(t),
    bacaBerkas: (j) => {
      const isi = peta.get(j);
      if (isi === undefined) {
        throw new Error(`ENOENT ${j}`);
      }
      return isi;
    },
    ukuranBerkas: (j) => {
      const isi = peta.get(j);
      if (isi === undefined) {
        throw new Error(`ENOENT ${j}`);
      }
      return isi.length;
    },
    tulisBerkas: (j, isi) => {
      peta.set(j, isi);
    },
    rekam: async () => {
      if (!rekaman) {
        throw new Error("peramban tidak tersedia dalam uji ini");
      }
      return rekaman;
    },
    env: {},
  };
}
