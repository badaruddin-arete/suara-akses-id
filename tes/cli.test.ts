import { describe, expect, it } from "vitest";
import { BANTUAN, jalankan } from "../src/adapter/cli.ts";
import { VERSI } from "../src/inti/laporan.ts";
import { lingkunganUji } from "./bantu-cli.ts";

const BURUK =
  '# sumber: "https://contoh.go.id/"\n# bahasa: "id"\n# judul: "Contoh"\n- main:\n  - heading "Layanan" [level=1]\n  - img\n  - heading "x" [level=3]';
const BAIK = '- main:\n  - heading "Layanan" [level=1]';
const REKAMAN = {
  snapshot: BAIK,
  meta: {
    sumber: "https://contoh.go.id/",
    bahasa: "id",
    judul: "Contoh",
    direkam: "2026-12-19T00:00:00.000Z",
    lengkap: true,
  },
};

describe("perintah dasar", () => {
  it("menampilkan bantuan dan versi", async () => {
    const l = lingkunganUji();
    expect(await jalankan([], l)).toBe(0);
    expect(await jalankan(["--versi"], l)).toBe(0);
    expect(l.keluaran).toEqual([BANTUAN, `${VERSI}\n`]);
  });

  it("menampilkan daftar aturan", async () => {
    const l = lingkunganUji();
    expect(await jalankan(["aturan"], l)).toBe(0);
    expect(l.keluaran.join("")).toContain("SA104  kritis  gagal   1.3.1 (A), 3.3.2 (A), 4.1.2 (A)");
  });
});

describe("periksa", () => {
  it("memeriksa snapshot berkas dan keluar 1 bila ada temuan kritis", async () => {
    const l = lingkunganUji({ "buruk.aria.yaml": BURUK });
    expect(await jalankan(["periksa", "buruk.aria.yaml", "--narasi"], l)).toBe(1);
    const teks = l.keluaran.join("");
    expect(teks).toContain("Sumber   : https://contoh.go.id/");
    expect(teks).toContain("Narasi pembaca layar");
  });

  it("memakai jalur berkas sebagai sumber bila snapshot tidak punya kepala", async () => {
    const l = lingkunganUji({ "baik.yaml": BAIK });
    expect(await jalankan(["periksa", "baik.yaml"], l)).toBe(0);
    expect(l.keluaran.join("")).toContain("Sumber   : baik.yaml");
  });

  it("menghormati --gagal-pada", async () => {
    const l = lingkunganUji({ "buruk.aria.yaml": BURUK });
    expect(await jalankan(["periksa", "buruk.aria.yaml", "--gagal-pada", "tidak"], l)).toBe(0);
  });

  it("menulis SARIF ke berkas", async () => {
    const l = lingkunganUji({ "buruk.aria.yaml": BURUK });
    expect(
      await jalankan(
        ["periksa", "buruk.aria.yaml", "--format", "sarif", "--keluar", "hasil.sarif"],
        l,
      ),
    ).toBe(1);
    expect(JSON.parse(l.berkas.get("hasil.sarif") ?? "{}").version).toBe("2.1.0");
    expect(l.galatKeluar).toEqual(["Ditulis ke hasil.sarif\n"]);
  });

  it("memakai peramban untuk alamat http dan berkas HTML", async () => {
    const l = lingkunganUji({}, REKAMAN);
    expect(await jalankan(["periksa", "https://contoh.go.id/", "--format", "md"], l)).toBe(0);
    expect(await jalankan(["narasi", "halaman.html"], l)).toBe(0);
    expect(l.keluaran[1]).toBe("1   Konten utama\n2     Judul tingkat 1, Layanan\n");
  });
});

describe("rekam", () => {
  it("menulis berkas rekaman berkepala metadata", async () => {
    const l = lingkunganUji({}, REKAMAN);
    expect(await jalankan(["rekam", "https://contoh.go.id/", "--keluar", "c.aria.yaml"], l)).toBe(
      0,
    );
    expect(l.berkas.get("c.aria.yaml")).toMatch(/^# sumber: "https:\/\/contoh\.go\.id\/"\n/);
  });
});

describe("galat pemakaian", () => {
  it.each([
    [["hapus", "x"], "Perintah tidak dikenal"],
    [["periksa"], "tepat satu sumber"],
    [["periksa", "a", "b"], "tepat satu sumber"],
    [["periksa", "a.yaml", "--format", "pdf"], "Format tidak dikenal"],
    [["periksa", "a.yaml", "--gagal-pada", "ringan"], "--gagal-pada tidak dikenal"],
    [["periksa", "a.yaml", "--batas-waktu", "5"], "--batas-waktu"],
    [["rekam", "a.yaml", "--keluar", "b"], "rekam membutuhkan alamat"],
    [["rekam", "https://contoh.go.id/"], "--keluar"],
    [["periksa", "tidak-ada.yaml"], "Berkas tidak ditemukan"],
    [["--tidak-dikenal"], "Unknown option"],
  ])("%j → kode 2", async (argv, pesan) => {
    const l = lingkunganUji();
    expect(await jalankan(argv, l)).toBe(2);
    expect(l.galatKeluar.join("")).toContain(pesan);
  });

  it("melaporkan galat urai dengan nomor baris tanpa saran bantuan", async () => {
    const l = lingkunganUji({ "rusak.yaml": "- main\n   - img" });
    expect(await jalankan(["periksa", "rusak.yaml"], l)).toBe(2);
    expect(l.galatKeluar).toEqual([
      "suara-akses-id: Baris 2: indentasi harus kelipatan dua spasi\n",
    ]);
  });

  it("menolak berkas snapshot yang terlalu besar", async () => {
    const l = { ...lingkunganUji(), ukuranBerkas: () => 10_000_000 };
    expect(await jalankan(["periksa", "besar.yaml"], l)).toBe(2);
  });

  it("melaporkan kegagalan peramban", async () => {
    const l = lingkunganUji();
    expect(
      await jalankan(
        ["periksa", "https://contoh.go.id/", "--batas-waktu", "5000", "--tanpa-js"],
        l,
      ),
    ).toBe(2);
    expect(l.galatKeluar.join("")).toContain("peramban tidak tersedia");
  });
});

describe("lingkungan Node dan titik masuk", () => {
  it("membaca, mengukur, dan menulis berkas sungguhan", async () => {
    const { mkdtempSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { LINGKUNGAN_NODE } = await import("../src/adapter/cli.ts");
    const berkas = join(mkdtempSync(join(tmpdir(), "sai-")), "a.txt");
    LINGKUNGAN_NODE.tulisBerkas(berkas, "isi");
    expect(LINGKUNGAN_NODE.bacaBerkas(berkas)).toBe("isi");
    expect(LINGKUNGAN_NODE.ukuranBerkas(berkas)).toBe(3);
  });

  it("dapat dijalankan langsung dengan Node", async () => {
    const { execFileSync } = await import("node:child_process");
    const keluar = execFileSync(process.execPath, ["src/adapter/cli.ts", "--versi"], {
      encoding: "utf8",
    });
    expect(keluar).toBe(`${VERSI}\n`);
  });
});
