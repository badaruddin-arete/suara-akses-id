/** Situs statis: memeriksa snapshot contoh atau tempelan, lalu menampilkan dan membacakan narasinya. */

import sebelum from "../data/contoh/akta-sebelum.aria.yaml";
import sesudah from "../data/contoh/akta-sesudah.aria.yaml";
import type { DokumenAria } from "../src/inti/ast.ts";
import {
  type HasilPemeriksaan,
  periksa,
  type Temuan,
  type TingkatTemuan,
  URUTAN_TINGKAT,
} from "../src/inti/aturan.ts";
import { ringkas } from "../src/inti/laporan.ts";
import { type BarisNarasi, narasikan } from "../src/inti/narasi.ts";
import { GalatUrai, uraiSnapshot } from "../src/inti/urai.ts";
import { KRITERIA, tautanKriteria } from "../src/inti/wcag.ts";

const BATAS_TEMPEL = 1024 * 1024;
const CONTOH: Readonly<Record<string, string>> = { sebelum, sesudah };
const JUDUL_TINGKAT: Readonly<Record<TingkatTemuan, string>> = {
  kritis: "Kritis: menghalangi pengguna",
  serius: "Serius: menyulitkan pengguna",
  saran: "Saran: perlu ditinjau",
};

function el<T extends HTMLElement>(id: string): T {
  const elemen = document.getElementById(id);
  if (!elemen) {
    throw new Error(`Elemen #${id} tidak ditemukan`);
  }
  return elemen as T;
}

function buat<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  teks?: string,
  kelas?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (teks !== undefined) {
    e.textContent = teks;
  }
  if (kelas) {
    e.className = kelas;
  }
  return e;
}

let narasiAktif: BarisNarasi[] = [];

function tampilkanRingkasan(dok: DokumenAria, hasil: HasilPemeriksaan): void {
  const r = ringkas(hasil);
  el("sumber-halaman").textContent =
    `Sumber: ${dok.meta.sumber ?? "snapshot tempelan"}, ${r.jumlahSimpul} simpul diperiksa.`;
  for (const t of URUTAN_TINGKAT) {
    el(`jumlah-${t}`).textContent = String(r.perTingkat[t]);
  }
  const gagal = el("kriteria-gagal");
  gagal.replaceChildren();
  if (r.kriteriaGagal.length === 0) {
    gagal.textContent = "Tidak ada kegagalan WCAG yang terdeteksi otomatis.";
  } else {
    gagal.append("WCAG 2.2 gagal: ");
    r.kriteriaGagal.forEach((k, i) => {
      const a = buat("a", `${k} ${KRITERIA[k].judul}`);
      a.href = tautanKriteria(k);
      gagal.append(...(i > 0 ? [", ", a] : [a]));
    });
  }
  if (r.dilewati.length > 0) {
    gagal.append(
      ` Aturan ${r.dilewati.join(" dan ")} dilewati karena bahasa dan judul halaman tidak terekam.`,
    );
  }
}

function tampilkanNarasi(narasi: BarisNarasi[]): void {
  const daftar = el<HTMLOListElement>("daftar-narasi");
  daftar.replaceChildren(
    ...narasi.map((b) => {
      const li = buat("li");
      const teks = buat("span", b.teks, "teks");
      teks.style.setProperty("--dalam", String(Math.min(b.kedalaman, 6)));
      li.append(teks);
      if (b.masalah !== null) {
        li.dataset["tingkat"] = b.masalah;
        li.append(buat("span", b.masalah, "tanda"));
      }
      return li;
    }),
  );
}

function kartuTemuan(t: Temuan): HTMLLIElement {
  const li = buat("li");
  li.style.setProperty("--tingkat", `var(--${t.tingkat})`);
  const judul = buat("strong", `${t.aturan} ${t.judul}`);
  const kriteria = buat("p");
  kriteria.append("WCAG 2.2: ");
  t.kriteria.forEach((k, i) => {
    const a = buat("a", `${k} ${KRITERIA[k].judul} (${KRITERIA[k].tingkat})`);
    a.href = tautanKriteria(k);
    kriteria.append(...(i > 0 ? [", ", a] : [a]));
  });
  const lokasi = buat(
    "p",
    t.baris === null ? "Tingkat halaman" : `Baris ${t.baris} snapshot: ${t.jalur ?? ""}`,
    "lokasi",
  );
  li.append(judul, buat("p", t.pesan), buat("p", `Perbaikan: ${t.saran}`), kriteria, lokasi);
  return li;
}

function tampilkanTemuan(hasil: HasilPemeriksaan): void {
  const wadah = el("daftar-temuan");
  if (hasil.temuan.length === 0) {
    wadah.replaceChildren(
      buat(
        "p",
        "Tidak ada temuan otomatis. Lanjutkan dengan uji pembaca layar dan uji bersama pengguna penyandang disabilitas, karena sebagian besar kriteria WCAG perlu dinilai manusia.",
        "kosong",
      ),
    );
    return;
  }
  wadah.replaceChildren(
    ...URUTAN_TINGKAT.filter((t) => hasil.temuan.some((x) => x.tingkat === t)).map((t) => {
      const bagian = buat("section", undefined, "kelompok");
      const ul = buat("ul", undefined, "butir-temuan");
      ul.append(...hasil.temuan.filter((x) => x.tingkat === t).map(kartuTemuan));
      bagian.append(buat("h3", JUDUL_TINGKAT[t]), ul);
      return bagian;
    }),
  );
}

function tampilkanGalat(pesan: string | null): void {
  const galat = el("galat");
  galat.hidden = pesan === null;
  galat.textContent = pesan ?? "";
}

function muat(teks: string): void {
  hentikan();
  if (teks.length > BATAS_TEMPEL) {
    tampilkanGalat("Snapshot melebihi 1 MiB. Rekam satu halaman saja.");
    return;
  }
  let dok: DokumenAria;
  try {
    dok = uraiSnapshot(teks);
  } catch (galat) {
    tampilkanGalat(
      galat instanceof GalatUrai ? `Snapshot tidak dapat diurai. ${galat.message}` : String(galat),
    );
    return;
  }
  tampilkanGalat(null);
  const hasil = periksa(dok);
  narasiAktif = narasikan(dok, hasil.temuan);
  tampilkanRingkasan(dok, hasil);
  tampilkanNarasi(narasiAktif);
  tampilkanTemuan(hasil);
}

function sorot(indeks: number | null): void {
  const butir = el("daftar-narasi").children;
  for (let i = 0; i < butir.length; i += 1) {
    const li = butir[i];
    if (li instanceof HTMLElement) {
      if (i === indeks) {
        li.setAttribute("aria-current", "true");
        const halus = window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
        li.scrollIntoView({ block: "nearest", behavior: halus ? "smooth" : "auto" });
      } else {
        li.removeAttribute("aria-current");
      }
    }
  }
}

function aturTombol(membaca: boolean): void {
  el<HTMLButtonElement>("tombol-dengar").disabled = membaca;
  el<HTMLButtonElement>("tombol-henti").disabled = !membaca;
}

function hentikan(): void {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  sorot(null);
  aturTombol(false);
}

function dengarkan(): void {
  const status = el("status-suara");
  if (!("speechSynthesis" in window)) {
    status.textContent =
      "Peramban ini tidak menyediakan sintesis suara. Transkrip tetap dapat dibaca.";
    return;
  }
  const sintesis = window.speechSynthesis;
  sintesis.cancel();
  const suara = sintesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("id"));
  status.textContent = suara
    ? `Dibacakan dengan suara ${suara.name}.`
    : "Peramban ini tidak punya suara bahasa Indonesia, sehingga transkrip dibacakan dengan suara bawaan.";
  aturTombol(true);
  narasiAktif.forEach((b, i) => {
    const ucap = new SpeechSynthesisUtterance(b.teks);
    ucap.lang = "id-ID";
    if (suara) {
      ucap.voice = suara;
    }
    ucap.onstart = () => sorot(i);
    if (i === narasiAktif.length - 1) {
      ucap.onend = () => hentikan();
    }
    sintesis.speak(ucap);
  });
}

function pilih(nilai: string): void {
  const tempel = nilai === "tempel";
  el("panel-tempel").hidden = !tempel;
  const contoh = CONTOH[nilai];
  if (contoh !== undefined) {
    muat(contoh);
  }
}

function mulai(): void {
  for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="sumber"]')) {
    radio.addEventListener("change", () => pilih(radio.value));
  }
  el("tombol-periksa").addEventListener("click", () =>
    muat(el<HTMLTextAreaElement>("snapshot").value),
  );
  el("tombol-dengar").addEventListener("click", dengarkan);
  el("tombol-henti").addEventListener("click", hentikan);
  pilih(
    document.querySelector<HTMLInputElement>('input[name="sumber"]:checked')?.value ?? "sebelum",
  );
}

mulai();
