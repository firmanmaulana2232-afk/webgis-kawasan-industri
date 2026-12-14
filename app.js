/* WebGIS Kawasan Industri Indonesia — Leaflet
   Fitur: filter provinsi/tahun, statistik dinamis, ukur jarak, permalink. */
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

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n || 0).toLocaleString('id-ID');

/* ---------- Peta & basemap ---------- */
const hashMatch = location.hash.match(/^#p=(-?[\d.]+),(-?[\d.]+),(\d+)$/);
const hashView = hashMatch ? [+hashMatch[1], +hashMatch[2], +hashMatch[3]] : null;

const map = L.map('map', { zoomControl: true }).setView(CONFIG.center, CONFIG.zoom);
if (hashView) map.setView([hashView[0], hashView[1]], hashView[2]);

const basemaps = {
  'OpenStreetMap': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map),
  'Terang (CARTO)': L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 20, attribution: '&copy; OpenStreetMap, &copy; CARTO' }),
  'Gelap (CARTO)': L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 20, attribution: '&copy; OpenStreetMap, &copy; CARTO' }),
  'Citra Satelit (Esri)': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, attribution: 'Tiles &copy; Esri' })
};
const layerControl = L.control.layers(basemaps, {}, { collapsed: window.innerWidth < 720 }).addTo(map);
L.control.scale({ metric: true, imperial: false }).addTo(map);

/* ---------- State & layer ---------- */
const allMarkers = [];          // { props, layer, lat, lng }
let visibleMarkers = [];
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
  visibleMarkers.forEach(m => L.circle([m.lat, m.lng], {
    radius: km * 1000, color: '#ff7f0e', weight: 1, fillColor: '#ff7f0e', fillOpacity: 0.15, interactive: false
  }).addTo(bufferGroup));
}

/* ---------- Filter & statistik ---------- */
const provEl = $('filterProv'), yearEl = $('filterYear'), yearVal = $('yearVal');
const statsEl = $('stats'), barsEl = $('bars');

function initFilters() {
  const counts = {};
  allMarkers.forEach(m => {
    const p = m.props.provinsi || 'Lainnya';
    counts[p] = (counts[p] || 0) + 1;
  });
  Object.entries(counts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .forEach(([name, n]) => {
      const o = document.createElement('option');
      o.value = name;
      o.textContent = `${name} (${n})`;
      provEl.appendChild(o);
    });

  const years = allMarkers.map(m => +m.props.tahun_beroperasi).filter(Boolean);
  const minY = Math.min(...years), maxY = Math.max(...years);
  yearEl.min = minY;
  yearEl.max = maxY;
  yearEl.value = minY;
  yearVal.textContent = minY;
  yearEl.title = `Rentang data: ${minY}–${maxY}`;
}

function updateStats() {
  const n = visibleMarkers.length;
  let luas = 0, tenant = 0;
  const byProv = {};
  visibleMarkers.forEach(m => {
    const p = m.props;
    const l = +p.luas_ha || 0;
    luas += l;
    tenant += +p.jumlah_tenant || 0;
    const k = p.provinsi || 'Lainnya';
    byProv[k] = byProv[k] || { n: 0, luas: 0 };
    byProv[k].n += 1;
    byProv[k].luas += l;
  });

  statsEl.textContent = n
    ? `${n} dari ${allMarkers.length} kawasan · ${fmt(luas)} ha · ${fmt(tenant)} tenant`
    : 'Tidak ada kawasan yang cocok dengan filter.';

  const rows = Object.entries(byProv)
    .sort((a, b) => b[1].n - a[1].n || b[1].luas - a[1].luas)
    .slice(0, 6);
  const max = Math.max(1, ...rows.map(r => r[1].n));
  barsEl.innerHTML = rows.map(([name, v]) => `
    <div class="bar-row">
      <div class="bar-top"><span>${esc(name)}</span><span>${v.n} · ${fmt(v.luas)} ha</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${(v.n / max * 100).toFixed(1)}%"></div></div>
    </div>`).join('');
}

function applyFilters(opts = {}) {
  const prov = provEl.value;
  const minYear = +yearEl.value;
  visibleMarkers = allMarkers.filter(m =>
    (!prov || m.props.provinsi === prov) &&
    (!m.props.tahun_beroperasi || +m.props.tahun_beroperasi >= minYear)
  );

  kawasanGroup.clearLayers();
  visibleMarkers.forEach(m => kawasanGroup.addLayer(m.layer));
  drawBuffers(+$('radius').value);
  updateStats();

  if (opts.fit && visibleMarkers.length) {
    const bounds = L.featureGroup(visibleMarkers.map(m => m.layer)).getBounds();
    if (bounds.isValid()) map.fitBounds(bounds.pad(0.15));
  }
  renderResults($('search').value);
}

/* ---------- Muat data kawasan ---------- */
fetch(CONFIG.kawasanUrl)
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(geo => {
    L.geoJSON(geo, {
      pointToLayer: (f, ll) => {
        const c = (STATUS[f.properties.status_koordinat] || STATUS.OK).color;
        return L.circleMarker(ll, { radius: 8, color: '#fff', weight: 2, fillColor: c, fillOpacity: 0.95 });
      },
      onEachFeature: (f, layer) => {
        layer.bindPopup(popupHtml(f.properties), { maxWidth: 300 });
        layer.bindTooltip(f.properties.nama, { direction: 'top' });
        const ll = layer.getLatLng();
        allMarkers.push({ props: f.properties, layer, lat: ll.lat, lng: ll.lng });
      }
    });

    kawasanGroup.addTo(map);
    bufferGroup.addTo(map);
    layerControl.addOverlay(kawasanGroup, 'Kawasan Industri (titik)');
    layerControl.addOverlay(bufferGroup, 'Zona Buffer');

    initFilters();
    applyFilters({ fit: !hashView });
    if (!hashView) {
      const bounds = L.featureGroup(allMarkers.map(m => m.layer)).getBounds();
      if (bounds.isValid()) map.fitBounds(bounds.pad(0.1));
    }
    $('notice').textContent = '';
  })
  .catch(err => {
    $('notice').textContent =
      'Gagal memuat data kawasan. Jalankan lewat web server (bukan buka file langsung). Detail: ' + err.message;
  });

/* ---------- Layer opsional (hasil QGIS) ---------- */
const missing = [];
CONFIG.optionalLayers.forEach(cfg => {
  fetch(cfg.url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(geo => {
    const lyr = L.geoJSON(geo, {
      style: cfg.style,
      pointToLayer: (f, ll) => L.circleMarker(ll, {
        radius: 6, color: '#fff', weight: 2,
        fillColor: cfg.style.color || '#b45309', fillOpacity: 0.95
      }),
      onEachFeature: (f, l) => {
        const rows = Object.entries(f.properties || {}).slice(0, 12)
          .map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');
        l.bindPopup(`<div class="popup-title">${esc(cfg.name)}</div><table class="popup-table">${rows}</table>`);
      }
    }).addTo(map);
    layerControl.addOverlay(lyr, cfg.name);
    kawasanGroup.eachLayer(l => l.bringToFront && l.bringToFront());
  }).catch(() => {
    missing.push(cfg.name);
    $('notice').textContent =
      'Layer belum tersedia di folder data/: ' + missing.join(', ') + '.';
  });
});

/* ---------- Pencarian ---------- */
const resultsEl = $('results');
function renderResults(q) {
  const s = (q || '').trim().toLowerCase();
  const hits = visibleMarkers.filter(m => !s || m.props.nama.toLowerCase().includes(s)).slice(0, s ? 10 : 6);
  resultsEl.innerHTML = '';
  hits.forEach(m => {
    const li = document.createElement('li');
    li.textContent = m.props.nama;
    li.addEventListener('click', () => {
      map.flyTo([m.lat, m.lng], 13, { duration: 1.2 });
      map.once('moveend', () => m.layer.openPopup());
      if (window.innerWidth < 720) $('panel').classList.remove('open');
    });
    resultsEl.appendChild(li);
  });
  if (s && !hits.length) resultsEl.innerHTML = '<li>Tidak ditemukan</li>';
}
$('search').addEventListener('input', e => renderResults(e.target.value));

/* ---------- Slider buffer ---------- */
const radiusEl = $('radius');
radiusEl.addEventListener('input', () => {
  $('radiusVal').textContent = radiusEl.value;
  drawBuffers(+radiusEl.value);
});

/* ---------- Kontrol filter ---------- */
provEl.addEventListener('change', () => applyFilters({ fit: true }));
yearEl.addEventListener('input', () => {
  yearVal.textContent = yearEl.value;
  applyFilters();
});
$('resetFilter').addEventListener('click', () => {
  provEl.value = '';
  yearEl.value = yearEl.min;
  yearVal.textContent = yearEl.min;
  applyFilters({ fit: true });
});

/* ---------- Ukur jarak ---------- */
let measuring = false, mPts = [], mDots = [], mLine = null;
const measureBtn = $('measureBtn'), measureInfo = $('measureInfo'), measureVal = $('measureVal');

const fmtDist = m => m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(2).replace('.', ',')} km`;
function updateMeasure() {
  const total = mPts.reduce((sum, p, i) => i ? sum + p.distanceTo(mPts[i - 1]) : 0, 0);
  measureVal.textContent = fmtDist(total);
}
function clearMeasure() {
  mDots.forEach(d => map.removeLayer(d));
  if (mLine) map.removeLayer(mLine);
  mPts = []; mDots = []; mLine = null;
  measureVal.textContent = '0 m';
}
function setMeasuring(on) {
  measuring = on;
  measureBtn.classList.toggle('active', on);
  measureBtn.textContent = on ? '✓ Selesai ukur' : '📏 Ukur jarak';
  measureInfo.hidden = !on;
  map.getContainer().classList.toggle('measuring', on);
  if (!on) clearMeasure();
}
measureBtn.addEventListener('click', () => setMeasuring(!measuring));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && measuring) setMeasuring(false); });
map.on('click', e => {
  if (!measuring) return;
  mPts.push(e.latlng);
  mDots.push(L.circleMarker(e.latlng, {
    radius: 4, color: '#1f4e8c', weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false
  }).addTo(map));
  if (mPts.length > 1) {
    if (!mLine) mLine = L.polyline(mPts, { color: '#1f4e8c', weight: 3, dashArray: '6 4' }).addTo(map);
    else mLine.setLatLngs(mPts);
  }
  updateMeasure();
});

/* ---------- Layar penuh ---------- */
const FsControl = L.Control.extend({
  options: { position: 'topleft' },
  onAdd() {
    const b = L.DomUtil.create('button', 'fs-btn');
    b.type = 'button';
    b.title = 'Layar penuh';
    b.setAttribute('aria-label', 'Layar penuh');
    b.innerHTML = '⛶';
    L.DomEvent.disableClickPropagation(b);
    L.DomEvent.on(b, 'click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    });
    return b;
  }
});
map.addControl(new FsControl());
document.addEventListener('fullscreenchange', () => setTimeout(() => map.invalidateSize(), 120));

/* ---------- Permalink ---------- */
function updateHash() {
  const c = map.getCenter();
  history.replaceState(null, '', `#p=${c.lat.toFixed(5)},${c.lng.toFixed(5)},${map.getZoom()}`);
}
map.on('moveend', updateHash);

$('copyLink').addEventListener('click', async () => {
  const btn = $('copyLink');
  const old = btn.textContent;
  try {
    await navigator.clipboard.writeText(location.href);
    btn.textContent = '✓ Tersalin';
  } catch (e) {
    window.prompt('Salin tautan ini:', location.href);
  }
  setTimeout(() => { btn.textContent = old; }, 1600);
});

/* ---------- Legenda ---------- */
$('legend').innerHTML =
  Object.values(STATUS).map(s => `<div class="legend-row"><span class="sw" style="background:${s.color}"></span>${esc(s.label)}</div>`).join('') +
  `<div class="legend-row"><span class="sw sq" style="background:#ff7f0e55;box-shadow:0 0 0 1px #ff7f0e"></span>Zona buffer (radius slider)</div>` +
  `<div class="legend-row"><span class="sw sq" style="background:#9fb6cf55;box-shadow:0 0 0 1px #6b7a8c"></span>Batas provinsi (jika tersedia)</div>` +
  `<div class="legend-row"><span class="sw sq" style="background:#d62728;border-radius:0;height:3px"></span>Rute/jalan hasil analisis (jika tersedia)</div>`;

/* ---------- Panel mobile ---------- */
$('toggle').addEventListener('click', () => $('panel').classList.toggle('open'));
