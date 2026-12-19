# Metodologi

Dokumen ini menjelaskan dasar ilmiah `suara-akses-id`, cara setiap aturan diturunkan, dan batas yang perlu diketahui sebelum memakai hasilnya.

## Pertanyaan yang dijawab

Apakah sebuah halaman, ketika dibaca oleh pembaca layar, mengumumkan setiap gambar, tombol, tautan, dan kolom isian dengan nama yang dapat dipahami, dalam struktur yang dapat dijelajahi? Pertanyaan ini sengaja sempit. Ia hanya mencakup bagian WCAG yang dapat diputuskan dari pohon aksesibilitas, yaitu data yang benar-benar diterima teknologi bantu dari peramban.

## Mengapa pohon aksesibilitas, bukan HTML

Pembaca layar tidak membaca HTML. Peramban menghitung pohon aksesibilitas dari DOM, CSS, dan atribut ARIA, termasuk nama yang dapat diakses menurut algoritme _Accessible Name and Description Computation_. Memeriksa pohon ini mengurangi dua jenis kekeliruan yang umum pada pemeriksa berbasis HTML:

- **Positif palsu.** Tombol ikon dengan `aria-label`, atau gambar di dalam tautan yang namanya diambil dari teks tautan, tetap punya nama walaupun HTML-nya tampak "kosong".
- **Negatif palsu.** Elemen yang disembunyikan dengan CSS tidak muncul di pohon, sedangkan elemen `div` yang diberi `role="button"` muncul sebagai tombol dan ikut diperiksa.

Snapshot direkam dengan `locator.ariaSnapshot()` Playwright 1.66 pada Chromium. Format keluarannya adalah subset YAML yang stabil dan mudah dibaca manusia, sehingga rekaman dapat diarsipkan dan diperiksa ulang tanpa peramban.

## Dasar literatur

| No. | Temuan yang dipakai                                                                                                                        | Dampak pada desain                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| L1  | Formulir tanpa label, gambar tanpa teks alternatif, dan tautan yang menyesatkan termasuk penyebab frustrasi teratas 100 pengguna tunanetra | Empat aturan kritis (SA101–SA104) dan aturan tautan ambigu (SA111)                                                         |
| L2  | Metode otomatis mencakup kurang dari 40% jenis masalah di situs web; sebagian besar masalah hanya ditemukan bersama pengguna               | Pemisahan jenis _gagal_ dan _tinjau_; setiap laporan diakhiri catatan cakupan                                              |
| L3  | Alat pemeriksa pada situs sektor publik Swedia hanya mencakup sekitar seperenam kriteria WCAG                                              | Katalog kriteria ditulis eksplisit di `wcag.ts`; daftar aturan menyebut kriteria yang dicakup, bukan klaim kepatuhan penuh |
| L4  | Mayoritas 65 situs kementerian India tidak memenuhi Level A WCAG 2.1                                                                       | Prioritas pada kriteria Level A yang dapat dipastikan mesin                                                                |
| L5  | Kerangka hukum aksesibilitas sudah diadopsi di banyak negara, tetapi kepatuhan situs pemerintah tetap rendah                               | Sasaran pengguna: pengelola situs layanan publik dan pemeriksa internal                                                    |

DOI seluruh rujukan dicocokkan dengan metadata Crossref. Temuan diringkas dari abstrak dan tidak diperluas melampaui klaim penulisnya.

## Jenis temuan

```mermaid
flowchart TD
    S["Simpul di pohon aksesibilitas"] --> Q{"Dapat diputuskan<br/>tanpa konteks visual<br/>atau maksud penulis?"}
    Q -- ya --> G["Jenis gagal<br/>contoh: tombol tanpa nama"]
    Q -- tidak --> T["Jenis tinjau<br/>contoh: teks tautan 'selengkapnya'"]
    G --> K{"Menghalangi tugas<br/>pengguna sepenuhnya?"}
    K -- ya --> K1["Kritis"]
    K -- tidak --> K2["Serius"]
    T --> M{"Membuat konten<br/>tidak dapat dipahami?"}
    M -- ya --> M1["Serius"]
    M -- tidak --> M2["Saran"]
```

- **Gagal** berarti kriteria WCAG tidak terpenuhi pada simpul itu, tanpa perlu menafsirkan maksud penulis. Tombol yang tidak punya nama sama sekali melanggar 4.1.2 apa pun konteksnya.
- **Tinjau** berarti pola yang sering bermasalah tetapi bisa sah. Tautan "selengkapnya" dapat lulus 2.4.4 bila konteks kalimatnya jelas; tabel tanpa sel judul dapat berupa tabel tata letak.

Tingkat _kritis_ dipakai untuk hambatan yang membuat pengguna tidak dapat menyelesaikan tugas, misalnya tidak tahu tombol mana yang mengirim formulir. _Serius_ menyulitkan pemahaman, misalnya bahasa halaman yang tidak dinyatakan sehingga teks Indonesia dibacakan dengan lafal Inggris. _Saran_ memperlambat penjelajahan tanpa memblokirnya.

## Narasi pembaca layar

Narasi menelusuri pohon dalam urutan baca. Penanda wilayah diumumkan dengan nama Indonesia (banner menjadi "Kepala halaman", contentinfo menjadi "Kaki halaman"), elemen interaktif diumumkan dengan pola _peran, nama, status_, dan peran yang tidak diumumkan pembaca layar (misalnya `generic`, `strong`, atau `rowgroup`) dibuat transparan. Teks yang sama persis dengan nama induknya dilewati agar tidak terdengar dua kali.

Narasi ini adalah pendekatan, bukan rekaman pembaca layar tertentu. NVDA, JAWS, VoiceOver, dan TalkBack berbeda dalam urutan kata, singkatan peran, dan tingkat kerincian. Tujuannya membuat pengembang mendengar bagian yang diumumkan tanpa nama, bukan meniru satu produk.

## Validasi

1. **Halaman contoh berpasangan.** Halaman layanan akta Kota Arunika (fiktif) dibuat dalam dua versi. Versi sebelum perbaikan memuat pelanggaran yang disengaja dan memicu 15 temuan dari 13 aturan; versi sesudah perbaikan lulus semua aturan.
2. **Rekaman ulang yang identik.** Uji integrasi merekam ulang kedua halaman dengan Chromium dan memastikan snapshot sama persis dengan berkas yang tersimpan, sehingga perubahan perilaku Playwright atau Chromium terdeteksi.
3. **Uji properti.** fast-check membangkitkan pohon acak untuk memeriksa sifat pengurai (tulis lalu urai ulang menghasilkan pohon yang sama) dan sifat aturan (memberi nama pada setiap simpul menghapus semua temuan kritis).
4. **Uji makan sendiri.** Situs proyek ini direkam dan diperiksa oleh `sai` di CI, dan harus bebas temuan.

## Batas metode

- Kriteria yang membutuhkan tampilan visual (kontras 1.4.3, ukuran target 2.5.8, fokus terlihat 2.4.7) tidak dapat diputuskan dari pohon aksesibilitas.
- Kriteria yang membutuhkan penilaian makna, misalnya apakah teks alternatif benar-benar menggambarkan gambar, hanya dapat ditandai untuk ditinjau.
- Interaksi dinamis seperti dialog, galat validasi yang muncul setelah pengiriman, atau konten yang dimuat saat menggulir tidak terekam bila tidak tampil saat halaman selesai dimuat.
- Tidak ada angka statistik nasional tentang aksesibilitas situs pemerintah Indonesia di repositori ini, karena belum ada sumber resmi yang dapat diverifikasi.
