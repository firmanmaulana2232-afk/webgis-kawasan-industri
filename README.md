# WebGIS Kawasan Industri Indonesia

Peta digital interaktif sebaran dan aksesibilitas kawasan industri Indonesia
(fokus klaster Karawang–Bekasi) untuk UAS Workshop Sistem Informasi Geografis,
Politeknik Elektronika Negeri Surabaya.

- **Penyusun:** Firman Maulana Asshiddiq (NRP 3125600030)
- **Web map:** <https://firmanmaulana2232-afk.github.io/webgis-kawasan-industri/>
- **Repositori:** <https://github.com/firmanmaulana2232-afk/webgis-kawasan-industri>

## Fitur

- 4 pilihan peta dasar: OpenStreetMap, CARTO terang, CARTO gelap, dan citra
  satelit Esri.
- Layer yang dapat di-toggle: Kawasan Industri (30 titik), Zona Buffer, Batas
  Provinsi (34 provinsi), Rute/Jalan hasil analisis, Buffer 10 km (dissolved),
  dan Digitasi KIIC (batas kawasan, akses jalan, gerbang).
- Popup atribut tiap kawasan, termasuk atribut hasil *attribute join* dan
  *spatial join* (luas lahan, tahun beroperasi, jumlah tenant, pengelola,
  provinsi, status koordinat) serta ringkasan aksesibilitas ke Tanjung Priok.
- Pencarian nama kawasan dengan animasi `flyTo` ke lokasi.
- **Filter dinamis** per provinsi dan tahun mulai beroperasi; peta, buffer, dan
  statistik ikut menyesuaikan secara langsung.
- **Alat ukur jarak** interaktif (klik titik-titik di peta, total jarak dalam
  meter/kilometer) dan tombol layar penuh.
- Slider radius zona buffer (1–50 km) yang dihitung langsung di browser.
- Legenda dinamis, skala metrik, kontrol zoom/pan, dan desain responsif
  (panel geser pada layar mobile).

### Fitur inovasi (bonus kreativitas)

Dokumentasi rinci dan skenario demonstrasi tersedia di
[`BONUS_KREATIVITAS.md`](BONUS_KREATIVITAS.md).

1. **Dashboard KPI dinamis** — jumlah kawasan, total luas, total tenant, dan
   jumlah provinsi berubah mengikuti filter yang aktif, dilengkapi bar chart
   sebaran kawasan per provinsi.
2. **Filter multikriteria** — pencarian nama, provinsi, status validitas
   koordinat, tahun mulai beroperasi, dan ambang minimum jumlah tenant.
3. **Peringkat kawasan** — lima kawasan teratas berdasarkan jumlah tenant atau
   luas lahan, lengkap dengan bar chart dan tautan zoom ke lokasi.
4. **Simbol proporsional** — ukuran titik dapat diubah agar proporsional
   terhadap jumlah tenant sehingga hierarki aglomerasi lebih mudah dibaca.
5. **Panel aksesibilitas Tanjung Priok** — daftar 14 kawasan klaster diurutkan
   berdasarkan jarak jaringan; klik baris untuk menyorot rute terpendek,
   melihat nilai *detour index*, dan estimasi waktu tempuh.
6. **Insight otomatis** — narasi singkat tentang provinsi dengan konsentrasi
   kawasan tertinggi dan rata-rata tenant pada hasil filter.
7. **Ekspor CSV hasil filter** — data yang sedang tampil dapat diunduh untuk
   analisis lanjutan di Excel/QGIS.
8. **Tautan tampilan yang dapat dibagikan** — posisi peta, provinsi, status,
   tahun, minimum tenant, dan metrik peringkat tersimpan pada URL.
9. **Alat ukur jarak & layar penuh** — pengukuran multi-titik langsung di peta
   serta tampilan layar penuh untuk presentasi.

## Struktur

```
index.html                 # kerangka halaman + panel kontrol
css/style.css              # tata letak dan gaya responsif
js/app.js                  # inisialisasi Leaflet, layer, popup, pencarian
data/kawasan_industri.geojson   # 30 titik kawasan (EPSG:4326, hasil join)
data/batas_provinsi.geojson     # 34 batas provinsi (geoBoundaries)
data/rute.geojson               # shortest path ke Pelabuhan Tanjung Priok
data/buffer_qgis.geojson        # buffer 10 km hasil dissolve (QGIS)
data/digitasi_kiic.geojson      # digitasi KIIC: poligon, garis, titik
.nojekyll                  # agar GitHub Pages tidak memproses Jekyll
```

Screenshot antarmuka tersedia pada paket tugas di folder `05_WebGIS/screenshot/`:
`webgis_desktop.png`, `webgis_mobile.png`, `webgis_mobile_panel.png`, dan
`webgis_dashboard.png` (bagian peringkat & aksesibilitas).

## Menjalankan secara lokal

Browser memblokir `fetch` untuk berkas lokal, jadi jalankan lewat server statis:

```
python -m http.server 8000
```

lalu buka <http://localhost:8000>.

## Publikasi (GitHub Pages)

Repo ini disajikan sebagai *project page* dari branch `main` (folder root).
Setelah ada perubahan:

```
git add .
git commit -m "Update WebGIS"
git push
```

GitHub Pages akan memperbarui situs dalam 1–2 menit.

## Sumber data

- Matriks Informasi Profiling Kawasan Industri (diolah dan diverifikasi ulang).
- Batas provinsi: geoBoundaries IDN ADM1 (CC BY 4.0).
- Jaringan jalan dan Pelabuhan Tanjung Priok: OpenStreetMap (ODbL).
- Peta dasar: OpenStreetMap, CARTO, dan Esri World Imagery.

Posisi titik kawasan bersifat indikatif (centroid) untuk keperluan analisis
akademik, bukan acuan batas kadastral resmi.
