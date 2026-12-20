# suara-akses-id

[![CI](https://github.com/badaruddin-arete/suara-akses-id/actions/workflows/ci.yml/badge.svg)](https://github.com/badaruddin-arete/suara-akses-id/actions/workflows/ci.yml)
[![Pages](https://github.com/badaruddin-arete/suara-akses-id/actions/workflows/pages.yml/badge.svg)](https://github.com/badaruddin-arete/suara-akses-id/actions/workflows/pages.yml)
[![codecov](https://codecov.io/gh/badaruddin-arete/suara-akses-id/graph/badge.svg)](https://codecov.io/gh/badaruddin-arete/suara-akses-id)
[![Kode: Apache-2.0](https://img.shields.io/badge/kode-Apache--2.0-blue.svg)](LICENSE)
[![Konten: CC BY 4.0](https://img.shields.io/badge/konten-CC%20BY%204.0-lightgrey.svg)](LICENSE-CONTENT)
[![TypeScript + Playwright](https://img.shields.io/badge/TypeScript-Playwright%201.66-3178C6.svg?logo=typescript&logoColor=white)](package.json)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25438061.svg)](https://doi.org/10.5281/zenodo.25438061)
[![Notion: pelacak riset](https://img.shields.io/badge/Notion-pelacak%20riset-000000?logo=notion&logoColor=white)](https://salt-pisces-192.notion.site/43b95901f671813ab5a5e4ee49f6d408)

Pemeriksa aksesibilitas untuk situs layanan publik yang membaca halaman dari sisi pengguna pembaca layar. `suara-akses-id` merekam pohon aksesibilitas halaman dengan Playwright, memeriksanya dengan lima belas aturan yang berpeta ke WCAG 2.2, lalu membacakannya sebagai narasi berbahasa Indonesia. Tombol tanpa nama tidak hanya tercatat sebagai galat; ia terdengar sebagai "Tombol tanpa nama", seperti yang didengar pengguna pembaca layar.

![Transkrip pembaca layar untuk halaman layanan akta fiktif sebelum perbaikan, dengan baris bermasalah ditandai kritis, serius, atau saran](docs/transkrip-contoh.png)

Versi peramban terbit di [GitHub Pages](https://badaruddin-arete.github.io/suara-akses-id/): transkrip, temuan, dan pembacaan dengan suara peramban untuk halaman contoh maupun snapshot yang Anda tempel. Snapshot diperiksa di peramban Anda dan tidak dikirim ke mana pun.

> [!NOTE]
> Pemeriksaan otomatis hanya menjangkau sebagian kriteria WCAG. Halaman tanpa temuan **belum tentu aksesibel**. Gunakan alat ini untuk menangkap hambatan yang dapat dipastikan secara mesin, lalu lanjutkan dengan uji pembaca layar dan uji bersama pengguna penyandang disabilitas. Seluruh halaman contoh di repositori ini fiktif.

## Masalah

Bagi pengguna pembaca layar, halaman web adalah urutan pengumuman: "Judul tingkat 1, Layanan Akta Kelahiran", "Tautan, Unduh formulir", "Kolom isian, NIK". Ketika gambar tidak punya teks alternatif, tombol ikon tidak punya nama, atau kolom isian tidak terhubung dengan labelnya, pengumuman itu berubah menjadi "Gambar", "Tombol", "Kolom isian" tanpa keterangan. Studi buku harian terhadap 100 pengguna tunanetra (Lazar dkk., 2007) menempatkan formulir tanpa label, gambar tanpa teks alternatif, dan tautan yang menyesatkan di antara penyebab frustrasi teratas, dengan rata-rata 30,4 persen waktu daring hilang karena hambatan semacam itu.

Situs layanan publik menanggung risiko yang lebih besar karena warga tidak punya pilihan lain untuk mengurus akta, izin, atau bantuan. Evaluasi situs pemerintah di berbagai negara menunjukkan kepatuhan WCAG yang rendah meskipun kerangka hukumnya sudah ada (Paul, 2022; Jordanoski & Meyerhoff Nielsen, 2023). Di Indonesia, Pasal 24 huruf b UU Nomor 8 Tahun 2016 tentang Penyandang Disabilitas menjamin hak mendapatkan informasi dan berkomunikasi melalui media yang mudah diakses.

Pengembang yang tidak memakai pembaca layar sehari-hari sulit membayangkan pengalaman itu dari daftar galat. `suara-akses-id` memperdengarkannya.

## Cara kerja

```mermaid
flowchart LR
    U["Alamat https<br/>atau berkas .html"] --> P["Playwright + Chromium<br/>tanpa tampilan"]
    P --> S["Snapshot ARIA<br/>+ bahasa dan judul"]
    S --> R[("Rekaman<br/>.aria.yaml")]
    R --> A["Pengurai AST<br/>buatan sendiri"]
    S --> A
    A --> T["15 aturan<br/>berpeta WCAG 2.2"]
    A --> N["Narasi pembaca<br/>layar Indonesia"]
    T --> L["Laporan teks, Markdown,<br/>JSON, SARIF 2.1.0"]
    N --> L
    T --> W["Situs: transkrip<br/>+ suara peramban"]
    N --> W
```

1. **Rekam.** Playwright membuka halaman di Chromium dalam konteks baru dan membaca pohon aksesibilitas lewat `locator.ariaSnapshot()`, beserta atribut `lang` dan isi `<title>`. Rekaman dapat disimpan sebagai berkas `.aria.yaml` untuk diperiksa ulang tanpa peramban.
2. **Urai.** Pengurai di `src/inti/urai.ts` mengubah snapshot menjadi pohon sintaksis abstrak: peran, nama yang dapat diakses, atribut status, teks sebaris, properti seperti `/url`, dan nomor baris sumber. Baris yang menyimpang ditolak dengan nomor barisnya.
3. **Periksa.** Lima belas aturan berjalan atas pohon itu. Aturan berjenis _gagal_ menandai kegagalan WCAG yang dapat dipastikan mesin; aturan berjenis _tinjau_ menandai pola yang sering bermasalah tetapi tetap perlu penilaian manusia.
4. **Bacakan.** Setiap simpul diumumkan dengan peran, nama, dan statusnya dalam bahasa Indonesia. Baris yang terkait temuan ditandai dengan tingkat terberatnya.

| Komponen                  | Isi                                                                                          |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| `src/inti/`               | Inti murni tanpa I/O: AST, pengurai snapshot, aturan, katalog WCAG, narasi, laporan          |
| `src/adapter/peramban.ts` | Perekaman halaman dengan Playwright dan Chromium                                             |
| `src/adapter/cli.ts`      | Antarmuka baris perintah `sai`                                                               |
| `situs/`                  | Situs GitHub Pages: transkrip, temuan, dan pembacaan dengan suara peramban                   |
| `data/contoh/`            | Halaman layanan akta Kota Arunika (fiktif) sebelum dan sesudah perbaikan, beserta rekamannya |
| `tes/`                    | 162 uji unit, uji properti fast-check, dan uji integrasi dengan Chromium sungguhan           |

## Mulai cepat

Membutuhkan Node.js 22.18 atau lebih baru.

```bash
git clone https://github.com/badaruddin-arete/suara-akses-id.git
cd suara-akses-id
npm ci
npx playwright install chromium
npm run sai -- periksa data/contoh/akta-sebelum.html --narasi
```

Potongan keluaran:

```text
suara-akses-id 1.0.0 · laporan pemeriksaan
Sumber   : data/contoh/akta-sebelum.html
Simpul   : 39
Temuan   : 15 (3 kritis, 5 serius, 7 saran)
WCAG gagal: 1.1.1, 1.3.1, 2.4.2, 3.1.1, 3.3.2, 4.1.2

KRITIS SA101 Gambar tanpa teks alternatif [WCAG 1.1.1] · baris 2
       banner > img
       Pembaca layar hanya mengumumkan “gambar” tanpa keterangan apa pun.
       Saran: Isi atribut alt dengan fungsi gambar, misalnya alt="Bagan alur pengajuan akta". Gambar hiasan diberi alt="".
```

### Perintah

| Perintah                                        | Fungsi                                                       |
| ----------------------------------------------- | ------------------------------------------------------------ |
| `sai periksa <sumber>`                          | Memeriksa halaman dan menulis laporan                        |
| `sai narasi <sumber>`                           | Menulis narasi pembaca layar saja                            |
| `sai rekam <sumber> --keluar halaman.aria.yaml` | Merekam snapshot ARIA beserta bahasa, judul, dan waktu rekam |
| `sai aturan`                                    | Menampilkan lima belas aturan beserta kriteria WCAG-nya      |

Sumber dapat berupa alamat `https://`, berkas `.html` lokal, atau rekaman `.aria.yaml`. Rekaman diperiksa tanpa membuka peramban, sehingga cocok untuk arsip audit dan uji regresi.

| Opsi                             | Bawaan   | Keterangan                                                                               |
| -------------------------------- | -------- | ---------------------------------------------------------------------------------------- |
| `--format teks\|md\|json\|sarif` | `teks`   | SARIF 2.1.0 dapat diunggah ke GitHub code scanning                                       |
| `--keluar <berkas>`              | layar    | Menulis laporan ke berkas                                                                |
| `--narasi`                       | mati     | Menyertakan narasi pada laporan teks atau JSON                                           |
| `--gagal-pada <tingkat>`         | `kritis` | Kode keluar 1 bila ada temuan pada tingkat ini atau lebih berat; `tidak` untuk mematikan |
| `--batas-waktu <ms>`             | `30000`  | Batas waktu memuat halaman                                                               |
| `--tanpa-js`                     | mati     | Mematikan JavaScript halaman                                                             |

Dengan `--gagal-pada`, `sai` dapat dijadikan gerbang di CI: halaman yang memunculkan temuan kritis menggagalkan _pipeline_ sebelum diterbitkan.

## Aturan

| ID    | Tingkat | Jenis  | WCAG 2.2            | Yang diperiksa                                              |
| ----- | ------- | ------ | ------------------- | ----------------------------------------------------------- |
| SA101 | kritis  | gagal  | 1.1.1               | Gambar tanpa teks alternatif                                |
| SA102 | kritis  | gagal  | 4.1.2               | Tombol tanpa nama                                           |
| SA103 | kritis  | gagal  | 2.4.4, 4.1.2        | Tautan tanpa nama                                           |
| SA104 | kritis  | gagal  | 1.3.1, 3.3.2, 4.1.2 | Kolom isian, kotak centang, atau pilihan tanpa label        |
| SA105 | serius  | gagal  | 3.1.1               | Atribut `lang` tidak ada atau tidak sah                     |
| SA106 | serius  | gagal  | 2.4.2               | Judul halaman kosong                                        |
| SA107 | serius  | tinjau | 1.3.1               | Tabel data tanpa judul kolom atau baris                     |
| SA108 | saran   | tinjau | 1.3.1               | Tingkat judul melompat, misalnya h2 langsung ke h4          |
| SA109 | saran   | tinjau | 2.4.6               | Tidak ada judul tingkat 1                                   |
| SA110 | saran   | tinjau | 2.4.1               | Tidak ada penanda konten utama (`main`)                     |
| SA111 | saran   | tinjau | 2.4.4               | Teks tautan seperti "klik di sini" atau "selengkapnya"      |
| SA112 | saran   | tinjau | 2.4.4               | Teks tautan sama untuk tujuan berbeda                       |
| SA113 | saran   | tinjau | 1.3.1               | Penanda wilayah sejenis tanpa label unik                    |
| SA114 | serius  | tinjau | 1.1.1               | Teks alternatif berupa nama berkas, misalnya `IMG_2031.jpg` |
| SA115 | serius  | tinjau | 1.3.1, 2.4.6        | Elemen judul kosong                                         |

SA105 dan SA106 membutuhkan bahasa dan judul halaman dari peramban. Untuk snapshot polos tanpa kepala metadata, kedua aturan itu dilewati dan laporan menyebutkannya.

## Arsitektur

```mermaid
flowchart TB
    subgraph adapter["src/adapter (I/O)"]
        CLI["cli.ts<br/>parseArgs, kode keluar"]
        PR["peramban.ts<br/>Playwright, Chromium"]
    end
    subgraph inti["src/inti (murni, tanpa I/O)"]
        U["urai.ts<br/>snapshot → AST"]
        AST["ast.ts<br/>SimpulAria, telusuri"]
        AT["aturan.ts<br/>SA101–SA115"]
        W["wcag.ts<br/>kriteria 2.2"]
        N["narasi.ts<br/>pengumuman"]
        L["laporan.ts<br/>teks, md, json, sarif"]
        RK["rekaman.ts<br/>kepala metadata"]
    end
    SITUS["situs/app.ts<br/>DOM + speechSynthesis"]
    CLI --> PR
    CLI --> U
    CLI --> L
    PR --> RK
    U --> AST
    AT --> AST
    AT --> W
    N --> AT
    L --> AT
    L --> N
    SITUS --> U
    SITUS --> AT
    SITUS --> N
```

Inti tidak menyentuh berkas, jaringan, waktu sistem, atau DOM, sehingga situs dan CLI memakai kode yang sama persis. Rincian keputusan desain ada di [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md); dasar ilmiah dan batas metode ada di [docs/METODOLOGI.md](docs/METODOLOGI.md).

### Dokumentasi riset dan catatan desain

Matriks literatur, keputusan desain, dan hasil pengujian dirangkum di [halaman pelacak Notion](https://salt-pisces-192.notion.site/43b95901f671813ab5a5e4ee49f6d408).

## Landasan ilmiah

| No. | Rujukan                                                                                                                                                                                                                                                                                                | Peran di repositori                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| L1  | Lazar, J., Allen, A., Kleinman, J., & Malarkey, C. (2007). What frustrates screen reader users on the web: A study of 100 blind users. _IJHCI_, 22(3), 247–269. [doi:10.1080/10447310709336964](https://doi.org/10.1080/10447310709336964)                                                             | Prioritas aturan kritis: formulir tanpa label, gambar tanpa alt, tautan |
| L2  | Mateus, D. A., Silva, C. A., De Oliveira, A. F. B. A., Costa, H., & Freire, A. P. (2021). A systematic mapping of accessibility problems encountered on websites and mobile apps. _Journal on Interactive Systems_, 12(1), 145–171. [doi:10.5753/jis.2021.1778](https://doi.org/10.5753/jis.2021.1778) | Batas uji otomatis; dasar pemisahan jenis _gagal_ dan _tinjau_          |
| L3  | Fischer, T., Lundell, B., & Gamalielsson, J. (2025). Coverage of web accessibility guidelines provided by automated checking tools. _Universal Access in the Information Society_, 24(4), 3615–3637. [doi:10.1007/s10209-025-01263-x](https://doi.org/10.1007/s10209-025-01263-x)                      | Cakupan alat pada situs sektor publik; laporan menyebut batas cakupan   |
| L4  | Paul, S. (2022). Accessibility analysis using WCAG 2.1: Evidence from Indian e-government websites. _Universal Access in the Information Society_, 22(2), 663–669. [doi:10.1007/s10209-021-00861-9](https://doi.org/10.1007/s10209-021-00861-9)                                                        | Pola kegagalan Level A di situs pemerintah                              |
| L5  | Jordanoski, Z., & Meyerhoff Nielsen, M. (2023). The challenge of web accessibility: An evaluation of selected government websites and service portals of high, middle and low-income countries. _ICEGOV '23_, 101–110. [doi:10.1145/3614321.3614343](https://doi.org/10.1145/3614321.3614343)          | Konteks lintas negara: regulasi ada, kepatuhan tetap rendah             |

## Pengujian

| Pemeriksaan                                | Alat                                                 | Hasil v1.0                |
| ------------------------------------------ | ---------------------------------------------------- | ------------------------- |
| Lint dan format                            | Biome 2.6 (`biome ci`)                               | Nol temuan                |
| Tipe                                       | TypeScript 7 `strict` + `exactOptionalPropertyTypes` | Nol galat                 |
| Uji unit, properti, dan integrasi Chromium | Vitest 5, fast-check 5, Playwright 1.66              | 162 lulus                 |
| Cakupan `src/`                             | `@vitest/coverage-v8`, gerbang 85%                   | Baris 99,3%, cabang 95,5% |
| Uji makan sendiri                          | `sai` memeriksa situs proyek ini                     | Nol temuan                |
| CI                                         | Ubuntu, Windows, macOS · Node.js 22                  | Lulus di ketiga sistem    |

Uji properti memastikan bahwa menulis lalu mengurai ulang pohon acak menghasilkan pohon yang sama, bahwa teks acak hanya berakhir dengan dokumen atau `GalatUrai`, bahwa memberi nama pada setiap simpul menghapus semua temuan kritis, dan bahwa narasi tidak pernah lebih panjang daripada jumlah simpul. Uji integrasi merekam ulang halaman contoh dengan Chromium dan memastikan hasilnya sama persis dengan rekaman yang tersimpan.

```bash
npm run cek        # lint, tipe, dan uji dengan cakupan
npm run situs      # membangun situs ke situs-dist/
npm run contoh     # merekam ulang halaman contoh
```

## Keamanan dan privasi

Peramban dijalankan dalam konteks baru tanpa penyimpanan permanen, _service worker_ diblokir, dan unduhan ditolak. Halaman diperlakukan sebagai satu kunjungan biasa; `sai` tidak merayapi situs dan tidak mengirim formulir. Situs GitHub Pages memeriksa snapshot di peramban pengguna tanpa permintaan jaringan, dengan _Content Security Policy_ `default-src 'none'` dan teks yang selalu disisipkan melalui `textContent`. Ukuran masukan dibatasi (2 juta karakter, 50.000 simpul, kedalaman 200 tingkat untuk snapshot; 5 MiB untuk berkas HTML; 1 MiB untuk tempelan di situs). Model ancaman lengkap ada di [SECURITY.md](SECURITY.md).

## Batasan Teknis v1.0 & Peta Jalan v1.1

**Batasan v1.0**

- Snapshot ARIA tidak memuat warna, ukuran, atau posisi, sehingga kontras, ukuran target sentuh, dan urutan fokus tidak diperiksa.
- Nama yang berasal dari atribut `placeholder` diperlakukan sebagai label; padahal placeholder hilang saat pengguna mengetik.
- Narasi meniru urutan baca mode jelajah secara umum, bukan rekaman NVDA, JAWS, atau TalkBack.
- Satu perintah memeriksa satu halaman; perayapan seluruh situs belum tersedia.
- Isi `iframe` tidak ikut diperiksa.

**Peta jalan v1.1**

- Pemeriksaan kontras dan ukuran target dengan data gaya dari Chromium.
- Deteksi label yang hanya berasal dari `placeholder`.
- Pemeriksaan daftar halaman dari peta situs dengan laporan gabungan.
- Profil narasi yang meniru kebiasaan pembaca layar tertentu.

## Sitasi

Metadata sitasi tersedia di [CITATION.cff](CITATION.cff) dan [codemeta.json](codemeta.json). Penulis: M. Badaruddin ([ORCID 0009-0003-4546-5522](https://orcid.org/0009-0003-4546-5522)).

DOI Zenodo untuk seluruh versi: [10.5281/zenodo.25438061](https://doi.org/10.5281/zenodo.25438061). DOI arsip versi 1.0.0: [10.5281/zenodo.25438062](https://doi.org/10.5281/zenodo.25438062). Tombol **Cite this repository** di GitHub memakai metadata yang sama.

## Lisensi

Repositori ini memakai lisensi ganda.

| Bagian                                                                                                                              | Lisensi               | Berkas                                        |
| ----------------------------------------------------------------------------------------------------------------------------------- | --------------------- | --------------------------------------------- |
| Kode sumber (`src/`, `situs/app.ts`, `situs/gaya.css`, `alat/`, `tes/`), konfigurasi proyek, alur kerja `.github/`, metadata sitasi | Apache-2.0            | [LICENSE](LICENSE), [NOTICE](NOTICE)          |
| Dokumentasi (`README.md`, `docs/`), halaman contoh dan rekamannya (`data/`), diagram, dan teks penjelasan di situs                  | CC BY 4.0             | [LICENSE-CONTENT](LICENSE-CONTENT)            |
| Playwright, huruf Atkinson Hyperlegible (SIL OFL 1.1), dan perkakas pengembangan                                                    | Lisensi masing-masing | Tidak didistribusikan ulang di repositori ini |

Copyright 2026 M. Badaruddin.
