import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { jalurLogis, teksSimpul, telusuri } from "../src/inti/ast.ts";
import { BATAS, GalatUrai, uraiKunci, uraiSnapshot } from "../src/inti/urai.ts";
import { arbPohon, bentuk, tulisSnapshot } from "./bantu.ts";

const campuran = readFileSync(
  new URL("./data/playwright-campuran.aria.yaml", import.meta.url),
  "utf8",
);

function galatPada(teks: string): GalatUrai {
  try {
    uraiSnapshot(teks);
  } catch (g) {
    if (g instanceof GalatUrai) {
      return g;
    }
    throw g;
  }
  throw new Error("seharusnya gagal");
}

describe("uraiSnapshot pada keluaran Playwright 1.66 yang asli", () => {
  const dokumen = uraiSnapshot(campuran);
  const semua = [...telusuri(dokumen.akar)].map((t) => t.simpul);

  it("membaca kunci berkutip tunggal beserta kutip ganda di dalam nama", () => {
    const judul = semua.find((s) => s.peran === "heading" && s.atribut["level"] === "2");
    expect(judul?.nama).toBe(`Judul: "kutip" & 'apos' #tag`);
  });

  it("membaca teks sebaris polos dan berkutip", () => {
    const paragraf = semua.filter((s) => s.peran === "paragraph").map((s) => s.teks);
    expect(paragraf).toContain("Paragraf biasa dengan: titik dua");
    expect(paragraf).toContain('Teks "kutip" saja');
  });

  it("membaca atribut tanpa nilai dan dengan nilai", () => {
    const tombol = semua.find((s) => s.peran === "button" && s.nama === "T");
    expect(tombol?.atribut).toEqual({ expanded: true, pressed: "mixed" });
  });

  it("menempelkan properti /url ke simpul induknya", () => {
    const tautan = semua.find((s) => s.peran === "link" && s.nama === "- mulai dengan strip");
    expect(tautan?.properti).toEqual({ url: "/a?x=1&y=2" });
    expect(tautan?.anak).toHaveLength(0);
  });

  it("membedakan nama yang tampak seperti angka atau boolean", () => {
    const nama = semua.filter((s) => s.peran === "link").map((s) => s.nama);
    expect(nama).toEqual(expect.arrayContaining(["123", "true", "yes", "Ünïcödé ✓ — em"]));
  });

  it("menyimpan nomor baris sumber", () => {
    const progres = semua.find((s) => s.peran === "progressbar");
    expect(progres?.baris).toBe(campuran.trimEnd().split("\n").length);
  });

  it("menghasilkan jalur logis yang terbaca", () => {
    const daftar = [...telusuri(dokumen.akar)].find((t) => t.simpul.nama === "Satu");
    expect(daftar && jalurLogis(daftar.simpul, daftar.leluhur)).toBe(
      'list > listitem > link "Satu"',
    );
  });
});

describe("metadata rekaman", () => {
  it("membaca komentar kepala sebagai metadata", () => {
    const d = uraiSnapshot(
      '# sumber: "https://contoh.go.id/"\n# bahasa: "id"\n# judul: ""\n# direkam: null\n- main',
    );
    expect(d.meta).toEqual({
      sumber: "https://contoh.go.id/",
      bahasa: "id",
      judul: "",
      direkam: null,
      lengkap: true,
    });
  });

  it("menandai metadata tidak lengkap untuk snapshot polos", () => {
    const d = uraiSnapshot("- main");
    expect(d.meta.lengkap).toBe(false);
    expect(d.meta.bahasa).toBeNull();
  });

  it("mengabaikan komentar lain dan berhenti membaca kepala di butir pertama", () => {
    const d = uraiSnapshot('# catatan bebas\n# bahasa: "en"\n- main\n# judul: "terlambat"');
    expect(d.meta.bahasa).toBe("en");
    expect(d.meta.judul).toBeNull();
  });

  it("metadata dari luar menimpa kepala berkas", () => {
    expect(uraiSnapshot('# bahasa: "en"\n- main', { bahasa: "id" }).meta.bahasa).toBe("id");
  });
});

describe("validasi dan pesan galat", () => {
  it.each([
    ["- main\n   - link", 2, "kelipatan dua"],
    ["- main\n\t- link", 2, "kelipatan dua"],
    ["main", 1, 'diawali "- "'],
    ["- main\n    - link", 2, "diharapkan 2"],
    ["- paragraph: isi\n  - link", 2, "tidak boleh punya anak"],
    ["- /url: /", 1, "di bawah simpul"],
    ["- link:\n  - /1url: x", 2, "properti tidak sah"],
    ["- 9link", 1, "peran tidak sah"],
    ['- link "a" sisa', 1, "atribut tidak sah"],
    ['- link "tanpa tutup', 1, "kutip ganda tidak ditutup"],
    ["- 'link", 1, "kutip tunggal tidak ditutup"],
    ['- link "a\\q"', 1, "\\q tidak dikenal"],
    ['- link "a\\x4"', 1, "heksadesimal"],
    ["- 'link' sisa", 1, "teks tak terduga"],
    ['- text: "a" b', 1, "setelah kutip penutup"],
  ])("menolak %j di baris %i", (teks, baris, potongan) => {
    const g = galatPada(teks);
    expect(g.baris).toBe(baris);
    expect(g.message).toContain(potongan);
  });

  it("menolak snapshot yang melebihi batas karakter", () => {
    expect(galatPada(`- main\n${" ".repeat(BATAS.karakter)}`).message).toContain("karakter");
  });

  it("menolak snapshot yang melebihi batas simpul", () => {
    const teks = "- text: a\n".repeat(BATAS.simpul + 1);
    expect(galatPada(teks).message).toContain("simpul");
  });

  it("menolak pohon yang melebihi batas kedalaman", () => {
    const baris = Array.from(
      { length: BATAS.kedalaman + 1 },
      (_, i) => `${"  ".repeat(i)}- group:`,
    );
    expect(galatPada(baris.join("\n")).message).toContain("kedalaman");
  });

  it("menerima akhir baris Windows", () => {
    expect(uraiSnapshot('- main:\r\n  - link "x"\r\n').akar[0]?.anak).toHaveLength(1);
  });

  it("menerjemahkan urutan lolos YAML", () => {
    const d = uraiSnapshot('- text: "a\\tb\\x41\\u00e9\\U0001F600\\/\\ \\0"');
    expect(d.akar[0]?.teks).toBe("a\tbAé😀/ \0");
  });

  it("menerima kunci berkutip ganda", () => {
    const d = uraiSnapshot('- "button \\"Kirim\\"": isi');
    expect(d.akar[0]).toMatchObject({ peran: "button", nama: "Kirim", teks: "isi" });
  });
});

describe("uraiKunci dan teksSimpul", () => {
  it("mengurai kunci lengkap", () => {
    expect(uraiKunci('heading "Layanan" [level=1] [active]', 1)).toEqual({
      peran: "heading",
      nama: "Layanan",
      atribut: { level: "1", active: true },
    });
  });

  it("menggabungkan nama dan teks sebaris", () => {
    const [kotak] = uraiSnapshot('- textbox "Nama": Budi').akar;
    expect(kotak && teksSimpul(kotak)).toBe("Nama Budi");
  });
});

describe("properti pengurai", () => {
  it("menulis lalu mengurai ulang pohon acak menghasilkan pohon yang sama", () => {
    fc.assert(
      fc.property(arbPohon, (pohon) => {
        const teks = tulisSnapshot(pohon);
        expect(bentuk(uraiSnapshot(teks).akar)).toEqual(bentuk(pohon));
      }),
      { numRuns: 300 },
    );
  });

  it("teks acak hanya berakhir dengan dokumen atau GalatUrai, tidak pernah galat lain", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (teks) => {
        try {
          uraiSnapshot(teks);
        } catch (g) {
          expect(g).toBeInstanceOf(GalatUrai);
        }
      }),
      { numRuns: 500 },
    );
  });
});
