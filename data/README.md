# Data contoh

Seluruh data di folder ini **fiktif**. Kota Arunika dan Dinas Kependudukan Kota Arunika tidak ada; halaman dibuat untuk menguji perangkat lunak dan untuk demonstrasi di situs proyek.

| Berkas                          | Isi                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------- |
| `contoh/akta-sebelum.html`      | Halaman layanan akta kelahiran dengan hambatan aksesibilitas yang disengaja     |
| `contoh/akta-sesudah.html`      | Halaman yang sama setelah diperbaiki                                            |
| `contoh/akta-sebelum.aria.yaml` | Rekaman snapshot ARIA halaman sebelum perbaikan, dibuat dengan `npm run contoh` |
| `contoh/akta-sesudah.aria.yaml` | Rekaman snapshot ARIA halaman sesudah perbaikan                                 |

## Hambatan yang disengaja pada versi sebelum perbaikan

| Hambatan                                                      | Aturan       |
| ------------------------------------------------------------- | ------------ |
| Lambang di kepala halaman tanpa atribut `alt`                 | SA101        |
| Tombol ikon pengecekan status tanpa nama                      | SA102        |
| Kolom surel dengan teks di sebelahnya, tetapi tanpa `<label>` | SA104        |
| Elemen `<html>` tanpa atribut `lang`                          | SA105        |
| `<title>` kosong                                              | SA106        |
| Tabel persyaratan tanpa `<th>`                                | SA107        |
| Judul melompat dari h2 ke h4                                  | SA108        |
| Tidak ada h1 dan tidak ada `<main>`                           | SA109, SA110 |
| Tautan "di sini" dan dua tautan "Selengkapnya"                | SA111        |
| Dua `<nav>` tanpa label                                       | SA113        |
| Gambar dengan `alt="IMG_2031.jpg"`                            | SA114        |
| Elemen h3 kosong                                              | SA115        |

`akta-sebelum.html` dikecualikan dari pemeriksaan Biome di `biome.json` karena hambatannya memang disengaja. Rekaman `.aria.yaml` juga dikecualikan dari pemformat agar indentasinya tetap sama dengan keluaran Playwright.
