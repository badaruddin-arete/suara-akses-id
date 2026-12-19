/** Alat bantu pengujian: penulis snapshot bergaya Playwright dan pembangkit pohon acak. */

import * as fc from "fast-check";
import type { DokumenAria, MetaHalaman, NilaiAtribut, SimpulAria } from "../src/inti/ast.ts";
import { uraiSnapshot } from "../src/inti/urai.ts";

const KATA_KHUSUS = /^(true|false|null|yes|no|on|off|y|n|~)$/i;
const KENDALI = "\\u0000-\\u001f\\u007f-\\u009f";
const ADA_KENDALI = new RegExp(`[${KENDALI}]`);
const SEMUA_LOLOS = new RegExp(`[\\\\"${KENDALI}]`, "g");

/** Meniru aturan kutip YAML Playwright: kapan sebuah string harus dikutip. */
export function perluKutip(teks: string): boolean {
  return (
    teks === "" ||
    /^\s|\s$/.test(teks) ||
    ADA_KENDALI.test(teks) ||
    /^[-?:,[\]{}#&*!|>'"%@`]/.test(teks) ||
    /:\s|:$|\s#/.test(teks) ||
    KATA_KHUSUS.test(teks) ||
    /^[-+]?(\d|\.\d)/.test(teks)
  );
}

export function kutipNilai(teks: string): string {
  if (!perluKutip(teks)) {
    return teks;
  }
  const isi = teks.replace(SEMUA_LOLOS, (c) => {
    switch (c) {
      case "\\":
        return "\\\\";
      case '"':
        return '\\"';
      case "\n":
        return "\\n";
      case "\t":
        return "\\t";
      default:
        return `\\x${c.charCodeAt(0).toString(16).padStart(2, "0")}`;
    }
  });
  return `"${isi}"`;
}

export function kutipKunci(teks: string): string {
  return perluKutip(teks) ? `'${teks.replace(/'/g, "''")}'` : teks;
}

function kunci(s: SimpulAria): string {
  const bagian = [s.peran];
  if (s.nama !== null) {
    bagian.push(JSON.stringify(s.nama));
  }
  for (const [k, v] of Object.entries(s.atribut)) {
    bagian.push(v === true ? `[${k}]` : `[${k}=${v}]`);
  }
  return bagian.join(" ");
}

/** Menulis AST kembali ke teks snapshot dengan aturan kutip Playwright. */
export function tulisSnapshot(akar: readonly SimpulAria[], indent = 0): string {
  const baris: string[] = [];
  const jarak = " ".repeat(indent);
  for (const s of akar) {
    const k = kutipKunci(kunci(s));
    const sifat = Object.entries(s.properti);
    if (s.teks !== null) {
      baris.push(`${jarak}- ${k}: ${kutipNilai(s.teks)}`);
    } else if (s.anak.length > 0 || sifat.length > 0) {
      baris.push(`${jarak}- ${k}:`);
      for (const [p, v] of sifat) {
        baris.push(`${jarak}  - /${p}: ${kutipNilai(v)}`);
      }
      const anak = tulisSnapshot(s.anak, indent + 2);
      if (anak !== "") {
        baris.push(anak);
      }
    } else {
      baris.push(`${jarak}- ${k}`);
    }
  }
  return baris.join("\n");
}

/** Bentuk simpul tanpa nomor baris, untuk membandingkan isi pohon. */
export interface Bentuk {
  peran: string;
  nama: string | null;
  atribut: Record<string, NilaiAtribut>;
  teks: string | null;
  properti: Record<string, string>;
  anak: Bentuk[];
}

export function bentuk(akar: readonly SimpulAria[]): Bentuk[] {
  return akar.map((s) => ({
    peran: s.peran,
    nama: s.nama,
    atribut: { ...s.atribut },
    teks: s.teks,
    properti: { ...s.properti },
    anak: bentuk(s.anak),
  }));
}

function simpul(b: Partial<Bentuk> & { peran: string }): SimpulAria {
  return {
    peran: b.peran,
    nama: b.nama ?? null,
    atribut: b.atribut ?? {},
    teks: b.teks ?? null,
    properti: b.properti ?? {},
    anak: (b.anak ?? []).map(simpul),
    baris: 0,
  };
}

/** Dokumen dari teks snapshot; meta lengkap berbahasa Indonesia bila tidak diberikan. */
export function dok(teks: string, meta: Partial<MetaHalaman> = {}): DokumenAria {
  return uraiSnapshot(teks, {
    sumber: "uji.html",
    bahasa: "id",
    judul: "Halaman uji",
    lengkap: true,
    ...meta,
  });
}

const PERAN = [
  "link",
  "button",
  "heading",
  "img",
  "textbox",
  "list",
  "listitem",
  "navigation",
  "main",
  "cell",
  "text",
  "paragraph",
];
const ATRIBUT = ["level", "checked", "expanded", "disabled", "selected", "pressed"];

const arbNama = fc.option(fc.string({ unit: "grapheme", maxLength: 24 }), { nil: null });
const arbAtribut = fc.dictionary(
  fc.constantFrom(...ATRIBUT),
  fc.oneof(fc.constant<true>(true), fc.constantFrom("1", "2", "3", "mixed", "false")),
  { maxKeys: 2 },
);

/** Pohon SimpulAria acak yang sah menurut format snapshot. */
export const arbPohon: fc.Arbitrary<SimpulAria[]> = fc.letrec<{
  simpul: SimpulAria;
  pohon: SimpulAria[];
}>((tie) => ({
  simpul: fc
    .record({
      peran: fc.constantFrom(...PERAN),
      nama: arbNama,
      atribut: arbAtribut,
      teks: fc.option(fc.string({ unit: "grapheme", maxLength: 30 }), { nil: null }),
      url: fc.option(fc.webPath(), { nil: null }),
      anak: fc.oneof({ depthSize: "small" }, fc.constant([]), tie("pohon")),
    })
    .map((r) =>
      simpul({
        peran: r.peran,
        nama: r.nama,
        atribut: r.atribut,
        // Simpul berteks sebaris tidak boleh punya anak atau properti.
        teks: r.anak.length > 0 || r.url !== null ? null : r.teks,
        properti: r.url !== null && r.url !== "" ? { url: r.url } : {},
        anak: bentuk(r.anak),
      }),
    ),
  pohon: fc.array(tie("simpul"), { maxLength: 4 }),
})).pohon;
