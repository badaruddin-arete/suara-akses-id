# Arsitektur

## Prinsip

- **Inti murni.** Modul `src/inti/` hanya berisi fungsi atas data. Berkas, jaringan, waktu sistem, dan DOM berada di adaptor (`src/adapter/`) atau situs (`situs/`). Karena itu CLI dan situs memeriksa halaman dengan kode yang sama persis.
- **Rekaman sebagai bukti.** Berkas `.aria.yaml` memuat snapshot apa adanya ditambah kepala metadata berupa komentar YAML. Rekaman dapat diarsipkan bersama laporan audit dan diperiksa ulang kapan pun tanpa peramban.
- **Galat dengan nomor baris.** Pengurai ditulis sendiri agar setiap penyimpangan format dilaporkan dengan nomor barisnya, dan agar ukuran masukan dibatasi sebelum memori habis.
- **Jujur tentang cakupan.** Setiap laporan menyebut aturan yang dilewati dan diakhiri catatan bahwa pemeriksaan otomatis hanya mencakup sebagian WCAG.

## Modul

| Modul                     | Tanggung jawab                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `src/inti/ast.ts`         | Tipe `SimpulAria`, `DokumenAria`, `MetaHalaman`; penelusuran urutan baca; jalur logis                      |
| `src/inti/urai.ts`        | Pengurai snapshot ARIA: kutip tunggal dan ganda YAML, urutan lolos, atribut, properti `/url`, batas ukuran |
| `src/inti/aturan.ts`      | Lima belas aturan SA101–SA115, pengurutan temuan, aturan yang dilewati bila metadata tidak lengkap         |
| `src/inti/wcag.ts`        | Katalog kriteria WCAG 2.2 yang dirujuk beserta tautan dokumen Understanding W3C                            |
| `src/inti/narasi.ts`      | Pengumuman per peran dalam bahasa Indonesia dan penandaan baris bermasalah                                 |
| `src/inti/laporan.ts`     | Ringkasan, ambang kode keluar, laporan teks, Markdown, JSON, dan SARIF 2.1.0                               |
| `src/inti/rekaman.ts`     | Penulisan kepala metadata rekaman                                                                          |
| `src/adapter/peramban.ts` | Peluncuran Chromium lewat Playwright, konteks terisolasi, perekaman snapshot, bahasa, dan judul            |
| `src/adapter/cli.ts`      | Penguraian argumen dengan `node:util` `parseArgs`, pemilihan sumber, dan kode keluar                       |
| `situs/app.ts`            | Situs statis: pilihan contoh, tempelan snapshot, transkrip, temuan, dan pembacaan dengan `speechSynthesis` |

## Format rekaman

```yaml
# sumber: "data/contoh/akta-sesudah.html"
# bahasa: "id"
# judul: "Layanan Akta Kelahiran · Dinas Kependudukan Kota Arunika"
# direkam: "2026-12-19T07:29:36.132Z"
- banner:
    - img "Lambang Kota Arunika"
    - navigation "Menu utama":
        - link "Beranda":
            - /url: /
- main:
    - heading "Layanan Akta Kelahiran" [level=1]
```

Nilai kepala ditulis sebagai string JSON atau `null`. Snapshot tanpa kepala tetap dapat diperiksa; aturan bahasa dan judul halaman (SA105, SA106) dilewati dan disebutkan di laporan.

## Alur satu pemeriksaan

```mermaid
sequenceDiagram
    participant P as Pengguna
    participant C as cli.ts
    participant B as peramban.ts
    participant U as urai.ts
    participant A as aturan.ts
    participant N as narasi.ts
    participant L as laporan.ts
    P->>C: sai periksa https://… --format sarif
    C->>B: rekamHalaman(sumber, opsi)
    B-->>C: snapshot, lang, title
    C->>U: uraiSnapshot(snapshot, meta)
    U-->>C: DokumenAria
    C->>A: periksa(dokumen)
    A-->>C: temuan terurut, aturan dilewati
    C->>N: narasikan(dokumen, temuan)
    C->>L: susunLaporan(format, …)
    L-->>P: laporan, kode keluar 0, 1, atau 2
```

## Keputusan desain

| Keputusan                                                | Alasan                                                                                                                               |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Snapshot ARIA Playwright, bukan API aksesibilitas CDP    | Format teks stabil, mudah diarsipkan, dan sama di Windows, Linux, serta macOS                                                        |
| Pengurai sendiri, bukan pustaka YAML umum                | Nomor baris pada galat, batas ukuran sebelum alokasi, dan penolakan bentuk YAML yang tidak pernah dihasilkan Playwright              |
| Node.js dengan _type stripping_, tanpa langkah kompilasi | `node src/adapter/cli.ts` langsung berjalan; TypeScript hanya dipakai untuk pemeriksaan tipe                                         |
| SARIF 2.1.0                                              | Temuan dapat diunggah ke GitHub code scanning dan dibaca penampil SARIF lain                                                         |
| Huruf Atkinson Hyperlegible di situs                     | Dirancang Braille Institute untuk keterbacaan pembaca dengan penglihatan rendah; disertakan sendiri agar CSP tetap `font-src 'self'` |
| Kode keluar 1 hanya pada ambang yang dipilih             | Situs yang sedang diperbaiki dapat dipasang di CI dengan ambang `kritis` lebih dulu, lalu dinaikkan bertahap                         |
