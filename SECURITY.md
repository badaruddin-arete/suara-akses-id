# Kebijakan Keamanan

## Versi yang didukung

| Versi | Dukungan perbaikan keamanan |
| ----- | --------------------------- |
| 1.0.x | Ya                          |
| < 1.0 | Tidak                       |

## Sifat data

`suara-akses-id` membuka halaman yang dipilih pengguna di Chromium tanpa tampilan, merekam pohon aksesibilitasnya, lalu menulis laporan atau rekaman ke layar atau ke jalur yang dipilih pengguna. Program tidak menyimpan kredensial, tidak masuk ke akun apa pun, tidak mengirim formulir, dan tidak merayapi tautan. Situs di GitHub Pages memeriksa snapshot di peramban pengguna tanpa permintaan jaringan.

Halaman contoh di `data/` sepenuhnya fiktif. Rekaman halaman yang membutuhkan masuk akun dapat memuat data pribadi warga; rekaman seperti itu tidak boleh dimasukkan ke repositori ini, ke _issue_, atau ke laporan keamanan.

## Model ancaman

| Ancaman                                                        | Dampak                                               | Perlindungan pada v1.0                                                                                                                                                      | Rencana                                        |
| -------------------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Halaman yang diperiksa berisi skrip berbahaya                  | Skrip berjalan di peramban perekam                   | Chromium berjalan dalam _sandbox_ bawaannya, konteks baru tanpa penyimpanan permanen, _service worker_ diblokir, unduhan ditolak. `--tanpa-js` mematikan JavaScript halaman | Isolasi jaringan opsional per domain           |
| Nama elemen berisi teks yang menyerupai HTML atau Markdown     | Injeksi saat laporan atau situs ditampilkan          | Laporan Markdown meloloskan `\|`, `<`, dan `>`; situs menulis seluruh teks dengan `textContent` dan tidak memakai `innerHTML`, `eval`, atau `fetch`                         | Tidak ada                                      |
| Skrip atau sumber daya pihak ketiga di situs                   | Snapshot tempelan terbaca atau dikirim keluar        | CSP `default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'`; huruf disertakan sendiri; tidak ada analitik                                                | Tidak ada                                      |
| Snapshot atau HTML yang sangat besar atau sangat dalam         | Memori atau waktu habis                              | Snapshot dibatasi 2 juta karakter, 50.000 simpul, dan kedalaman 200 tingkat; berkas HTML 5 MiB; tempelan di situs 1 MiB. Batas waktu peramban 30 detik bawaan               | Pemrosesan bertahap untuk halaman sangat besar |
| Snapshot yang dibuat-buat dengan urutan lolos atau kutip rusak | Pengurai berhenti dengan galat tak tertangani        | Setiap penyimpangan menghasilkan `GalatUrai` bernomor baris; uji properti memastikan teks acak tidak pernah memicu galat jenis lain                                         | Tidak ada                                      |
| Laporan tanpa temuan dibaca sebagai bukti kepatuhan            | Hambatan nyata lolos karena dianggap sudah aksesibel | Setiap laporan diakhiri catatan cakupan; aturan yang dilewati disebutkan; README dan situs menyatakan bahwa uji pengguna tetap diperlukan                                   | Daftar kriteria yang belum dicakup per laporan |

## Batasan Teknis v1.0 & Peta Jalan v1.1

1. Jalur berkas untuk `--keluar` dipercaya sebagai pilihan pengguna; berkas yang sudah ada akan ditimpa.
2. Halaman dibuka dengan kemampuan jaringan penuh. Pemeriksaan halaman intranet sebaiknya dijalankan di mesin yang memang berhak mengaksesnya.
3. Rekaman dan laporan adalah berkas teks biasa. Siapa pun yang menerimanya dapat membaca seluruh isi halaman yang terekam.

## Pemeliharaan dependensi

Satu-satunya dependensi waktu jalan adalah Playwright, yang dikunci pada versi tepat di `package.json` dan `package-lock.json`. Dependabot (`.github/dependabot.yml`) memeriksa paket npm dan GitHub Actions setiap pekan. Seluruh _action_ di alur kerja dipasang pada _commit_ SHA.

## Di luar cakupan

Keamanan situs yang diperiksa, keamanan sistem operasi atau peramban pengguna, dan keputusan perbaikan yang diambil berdasarkan laporan.

## Melaporkan celah keamanan

Mohon jangan membuka _issue_ publik untuk celah keamanan. Laporkan secara privat melalui **Security → Report a vulnerability** (GitHub Private Vulnerability Reporting) pada repositori ini. Sertakan:

1. Versi atau _commit_ yang diuji.
2. Langkah reproduksi dengan halaman atau snapshot sintetis, bukan rekaman halaman yang memuat data pribadi.
3. Dampak yang diperkirakan.

Penyusun akan mengonfirmasi penerimaan laporan dan membahas jadwal perbaikan melalui kanal yang sama.
