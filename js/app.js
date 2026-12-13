/* WebGIS Kawasan Industri Indonesia - Leaflet */
const CONFIG = {
  center: [-2.5, 117], zoom: 5,
  kawasanUrl: 'data/kawasan_industri.geojson',
  // Layer opsional: taruh file hasil QGIS (EPSG:4326) di folder data/. Bila file belum ada, layer dilewati.
  optionalLayers: [
    { name: 'Batas Provinsi', url: 'data/batas_provinsi.geojson',
      style: { color: '#6b7a8c', weight: 1, fillColor: '#9fb6cf', fillOpacity: 0.15 } },
    { name: 'Rute / Jalan (hasil analisis)', url: 'data/rute.geojson',
      style: { color: '#d62728', weight: 3 } },
    { name: 'Buffer 10 km (Dissolved)', url: 'data/buffer_qgis.geojson',
      style: { color: '#ff7f0e', weight: 1.5, fillColor: '#ff7f0e', fillOpacity: 0.18 } },
    { name: 'Digitasi KIIC (Batas & Akses)', url: 'data/digitasi_kiic.geojson',
      style: { color: '#b45309', weight: 2, fillColor: '#fef08a', fillOpacity: 0.45 } }
  ]
};

const STATUS = {
  'OK':               { color: '#1f77b4', label: 'Koordinat valid' },
  'DIKOREKSI':        { color: '#ff7f0e', label: 'Koordinat dikoreksi' },
  'DIKOREKSI_ASUMSI': { color: '#d62728', label: 'Dikoreksi (asumsi, perlu verifikasi)' }
};
const LABELS = {
  id: 'ID', nama: 'Nama', provinsi: 'Provinsi', status_koordinat: 'Status koordinat',
  luas_ha: 'Luas (ha)', tahun_beroperasi: 'Tahun beroperasi', jumlah_tenant: 'Jumlah tenant',
  pengelola: 'Pengelola', catatan: 'Catatan', lon_asli: 'Lon asli', lat_asli: 'Lat asli'
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Peta & basemap ---------- */
const map = L.map('map', { zoomControl: true }).setView(CONFIG.center, CONFIG.zoom);

const basemaps = {
  'OpenStreetMap': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map),
  'Terang (CARTO)': L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 20, attribution: '&copy; OpenStreetMap, &copy; CARTO' }),
  'Citra Satelit (Esri)': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, attribution: 'Tiles &copy; Esri' })
};
const layerControl = L.control.layers(basemaps, {}, { collapsed: window.innerWidth < 720 }).addTo(map);
L.control.scale({ metric: true, imperial: false }).addTo(map);

/* ---------- Layer 1 & 2: Kawasan + buffer ---------- */
const markers = [];            // {name, marker, lat, lng}
const kawasanGroup = L.layerGroup();
const bufferGroup = L.layerGroup();

function popupHtml(p) {
  const rows = Object.keys(LABELS).filter(k => p[k] !== undefined && p[k] !== '')
    .map(k => `<tr><td>${esc(LABELS[k])}</td><td>${esc(p[k])}</td></tr>`).join('');
  // atribut tambahan hasil join (luas_ha, provinsi, dst) tampil otomatis
  const extra = Object.keys(p).filter(k => !(k in LABELS) && !['lon', 'lat'].includes(k) && p[k] !== '' && p[k] !== null)
    .map(k => `<tr><td>${esc(k)}</td><td>${esc(p[k])}</td></tr>`).join('');
  return `<div class="popup-title">${esc(p.nama)}</div><table class="popup-table">${rows}${extra}</table>`;
}

function drawBuffers(km) {
  bufferGroup.clearLayers();
  markers.forEach(m => L.circle([m.lat, m.lng], {
    radius: km * 1000, color: '#ff7f0e', weight: 1, fillColor: '#ff7f0e', fillOpacity: 0.15, interactive: false
  }).addTo(bufferGroup));
}

fetch(CONFIG.kawasanUrl).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(geo => {
  L.geoJSON(geo, {
    pointToLayer: (f, ll) => {
      const c = (STATUS[f.properties.status_koordinat] || STATUS.OK).color;
      return L.circleMarker(ll, { radius: 8, color: '#fff', weight: 2, fillColor: c, fillOpacity: 0.95 });
    },
    onEachFeature: (f, layer) => {
      layer.bindPopup(popupHtml(f.properties), { maxWidth: 300 });
      layer.bindTooltip(f.properties.nama, { direction: 'top' });
      const ll = layer.getLatLng();
      markers.push({ name: f.properties.nama, marker: layer, lat: ll.lat, lng: ll.lng });
      layer.addTo(kawasanGroup);
    }
  });
  kawasanGroup.addTo(map);
  bufferGroup.addTo(map);
  drawBuffers(+document.getElementById('radius').value);
  layerControl.addOverlay(kawasanGroup, 'Kawasan Industri (titik)');
  layerControl.addOverlay(bufferGroup, 'Zona Buffer');
  const bounds = L.featureGroup(markers.map(m => m.marker)).getBounds();
  if (bounds.isValid()) map.fitBounds(bounds.pad(0.1));
  document.getElementById('stats').textContent = `${markers.length} kawasan industri ditampilkan.`;
  renderResults('');
}).catch(err => {
  document.getElementById('notice').textContent =
    'Gagal memuat data kawasan. Jalankan lewat web server (bukan buka file langsung). Detail: ' + err.message;
});

/* ---------- Layer opsional (hasil QGIS) ---------- */
const missing = [];
CONFIG.optionalLayers.forEach(cfg => {
  fetch(cfg.url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(geo => {
    const lyr = L.geoJSON(geo, {
      style: cfg.style,
      onEachFeature: (f, l) => {
        const rows = Object.entries(f.properties || {}).slice(0, 12)
          .map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');
        l.bindPopup(`<div class="popup-title">${esc(cfg.name)}</div><table class="popup-table">${rows}</table>`);
      }
    }).addTo(map);
    layerControl.addOverlay(lyr, cfg.name);
    kawasanGroup.bringToFront && kawasanGroup.eachLayer(l => l.bringToFront && l.bringToFront());
  }).catch(() => {
    missing.push(cfg.name);
    document.getElementById('notice').textContent =
      'Layer belum tersedia di folder data/: ' + missing.join(', ') + '.';
  });
});

/* ---------- Pencarian ---------- */
const resultsEl = document.getElementById('results');
function renderResults(q) {
  const s = q.trim().toLowerCase();
  const hits = markers.filter(m => !s || m.name.toLowerCase().includes(s)).slice(0, s ? 10 : 6);
  resultsEl.innerHTML = '';
  hits.forEach(m => {
    const li = document.createElement('li');
    li.textContent = m.name;
    li.addEventListener('click', () => {
      map.flyTo([m.lat, m.lng], 13, { duration: 1.2 });
      map.once('moveend', () => m.marker.openPopup());
      if (window.innerWidth < 720) document.getElementById('panel').classList.remove('open');
    });
    resultsEl.appendChild(li);
  });
  if (s && !hits.length) resultsEl.innerHTML = '<li>Tidak ditemukan</li>';
}
document.getElementById('search').addEventListener('input', e => renderResults(e.target.value));

/* ---------- Slider buffer ---------- */
const radiusEl = document.getElementById('radius');
radiusEl.addEventListener('input', () => {
  document.getElementById('radiusVal').textContent = radiusEl.value;
  drawBuffers(+radiusEl.value);
});

/* ---------- Legenda ---------- */
document.getElementById('legend').innerHTML =
  Object.values(STATUS).map(s => `<div class="legend-row"><span class="sw" style="background:${s.color}"></span>${esc(s.label)}</div>`).join('') +
  `<div class="legend-row"><span class="sw sq" style="background:#ff7f0e55;box-shadow:0 0 0 1px #ff7f0e"></span>Zona buffer (radius slider)</div>` +
  `<div class="legend-row"><span class="sw sq" style="background:#9fb6cf55;box-shadow:0 0 0 1px #6b7a8c"></span>Batas provinsi (jika tersedia)</div>` +
  `<div class="legend-row"><span class="sw sq" style="background:#d62728;border-radius:0;height:3px"></span>Rute/jalan hasil analisis (jika tersedia)</div>`;

/* ---------- Panel mobile ---------- */
document.getElementById('toggle').addEventListener('click', () => document.getElementById('panel').classList.toggle('open'));
