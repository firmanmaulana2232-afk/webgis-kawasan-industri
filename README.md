# WebGIS Kawasan Industri Indonesia

Web map interaktif (Leaflet 1.9.4) untuk UAS Sistem Informasi Geografis.

**URL web map:** https://firmanmaulana2232-afk.github.io/webgis-kawasan-industri/ (aktif setelah GitHub Pages dinyalakan)

## Fitur
- 3 basemap (OSM, CARTO terang, citra satelit Esri)
- Layer yang bisa di-toggle: Kawasan Industri, Zona Buffer, Batas Provinsi, Rute/Jalan, Buffer QGIS
- Popup atribut tiap kawasan (atribut hasil join otomatis ikut tampil)
- Pencarian kawasan, legenda, scale bar, zoom/pan
- Slider radius buffer, responsif untuk mobile

## Struktur
```
index.html
css/style.css
js/app.js
data/kawasan_industri.geojson   (titik, EPSG:4326)
data/batas_provinsi.geojson     (tambahkan dari QGIS)
data/rute.geojson               (tambahkan: hasil shortest path)
data/buffer_qgis.geojson        (tambahkan: hasil buffer QGIS)
```
Ekspor dari QGIS: klik kanan layer > Export > Save Features As > GeoJSON, CRS **EPSG:4326**.
Layer yang file-nya belum ada otomatis dilewati.

## Menjalankan lokal
Browser memblokir `fetch` dari file lokal, jadi pakai server:
```
python -m http.server 8000
```
lalu buka http://localhost:8000

## Deploy GitHub Pages
1. Buat repo publik, upload seluruh isi folder ini.
2. Settings > Pages > Source: branch `main`, folder `/ (root)`.
3. Tunggu 1-2 menit, salin URL ke bagian atas README ini.

## Sumber data
Matriks Informasi Profiling Kawasan Industri (diolah, lihat Metadata). Basemap: OpenStreetMap, CARTO, Esri.
