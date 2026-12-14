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
  provinsi, status koordinat).
- Pencarian nama kawasan dengan animasi `flyTo` ke lokasi.
- **Filter dinamis** per provinsi dan tahun mulai beroperasi; peta, buffer, dan
  statistik ikut menyesuaikan secara langsung.
- **Dashboard statistik**: jumlah kawasan, total luas (ha), total tenant, dan
  peringkat provinsi (bar chart) yang dihitung ulang sesuai filter.
- **Alat ukur jarak** interaktif (klik titik-titik di peta, total jarak dalam
  meter/kilometer).
- **Permalink**: posisi dan zoom tersimpan di URL (`#p=lat,lng,zoom`) sehingga
  tampilan dapat dibagikan; tersedia tombol *Salin tautan*.
- Slider radius zona buffer (1–50 km) yang dihitung langsung di browser.
- Legenda dinamis, skala metrik, kontrol zoom/pan, tombol layar penuh, dan
  desain responsif (panel geser pada layar mobile).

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
