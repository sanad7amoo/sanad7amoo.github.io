/* الخريطة — نفس DalilMap: OSM، ماركر لكل محل، شيبس تصنيفات، موقعي، كارت سفلي */
const TS = 256;
const mapEl = document.getElementById('map');
let Z = 14, CEN = { lat: 28.8245, lon: 30.8760 };  // سمسطا
let BIZ = [], CATS = [], FILTER = 0, SEL = null, ME = null;

function project(lat, lon, z) {
  const n = Math.pow(2, z) * TS;
  const x = (lon + 180) / 360 * n;
  const s = Math.min(Math.max(Math.sin(lat * Math.PI / 180), -0.9999), 0.9999);
  const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
  return { x, y };
}
function unproject(x, y, z) {
  const n = Math.pow(2, z) * TS;
  const lon = x / n * 360 - 180;
  const yy = 0.5 - y / n;
  const lat = 90 - 360 * Math.atan(Math.exp(-yy * 2 * Math.PI)) / Math.PI;
  return { lat, lon };
}

function draw() {
  const w = mapEl.clientWidth, h = mapEl.clientHeight;
  const cp = project(CEN.lat, CEN.lon, Z);
  const left = cp.x - w / 2, top = cp.y - h / 2;
  const x0 = Math.floor(left / TS), x1 = Math.floor((left + w) / TS);
  const y0 = Math.floor(top / TS), y1 = Math.floor((top + h) / TS);
  const max = Math.pow(2, Z) - 1;
  let html = '';
  for (let tx = x0; tx <= x1; tx++) {
    for (let ty = y0; ty <= y1; ty++) {
      if (ty < 0 || ty > max) continue;
      const wx = ((tx % (max + 1)) + (max + 1)) % (max + 1);
      const sx = Math.round(tx * TS - left), sy = Math.round(ty * TS - top);
      html += `<img class="tile" src="https://tile.openstreetmap.org/${Z}/${wx}/${ty}.png" style="left:${sx}px;top:${sy}px" alt="" loading="lazy">`;
    }
  }
  const list = FILTER ? BIZ.filter(b => String(b.category_id) === String(FILTER)) : BIZ;
  list.forEach(b => {
    if (!b.lat || !b.lon) return;
    const p = project(+b.lat, +b.lon, Z);
    const sx = Math.round(p.x - left), sy = Math.round(p.y - top);
    if (sx < -60 || sy < -60 || sx > w + 60 || sy > h + 60) return;
    const img = b.logo_url || b.image_url || '';
    html += `<button class="mk ${SEL && SEL.id === b.id ? 'on' : ''} ${img ? '' : 'plain'}" data-id="${esc(b.id)}" style="left:${sx}px;top:${sy}px">
      <span class="mkf"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><path d="M4 10l1.6-4h12.8L20 10"/><path d="M5 10v8h14v-8"/><path d="M9.6 18v-4.4h4.8V18"/></svg></span>${img ? `<img src="${esc(img)}" alt="" onerror="this.remove()">` : ''}</button>`;
  });
  if (ME) {
    const p = project(ME.lat, ME.lon, Z);
    html += `<div class="me" style="left:${Math.round(p.x - left)}px;top:${Math.round(p.y - top)}px"></div>`;
  }
  mapEl.innerHTML = html;
  const n = list.filter(b => b.lat && b.lon).length;
  document.getElementById('cnt').textContent = n ? `${AR(n)} محل على الخريطة` : 'مفيش محلات على الخريطة لسه';
}

/* سحب */
let drag = null;
mapEl.addEventListener('pointerdown', e => {
  if (e.target.closest('.mk')) return;
  drag = { x: e.clientX, y: e.clientY, lat: CEN.lat, lon: CEN.lon };
  mapEl.classList.add('grabbing');
  mapEl.setPointerCapture(e.pointerId);
});
mapEl.addEventListener('pointermove', e => {
  if (!drag) return;
  const cp = project(drag.lat, drag.lon, Z);
  const p = unproject(cp.x - (e.clientX - drag.x), cp.y - (e.clientY - drag.y), Z);
  CEN = p;
  draw();
});
mapEl.addEventListener('pointerup', () => { drag = null; mapEl.classList.remove('grabbing'); });
mapEl.addEventListener('pointercancel', () => { drag = null; mapEl.classList.remove('grabbing'); });

/* زوم */
function zoom(d) { Z = Math.min(18, Math.max(11, Z + d)); draw(); }
document.getElementById('zin').addEventListener('click', () => zoom(1));
document.getElementById('zout').addEventListener('click', () => zoom(-1));
mapEl.addEventListener('dblclick', e => { e.preventDefault(); zoom(1); });

/* ماركر */
mapEl.addEventListener('click', e => {
  const mk = e.target.closest('.mk');
  if (!mk) return;
  const b = BIZ.find(x => String(x.id) === mk.dataset.id);
  if (!b) return;
  SEL = b; draw(); openCard(b);
});

function openCard(b) {
  const card = document.getElementById('mcard');
  const w = waNum(b);
  const cat = (CATS.find(c => String(c.id) === String(b.category_id)) || {}).name || '';
  const img = b.logo_url || b.image_url || '';
  const dir = (b.lat && b.lon) ? `https://maps.google.com/?q=${b.lat},${b.lon}` : '';
  card.innerHTML = `<button class="x" type="button" aria-label="قفل">×</button>
    <div class="hd">
      ${img ? `<img src="${esc(img)}" alt="">` : `<span class="ini">${esc((b.name || 'س').charAt(0))}</span>`}
      <div class="in"><b>${esc(b.name)}</b>
        <span>${esc([cat, b.ratings_count ? arNum(b.rating, 1) + ' ★' : '', b.open_state === 'open' ? 'مفتوح الآن' : ''].filter(Boolean).join(' • '))}</span></div>
    </div>
    <div class="acts">
      <a class="go" href="shop.html?id=${encodeURIComponent(b.id)}">افتح المحل</a>
      ${w ? `<a class="wa" href="https://wa.me/${w}" target="_blank" rel="noopener">${IC.wa} واتساب</a>` : ''}
      ${b.phone ? `<a class="call" href="tel:${esc(b.phone)}">${IC.call} اتصل</a>` : ''}
    </div>`;
  card.querySelector('.x').addEventListener('click', () => { card.classList.remove('on'); SEL = null; draw(); });
  requestAnimationFrame(() => card.classList.add('on'));
}

/* موقعي */
document.getElementById('loc').addEventListener('click', () => {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(pos => {
    ME = { lat: pos.coords.latitude, lon: pos.coords.longitude };
    CEN = { lat: ME.lat, lon: ME.lon };
    Z = Math.max(Z, 15);
    draw();
  }, () => {}, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
});

/* تظبيط الخريطة على المحلات (زي ما التطبيق بيفتح على سمسطا) */
function fitBounds(list) {
  if (!list || !list.length) return;
  const lats = list.map(b => +b.lat), lons = list.map(b => +b.lon);
  const minLat = Math.min.apply(null, lats), maxLat = Math.max.apply(null, lats);
  const minLon = Math.min.apply(null, lons), maxLon = Math.max.apply(null, lons);
  const w = Math.max(240, mapEl.clientWidth), h = Math.max(320, mapEl.clientHeight - 180);
  let z = 12;
  for (let zz = 17; zz >= 10; zz--) {
    const a = project(minLat, minLon, zz), b = project(maxLat, maxLon, zz);
    if (Math.abs(b.x - a.x) <= w - 90 && Math.abs(b.y - a.y) <= h - 90) { z = zz; break; }
  }
  CEN = { lat: (minLat + maxLat) / 2, lon: (minLon + maxLon) / 2 };
  Z = Math.min(z, 16);
}

/* بيانات */
(async function boot() {
  navBar('map');
  try {
    const [rows, cats] = await Promise.all([
      rest('/businesses?select=id,name,slug,category_id,lat,lon,logo_url,image_url,rating,ratings_count,open_state,phone,whatsapp&status=eq.published&lat=not.is.null&lon=not.is.null&limit=400'),
      rest('/categories?select=id,name&limit=400').catch(() => [])
    ]);
    BIZ = (rows || []).filter(b => b.lat && b.lon);
    CATS = (cats || []).filter(c => c.name);
    const used = new Set(BIZ.map(b => String(b.category_id)));
    const chips = CATS.filter(c => used.has(String(c.id))).slice(0, 10);
    document.getElementById('chips').innerHTML =
      `<button data-c="0" class="on">الكل</button>` +
      chips.map(c => `<button data-c="${esc(c.id)}">${esc(c.name)}</button>`).join('');
    document.getElementById('chips').addEventListener('click', e => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      FILTER = +b.dataset.c;
      [...document.querySelectorAll('#chips button')].forEach(x => x.classList.toggle('on', x === b));
      const card = document.getElementById('mcard'); card.classList.remove('on'); SEL = null;
      draw();
    });
    fitBounds(BIZ);
    draw();
  } catch (e) {
    document.getElementById('cnt').textContent = 'مش قادرين نجيب المحلات دلوقتي';
  }
})();
window.addEventListener('resize', draw);
