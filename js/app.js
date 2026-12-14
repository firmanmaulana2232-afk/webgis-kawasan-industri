/* WebGIS Kawasan Industri Indonesia - Leaflet
   Fitur inovasi (bonus kreativitas):
   - dashboard KPI yang ikut berubah mengikuti filter
   - filter multikriteria (pencarian, provinsi, status koordinat, minimum tenant)
   - peringkat kawasan (tenant / luas) dan simbol proporsional
   - panel aksesibilitas Tanjung Priok yang tersinkron dengan rute hasil network analysis
   - ekspor CSV hasil filter dan tautan tampilan yang dapat dibagikan
*/
const CONFIG = {
  center: [-2.5, 117], zoom: 5,
  kawasanUrl: 'data/kawasan_industri.geojson',
  routeUrl: 'data/rute.geojson',
  // Layer opsional: taruh file hasil QGIS (EPSG:4326) di folder data/. Bila file belum ada, layer dilewati.
  optionalLayers: [
    { name: 'Batas Provinsi', url: 'data/batas_provinsi.geojson',
      style: { color: '#6b7a8c', weight: 1, fillColor: '#9fb6cf', fillOpacity: 0.15 } },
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
const PROVINCE_ID = {
  'West Java': 'Jawa Barat', 'Banten': 'Banten', 'DKI Jakarta': 'DKI Jakarta',
  'Central Java': 'Jawa Tengah', 'East Java': 'Jawa Timur',
  'Special Region of Yogyakarta': 'D.I. Yogyakarta',
  'North Sumatra': 'Sumatera Utara', 'Riau Islands': 'Kepulauan Riau',
  'Jambi': 'Jambi', 'Lampung': 'Lampung', 'South Sulawesi': 'Sulawesi Selatan',
  'Central Sulawesi': 'Sulawesi Tengah', 'East Kalimantan': 'Kalimantan Timur'
};

const fmtInt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const fmtKm = v => Number(v).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const provinceName = p => PROVINCE_ID[p] || p || 'Tidak diketahui';

/* ---------- Baca state awal dari URL (tautan yang dibagikan) ---------- */
const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''));
const legacyViewMatch = location.hash.match(/^#p=(-?[\d.]+),(-?[\d.]+),(\d+)$/);
const legacyView = legacyViewMatch ? [Number(legacyViewMatch[1]), Number(legacyViewMatch[2]), Number(legacyViewMatch[3])] : null;
const hasInitialView = (hashParams.has('lat') && hashParams.has('lng')) || Boolean(legacyView);
const initialLat = legacyView ? legacyView[0] : Number(hashParams.get('lat'));
const initialLng = legacyView ? legacyView[1] : Number(hashParams.get('lng'));
const initialZoom = Math.max(3, Math.min(18, (legacyView ? legacyView[2] : Number(hashParams.get('z'))) || CONFIG.zoom));
const statusParam = hashParams.get('status');
const initialStatuses = statusParam === null
  ? Object.keys(STATUS)
  : statusParam.split(',').filter(k => STATUS[k]);
const initialMin = Math.max(0, Math.min(2000, Number(hashParams.get('min')) || 0));
const initialYear = Number(hashParams.get('year')) || 0;

const state = {
  all: [], visible: [],
  province: hashParams.get('prov') || 'all',
  statuses: new Set(initialStatuses),
  minTenant: initialMin,
  minYear: initialYear,
  search: '',
  metric: hashParams.get('metric') === 'area' ? 'area' : 'tenant',
  scaleSymbols: false,
  routes: new Map(),
  routeLayers: new Map(),
  selectedRouteId: null,
  hasInitialView: hasInitialView && Number.isFinite(initialLat) && Number.isFinite(initialLng)
};

/* ---------- Peta & basemap ---------- */
const map = L.map('map', { zoomControl: true }).setView(
  state.hasInitialView ? [initialLat, initialLng] : CONFIG.center,
  state.hasInitialView ? initialZoom : CONFIG.zoom
);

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

/* ---------- Kontrol layar penuh ---------- */
const FsControl = L.Control.extend({
  options: { position: 'topleft' },
  onAdd() {
    const button = L.DomUtil.create('button', 'fs-btn');
    button.type = 'button';
    button.title = 'Layar penuh';
    button.setAttribute('aria-label', 'Layar penuh');
    button.innerHTML = '&#x26F6;';
    L.DomEvent.disableClickPropagation(button);
    L.DomEvent.on(button, 'click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    });
    return button;
  }
});
map.addControl(new FsControl());
document.addEventListener('fullscreenchange', () => setTimeout(() => map.invalidateSize(), 120));

/* ---------- Layer ---------- */
const kawasanGroup = L.layerGroup().addTo(map);
const bufferGroup = L.layerGroup().addTo(map);
const routeGroup = L.layerGroup().addTo(map);
let maxTenant = 1;
const missing = [];

/* ---------- Popup ---------- */
function routeInfoRows(p) {
  const route = state.routes.get(Number(p.id));
  if (!route) return '';
  const detour = Number(route.detour_index);
  return `
    <tr><td>Rute ke Tanjung Priok</td><td>${esc(fmtKm(route.jarak_jaringan_km))} km &middot; ${esc(Math.round(Number(route.estimasi_menit)))} menit</td></tr>
    <tr><td>Jarak garis lurus</td><td>${esc(fmtKm(route.jarak_lurus_km))} km</td></tr>
    <tr><td>Detour index</td><td>${esc(detour.toFixed(2).replace('.', ','))}</td></tr>
    <tr><td>Service area 60 km</td><td>${esc(route.service_area_60km || '—')}</td></tr>`;
}

function popupHtml(p) {
  const rows = Object.keys(LABELS).filter(k => p[k] !== undefined && p[k] !== '')
    .map(k => `<tr><td>${esc(LABELS[k])}</td><td>${esc(k === 'provinsi' ? provinceName(p[k]) : p[k])}</td></tr>`).join('');
  // atribut tambahan hasil join tampil otomatis
  const extra = Object.keys(p).filter(k => !(k in LABELS) && !['lon', 'lat'].includes(k) && p[k] !== '' && p[k] !== null)
    .map(k => `<tr><td>${esc(k)}</td><td>${esc(p[k])}</td></tr>`).join('');
  return `<div class="popup-title">${esc(p.nama)}</div>
    <table class="popup-table">${rows}${routeInfoRows(p)}${extra}</table>`;
}

function routePopupHtml(p) {
  return `<div class="popup-title">Rute menuju ${esc(p.tujuan)}</div>
    <table class="popup-table">
      <tr><td>Kawasan</td><td>${esc(p.nama_kawasan)}</td></tr>
      <tr><td>Jarak jaringan</td><td>${esc(fmtKm(p.jarak_jaringan_km))} km</td></tr>
      <tr><td>Jarak lurus</td><td>${esc(fmtKm(p.jarak_lurus_km))} km</td></tr>
      <tr><td>Detour index</td><td>${esc(Number(p.detour_index).toFixed(2).replace('.', ','))}</td></tr>
      <tr><td>Estimasi waktu</td><td>${esc(Math.round(Number(p.estimasi_menit)))} menit</td></tr>
      <tr><td>Service area 30 km</td><td>${esc(p.service_area_30km || '—')}</td></tr>
      <tr><td>Service area 60 km</td><td>${esc(p.service_area_60km || '—')}</td></tr>
    </table>`;
}

/* ---------- Gaya simbol ---------- */
function markerRadius(rec) {
  if (!state.scaleSymbols) return 8;
  return 5 + 13 * Math.sqrt(Math.max(0, rec.tenant) / Math.max(1, maxTenant));
}

function styleMarker(rec) {
  const status = STATUS[rec.props.status_koordinat] || STATUS.OK;
  rec.layer.setRadius(markerRadius(rec));
  rec.layer.setStyle({ color: '#fff', weight: 2, fillColor: status.color, fillOpacity: 0.95 });
}

function routeStyle(route, selected) {
  if (!route) return {};
  const detour = Number(route.detour_index) || 1;
  const color = detour > 1.33 ? '#b2182b' : detour >= 1.25 ? '#ef8a62' : '#2166ac';
  return {
    color,
    weight: selected ? 5 : 2.5,
    opacity: selected ? 0.95 : 0.6,
    dashArray: selected ? null : '5 4'
  };
}

/* ---------- Buffer ---------- */
function drawBuffers(km) {
  bufferGroup.clearLayers();
  state.visible.forEach(rec => L.circle([rec.lat, rec.lng], {
    radius: km * 1000, color: '#ff7f0e', weight: 1, fillColor: '#ff7f0e',
    fillOpacity: 0.15, interactive: false
  }).addTo(bufferGroup));
}

/* ---------- Filter & dashboard ---------- */
function matchesFilters(rec) {
  if (state.province !== 'all' && rec.props.provinsi !== state.province) return false;
  if (!state.statuses.has(rec.props.status_koordinat || 'OK')) return false;
  if (rec.tenant < state.minTenant) return false;
  if (rec.year && rec.year < state.minYear) return false;
  if (state.search && !rec.name.toLowerCase().includes(state.search)) return false;
  return true;
}

function applyFilters(options = {}) {
  state.visible = state.all.filter(matchesFilters);
  kawasanGroup.clearLayers();
  state.visible.forEach(rec => {
    styleMarker(rec);
    kawasanGroup.addLayer(rec.layer);
  });
  drawBuffers(+document.getElementById('radius').value);
  updateDashboard();
  renderRanking();
  renderResults();
  renderLegend();
  syncHash();

  if (options.fit && state.visible.length) {
    const bounds = L.featureGroup(state.visible.map(rec => rec.layer)).getBounds();
    if (bounds.isValid()) map.fitBounds(bounds.pad(0.08));
  }
}

function updateDashboard() {
  const n = state.visible.length;
  const area = state.visible.reduce((sum, rec) => sum + rec.area, 0);
  const tenants = state.visible.reduce((sum, rec) => sum + rec.tenant, 0);
  const provinceCounts = {};
  state.visible.forEach(rec => {
    const key = provinceName(rec.props.provinsi);
    if (!provinceCounts[key]) provinceCounts[key] = { n: 0, area: 0 };
    provinceCounts[key].n += 1;
    provinceCounts[key].area += rec.area;
  });
  const provinceEntries = Object.entries(provinceCounts)
    .sort((a, b) => b[1].n - a[1].n || b[1].area - a[1].area);
  const top = provinceEntries[0];

  document.getElementById('kpiKawasan').textContent = fmtInt.format(n);
  document.getElementById('kpiLuas').textContent = fmtInt.format(area);
  document.getElementById('kpiTenant').textContent = fmtInt.format(tenants);
  document.getElementById('kpiProvinsi').textContent = fmtInt.format(provinceEntries.length);

  const insight = document.getElementById('insight');
  if (!n) {
    insight.textContent = 'Tidak ada kawasan yang memenuhi filter. Longgarkan filter untuk menampilkan data kembali.';
  } else {
    const avg = Math.round(tenants / n);
    insight.textContent = `Konsentrasi tertinggi: ${top[0]} (${top[1].n} kawasan). Rata-rata ${fmtInt.format(avg)} tenant per kawasan pada hasil filter.`;
  }

  const barsEl = document.getElementById('provBars');
  const maxProvince = Math.max(...provinceEntries.map(([, value]) => value.n), 1);
  barsEl.innerHTML = provinceEntries.slice(0, 6).map(([name, value]) => `
    <div class="prov-row">
      <div class="prov-top"><span>${esc(name)}</span><span>${value.n} &middot; ${fmtInt.format(value.area)} ha</span></div>
      <div class="prov-track"><div class="prov-fill" style="width:${(value.n / maxProvince * 100).toFixed(1)}%"></div></div>
    </div>`).join('');

  document.getElementById('stats').textContent =
    `${n} dari ${state.all.length} kawasan ditampilkan. Total ${fmtInt.format(area)} ha dan ${fmtInt.format(tenants)} tenant.`;
}

function renderRanking() {
  const el = document.getElementById('ranking');
  const key = state.metric === 'area' ? 'area' : 'tenant';
  const list = state.visible.slice().sort((a, b) => b[key] - a[key]).slice(0, 5);
  if (!list.length) {
    el.innerHTML = '<p class="hint">Belum ada kawasan yang dapat diperingkatkan.</p>';
    return;
  }
  const max = Math.max(...list.map(rec => rec[key]), 1);
  el.innerHTML = list.map((rec, i) => {
    const value = state.metric === 'area'
      ? `${fmtInt.format(rec.area)} ha`
      : `${fmtInt.format(rec.tenant)} tenant`;
    const width = Math.max(5, Math.round((rec[key] / max) * 100));
    return `<button class="rank-row" type="button" data-id="${rec.id}" title="Klik untuk melihat lokasi">
      <span class="rank-top"><span>${i + 1}. ${esc(rec.name)}</span><b>${value}</b></span>
      <span class="rank-bar"><i style="width:${width}%"></i></span>
    </button>`;
  }).join('');
}

function renderResults() {
  const resultsEl = document.getElementById('results');
  const q = state.search;
  if (!q) { resultsEl.innerHTML = ''; return; }
  const hits = state.visible.slice(0, 12);
  resultsEl.innerHTML = hits.length
    ? hits.map(rec => `<li data-id="${rec.id}">${esc(rec.name)}</li>`).join('')
    : '<li>Tidak ditemukan</li>';
}

function renderAccess() {
  const el = document.getElementById('accessList');
  const list = [...state.routes.values()].sort((a, b) => Number(a.jarak_jaringan_km) - Number(b.jarak_jaringan_km));
  if (!list.length) {
    el.innerHTML = '<p class="hint">Hasil analisis jaringan belum tersedia.</p>';
    return;
  }
  el.innerHTML = list.map((route, i) => {
    const detour = Number(route.detour_index);
    const cls = detour > 1.33 ? 'high' : detour >= 1.25 ? 'mid' : 'low';
    const active = state.selectedRouteId === Number(route.id) ? ' active' : '';
    return `<button class="access-row${active}" type="button" data-id="${Number(route.id)}">
      <span class="access-name">${i + 1}. ${esc(route.nama_kawasan)}</span>
      <span class="access-meta">
        <span>${esc(fmtKm(route.jarak_jaringan_km))} km jaringan</span>
        <span>&middot;</span><span>${esc(fmtKm(route.jarak_lurus_km))} km lurus</span>
        <span class="badge ${cls}">detour ${esc(detour.toFixed(2).replace('.', ','))}</span>
        <span>${esc(Math.round(Number(route.estimasi_menit)))} mnt</span>
      </span>
    </button>`;
  }).join('');
}

function renderLegend() {
  const statusRows = Object.entries(STATUS).map(([key, s]) => {
    const count = state.visible.filter(rec => (rec.props.status_koordinat || 'OK') === key).length;
    return `<div class="legend-row"><span class="sw" style="background:${s.color}"></span>${esc(s.label)} <span class="badge">${count}</span></div>`;
  }).join('');
  document.getElementById('legend').innerHTML = `
    ${statusRows}
    <div class="legend-row"><span class="sw sq" style="background:#ff7f0e55;box-shadow:0 0 0 1px #ff7f0e"></span>Zona buffer (slider)</div>
    <div class="legend-row"><span class="sw sq" style="background:#9fb6cf55;box-shadow:0 0 0 1px #6b7a8c"></span>Batas provinsi (jika tersedia)</div>
    <div class="legend-row"><span class="sw line" style="border-color:#2166ac"></span>Rute efisien (detour &lt; 1,25)</div>
    <div class="legend-row"><span class="sw line" style="border-color:#ef8a62"></span>Rute sedang (1,25&ndash;1,33)</div>
    <div class="legend-row"><span class="sw line" style="border-color:#b2182b"></span>Rute memutar (&gt; 1,33)</div>
    <p class="legend-note">Ukuran titik dapat dibuat proporsional terhadap jumlah tenant melalui panel filter.</p>`;
}

/* ---------- Muat data kawasan ---------- */
fetch(CONFIG.kawasanUrl).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(geo => {
  geo.features.forEach(f => {
    if (!f.geometry || f.geometry.type !== 'Point') return;
    const p = f.properties || {};
    const [lng, lat] = f.geometry.coordinates;
    const status = STATUS[p.status_koordinat] || STATUS.OK;
    const layer = L.circleMarker([lat, lng], {
      radius: 8, color: '#fff', weight: 2, fillColor: status.color, fillOpacity: 0.95,
      riseOnHover: true, bubblingMouseEvents: false
    });
    layer.bindPopup(() => popupHtml(p), { maxWidth: 320 });
    layer.bindTooltip(p.nama || 'Kawasan industri', { direction: 'top' });
    const rec = {
      id: Number(p.id), props: p, layer, lat, lng,
      name: p.nama || 'Tanpa nama',
      tenant: Number(p.jumlah_tenant) || 0,
      area: Number(p.luas_ha) || 0,
      year: Number(p.tahun_beroperasi) || 0
    };
    state.all.push(rec);
  });

  maxTenant = Math.max(...state.all.map(rec => rec.tenant), 1);
  initFilterUI();
  applyFilters({ fit: !state.hasInitialView });
  layerControl.addOverlay(kawasanGroup, 'Kawasan Industri (titik)');
  layerControl.addOverlay(bufferGroup, 'Zona Buffer (slider)');
  renderAccess();
}).catch(err => {
  document.getElementById('notice').textContent =
    'Gagal memuat data kawasan. Jalankan lewat web server (bukan buka file langsung). Detail: ' + err.message;
});

/* ---------- Muat rute hasil network analysis ---------- */
fetch(CONFIG.routeUrl).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(geo => {
  geo.features.forEach(f => {
    const p = f.properties || {};
    const id = Number(p.id);
    state.routes.set(id, p);
    const lyr = L.geoJSON(f, { style: () => routeStyle(p) });
    lyr.bindPopup(routePopupHtml(p), { maxWidth: 310 });
    lyr.on('click', () => {
      if (measuring) return;
      if (state.selectedRouteId !== id) selectRoute(id);
    });
    state.routeLayers.set(id, lyr);
    routeGroup.addLayer(lyr);
  });
  layerControl.addOverlay(routeGroup, 'Rute terpendek ke Tanjung Priok');
  renderAccess();
}).catch(err => {
  missing.push('Rute network analysis');
  document.getElementById('notice').textContent = 'Layer rute belum tersedia: ' + err.message;
});

/* ---------- Layer opsional hasil QGIS ---------- */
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
    // Pastikan titik kawasan tetap berada di atas poligon/garis.
    kawasanGroup.eachLayer(l => l.bringToFront && l.bringToFront());
  }).catch(() => {
    missing.push(cfg.name);
    document.getElementById('notice').textContent =
      'Layer belum tersedia di folder data/: ' + missing.join(', ') + '.';
  });
});

/* ---------- Filter UI ---------- */
function initFilterUI() {
  const sel = document.getElementById('province');
  const provinces = [...new Set(state.all.map(rec => rec.props.provinsi).filter(Boolean))]
    .sort((a, b) => provinceName(a).localeCompare(provinceName(b), 'id'));
  provinces.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p;
    opt.textContent = provinceName(p);
    sel.appendChild(opt);
  });
  if (state.province !== 'all' && !provinces.includes(state.province)) state.province = 'all';
  sel.value = state.province;

  const statusEl = document.getElementById('statusFilters');
  statusEl.innerHTML = Object.entries(STATUS).map(([key, s]) => `
    <label class="chip"><input type="checkbox" value="${key}" ${state.statuses.has(key) ? 'checked' : ''}>
      <span class="sw" style="background:${s.color}"></span>${esc(s.label)}
    </label>`).join('');

  document.getElementById('minTenant').value = state.minTenant;
  document.getElementById('minTenantVal').textContent = fmtInt.format(state.minTenant);

  const years = state.all.map(rec => rec.year).filter(Boolean);
  const yearEl = document.getElementById('minYear');
  if (years.length) {
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);
    yearEl.min = minYear;
    yearEl.max = maxYear;
    if (!state.minYear || state.minYear < minYear) state.minYear = minYear;
    if (state.minYear > maxYear) state.minYear = maxYear;
  }
  yearEl.value = state.minYear;
  document.getElementById('minYearVal').textContent = state.minYear;

  document.querySelectorAll('.seg button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.metric === state.metric);
  });
}

document.getElementById('province').addEventListener('change', e => {
  state.province = e.target.value;
  applyFilters();
});

document.getElementById('statusFilters').addEventListener('change', () => {
  state.statuses = new Set([...document.querySelectorAll('#statusFilters input:checked')].map(input => input.value));
  applyFilters();
});

const minTenantEl = document.getElementById('minTenant');
minTenantEl.addEventListener('input', () => {
  state.minTenant = Number(minTenantEl.value);
  document.getElementById('minTenantVal').textContent = fmtInt.format(state.minTenant);
  applyFilters();
});

const minYearEl = document.getElementById('minYear');
minYearEl.addEventListener('input', () => {
  state.minYear = Number(minYearEl.value);
  document.getElementById('minYearVal').textContent = state.minYear;
  applyFilters();
});

document.getElementById('scaleSymbols').addEventListener('change', e => {
  state.scaleSymbols = e.target.checked;
  state.visible.forEach(styleMarker);
  renderLegend();
});

document.getElementById('resetFilter').addEventListener('click', () => {
  state.province = 'all';
  state.statuses = new Set(Object.keys(STATUS));
  state.minTenant = 0;
  state.minYear = Number(minYearEl.min) || 0;
  state.search = '';
  state.scaleSymbols = false;
  document.getElementById('province').value = 'all';
  document.querySelectorAll('#statusFilters input').forEach(input => { input.checked = true; });
  document.getElementById('minTenant').value = 0;
  document.getElementById('minTenantVal').textContent = '0';
  minYearEl.value = state.minYear;
  document.getElementById('minYearVal').textContent = state.minYear;
  document.getElementById('search').value = '';
  document.getElementById('scaleSymbols').checked = false;
  applyFilters({ fit: true });
});

/* ---------- Pencarian ---------- */
document.getElementById('search').addEventListener('input', e => {
  state.search = e.target.value.trim().toLowerCase();
  applyFilters();
});

document.getElementById('results').addEventListener('click', e => {
  const li = e.target.closest('li[data-id]');
  if (!li) return;
  const rec = state.all.find(item => item.id === Number(li.dataset.id));
  if (!rec) return;
  flyToRecord(rec);
});

function flyToRecord(rec) {
  map.flyTo([rec.lat, rec.lng], Math.max(map.getZoom(), 11), { duration: 1.1 });
  map.once('moveend', () => rec.layer.openPopup());
  if (window.innerWidth < 720) document.getElementById('panel').classList.remove('open');
}

/* ---------- Peringkat ---------- */
document.getElementById('ranking').addEventListener('click', e => {
  const row = e.target.closest('.rank-row');
  if (!row) return;
  const rec = state.all.find(item => item.id === Number(row.dataset.id));
  if (rec) flyToRecord(rec);
});

document.querySelectorAll('.seg button').forEach(btn => {
  btn.addEventListener('click', () => {
    state.metric = btn.dataset.metric;
    document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('active', b === btn));
    renderRanking();
    syncHash();
  });
});

/* ---------- Aksesibilitas / rute ---------- */
function selectRoute(id) {
  const rid = Number(id);
  state.selectedRouteId = state.selectedRouteId === rid ? null : rid;
  state.routeLayers.forEach((lyr, key) => lyr.setStyle(routeStyle(state.routes.get(key), key === state.selectedRouteId)));
  renderAccess();

  const selected = state.routeLayers.get(state.selectedRouteId);
  if (!selected) return;
  const bounds = selected.getBounds();
  if (bounds.isValid()) map.flyToBounds(bounds.pad(0.25), { maxZoom: 11, duration: 0.9 });
  map.once('moveend', () => selected.openPopup());
}

document.getElementById('accessList').addEventListener('click', e => {
  const row = e.target.closest('.access-row');
  if (row) selectRoute(row.dataset.id);
});

document.getElementById('showRoutes').addEventListener('click', () => {
  const bounds = routeGroup.getBounds();
  if (bounds.isValid()) map.flyToBounds(bounds.pad(0.2), { maxZoom: 10, duration: 0.9 });
});

/* ---------- Slider buffer ---------- */
document.getElementById('radius').addEventListener('input', e => {
  document.getElementById('radiusVal').textContent = e.target.value;
  drawBuffers(+e.target.value);
});

/* ---------- Alat ukur jarak ---------- */
let measuring = false;
let measurePoints = [];
let measureDots = [];
let measureLine = null;
const measureBtn = document.getElementById('measureBtn');
const measureInfo = document.getElementById('measureInfo');
const measureVal = document.getElementById('measureVal');

const fmtDistance = meters => meters < 1000
  ? `${Math.round(meters)} m`
  : `${(meters / 1000).toFixed(2).replace('.', ',')} km`;

function updateMeasure() {
  const total = measurePoints.reduce((sum, point, i) => i ? sum + point.distanceTo(measurePoints[i - 1]) : 0, 0);
  measureVal.textContent = fmtDistance(total);
}

function clearMeasure() {
  measureDots.forEach(dot => map.removeLayer(dot));
  if (measureLine) map.removeLayer(measureLine);
  measurePoints = [];
  measureDots = [];
  measureLine = null;
  measureVal.textContent = '0 m';
}

function setMeasuring(on) {
  measuring = on;
  measureBtn.classList.toggle('active', on);
  measureBtn.textContent = on ? 'Selesai ukur (Esc)' : 'Ukur jarak di peta';
  measureInfo.hidden = !on;
  map.getContainer().classList.toggle('measuring', on);
  if (!on) clearMeasure();
}

measureBtn.addEventListener('click', () => setMeasuring(!measuring));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && measuring) setMeasuring(false);
});

map.on('click', e => {
  if (!measuring) return;
  measurePoints.push(e.latlng);
  measureDots.push(L.circleMarker(e.latlng, {
    radius: 4, color: '#1f4e8c', weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false
  }).addTo(map));
  if (measurePoints.length > 1) {
    if (!measureLine) measureLine = L.polyline(measurePoints, { color: '#1f4e8c', weight: 3, dashArray: '6 4' }).addTo(map);
    else measureLine.setLatLngs(measurePoints);
  }
  updateMeasure();
});

/* ---------- Ekspor CSV & bagikan tampilan ---------- */
function csvCell(value) {
  const s = String(value ?? '');
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

document.getElementById('exportCsv').addEventListener('click', () => {
  if (!state.visible.length) {
    showToast('Tidak ada data untuk diunduh.');
    return;
  }
  const head = ['id', 'nama', 'provinsi', 'status_koordinat', 'luas_ha', 'tahun_beroperasi',
    'jumlah_tenant', 'pengelola', 'catatan', 'jarak_jaringan_km', 'jarak_lurus_km', 'detour_index', 'estimasi_menit'];
  const rows = state.visible.map(rec => {
    const p = rec.props;
    const route = state.routes.get(rec.id) || {};
    return [p.id, p.nama, provinceName(p.provinsi), p.status_koordinat, p.luas_ha, p.tahun_beroperasi,
      p.jumlah_tenant, p.pengelola, p.catatan, route.jarak_jaringan_km, route.jarak_lurus_km,
      route.detour_index, route.estimasi_menit].map(csvCell).join(',');
  });
  const csv = '\ufeff' + [head.join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `kawasan_industri_filter_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
  showToast(`${state.visible.length} kawasan diekspor ke CSV.`);
});

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  setTimeout(() => { if (toast.textContent === message) toast.textContent = ''; }, 3500);
}

async function shareView() {
  syncHash();
  const url = location.href;
  try {
    await navigator.clipboard.writeText(url);
    showToast('Tautan tampilan disalin ke clipboard.');
  } catch (err) {
    window.prompt('Salin tautan tampilan ini:', url);
  }
}

document.getElementById('shareView').addEventListener('click', shareView);

/* ---------- Sinkronisasi state ke URL ---------- */
function syncHash() {
  const center = map.getCenter();
  const params = new URLSearchParams();
  params.set('z', map.getZoom().toFixed(2));
  params.set('lat', center.lat.toFixed(5));
  params.set('lng', center.lng.toFixed(5));
  params.set('prov', state.province);
  params.set('status', [...state.statuses].join(','));
  params.set('min', String(state.minTenant));
  params.set('year', String(state.minYear));
  params.set('metric', state.metric);
  try {
    history.replaceState(null, '', '#' + params.toString());
  } catch (err) {
    // Diabaikan bila browser membatasi History API (mis. saat dibuka via file://).
  }
}

map.on('moveend', syncHash);

/* ---------- Panel mobile ---------- */
document.getElementById('toggle').addEventListener('click', () => document.getElementById('panel').classList.toggle('open'));
