# Fitur Inovasi — Bonus Kreativitas (+5)

Instruksi UAS Workshop SIG memberikan **bonus kreativitas dan inovasi maksimal +5 poin**.
Fitur berikut ditambahkan pada Web GIS untuk memenuhi kriteria tersebut tanpa mengurangi
kelengkapan komponen wajib (data, geodatabase, digitasi, analisis spasial, Web GIS, laporan).

## Ringkasan fitur

| No | Fitur | Nilai tambah |
|---|---|---|
| 1 | Dashboard KPI dinamis | Mengubah peta dari sekadar visualisasi menjadi alat eksplorasi data; angka luas, tenant, dan provinsi langsung menyesuaikan filter, dilengkapi bar chart per provinsi. |
| 2 | Filter multikriteria | Pengguna dapat memfilter berdasarkan nama, provinsi, status koordinat, tahun mulai beroperasi, dan minimum tenant. |
| 3 | Peringkat kawasan | Menampilkan top 5 kawasan berdasarkan tenant atau luas, dengan bar chart dan zoom ke lokasi. |
| 4 | Simbol proporsional | Ukuran titik mengikuti jumlah tenant sehingga hierarki aglomerasi industri terlihat langsung. |
| 5 | Panel aksesibilitas Tanjung Priok | Menghubungkan hasil *network analysis* QGIS dengan peta interaktif: klik kawasan untuk menyorot rute, melihat jarak jaringan, *detour index*, dan estimasi waktu. |
| 6 | Insight otomatis | Memberikan narasi singkat mengenai konsentrasi provinsi dan rata-rata tenant pada hasil filter. |
| 7 | Ekspor CSV | Hasil filter dapat diunduh untuk analisis lanjutan di Excel/QGIS. |
| 8 | Tautan tampilan | Posisi peta dan seluruh filter tersimpan pada URL sehingga dapat dibagikan/direproduksi. |
| 9 | Alat ukur jarak & layar penuh | Pengukuran multi-titik langsung di peta serta mode layar penuh untuk presentasi. |

## Kaitan dengan komponen UAS

- **Studi Kasus & Data (15%)**: dashboard menampilkan kualitas dan sebaran data hasil
  pembersihan koordinat; status valid/dikoreksi ikut menjadi filter.
- **Geodatabase (15%)**: atribut hasil *attribute join* dan *spatial join* (luas, tenant,
  pengelola, provinsi) langsung dipakai pada popup, KPI, peringkat, dan ekspor CSV.
- **Digitasi & Visualisasi (20%)**: layout peta tetap tersedia dalam PDF/PNG 300 DPI;
  Web GIS menambahkan legenda dinamis, skala, dan tampilan responsif.
- **Analisis Spasial (20%)**: panel aksesibilitas mengintegrasikan hasil *shortest path*
  dan nilai *detour index* ke dalam antarmuka peta, bukan hanya tabel laporan.
- **Web GIS (20%)**: seluruh fitur wajib (basemap, layer toggle, popup, legenda, zoom/pan,
  pencarian, responsif) tetap berjalan dan ditambah fitur analitik di atas.
- **Laporan Akhir (10%)**: fitur didokumentasikan pada README ini dan laporan.

## Cara mendemonstrasikan

1. Buka Web GIS, lalu pilih **Provinsi: Jawa Barat** — KPI, peringkat, legenda, dan peta
   langsung berubah menjadi 12 kawasan.
2. Geser **Minimum tenant** ke 200 — hanya kawasan dengan tenant besar yang tersisa.
3. Aktifkan **Ukuran titik proporsional jumlah tenant** — lihat perbedaan ukuran titik.
4. Klik salah satu baris pada **Aksesibilitas Tanjung Priok** — rute terpendek tersorot,
   popup menampilkan jarak jaringan, jarak lurus, *detour index*, dan estimasi waktu.
5. Klik **Ukur jarak di peta**, lalu klik beberapa titik untuk mengukur jarak kumulatif.
6. Klik **Unduh CSV hasil filter** — data yang sedang tampil diunduh dalam format CSV.
7. Klik **Bagikan tampilan** — URL berisi posisi peta dan filter aktif dapat dibuka ulang.

## Catatan teknis

- Seluruh fitur berjalan di sisi klien (Leaflet.js + JavaScript murni), tanpa server
  tambahan, sehingga tetap dapat dipublikasikan sebagai situs statis GitHub Pages.
- Data yang digunakan tetap berasal dari hasil olahan QGIS/PostGIS pada folder
  `01_Data` dan `04_Hasil_Analisis`, sehingga fitur ini tidak menggantikan analisis
  spasial utama, melainkan menyajikannya secara interaktif.
