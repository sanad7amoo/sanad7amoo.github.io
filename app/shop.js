/* صفحة المحل — نفس بروفايل المحل في التطبيق (DalilShop) — بتشتغل بـ id أو b=slug */
let ID = (qs('id') || '').trim();
const SLUG = (qs('b') || qs('slug') || '').trim();
let BIZ = null, PRODS = [], CART = [], COUPONS = [], CP_GENERAL = false, CART_KEY = '', LOADING = true;
let ZONES = [];

const pin = '<svg viewBox="0 0 24 24" fill="none" stroke="#F2740A" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>';
const clock = '<svg viewBox="0 0 24 24" fill="none" stroke="#F2740A" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3.2 2"/></svg>';
const truck = '<svg viewBox="0 0 24 24" fill="none" stroke="#F2740A" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 7.5h10v9h-10zM12.5 11h4l3 3v2.5h-7z"/><circle cx="6.5" cy="18.5" r="1.6"/><circle cx="16.5" cy="18.5" r="1.6"/></svg>';
const ROSETTE = '<svg class="vrf" viewBox="0 0 24 24" fill="#1D9BF0"><path d="M12 1.6l2.5 2 3.2-.3.9 3.1 2.7 1.7-1.2 3 1.2 3-2.7 1.7-.9 3.1-3.2-.3-2.5 2-2.5-2-3.2.3-.9-3.1L2.7 15l1.2-3-1.2-3 2.7-1.7.9-3.1 3.2.3z"/><path d="M10.8 15.6l-2.7-2.7 1.3-1.3 1.4 1.4 3.6-3.6 1.3 1.3z" fill="#fff"/></svg>';

function saveCart() { if (CART_KEY) localStorage.setItem(CART_KEY, JSON.stringify(CART)); paintCart(); }
const qtyOf = id => (CART.find(x => x.product_id === id) || {}).qty || 0;
function cartTotals() { let n = 0, t = 0; CART.forEach(i => { n += i.qty; t += i.qty * Number(i.price || 0); }); return { n, total: t }; }

function addItem(p) {
  const f = CART.find(x => x.product_id === p.id);
  if (f) f.qty += 1;
  else CART.push({ product_id: p.id, name: p.name, price: Number(p.price || 0), qty: 1, image: p.image_url || '' });
  saveCart();
}
function decItem(id) {
  const i = CART.findIndex(x => x.product_id === id);
  if (i < 0) return;
  CART[i].qty -= 1;
  if (CART[i].qty <= 0) CART.splice(i, 1);
  saveCart();
}

function paintCart() {
  const { n, total } = cartTotals();
  const bar = document.getElementById('cartbar');
  const main = document.querySelector('main.scroll');
  if (!n) { bar.classList.remove('show'); bar.innerHTML = ''; if (main) main.style.paddingBottom = 'calc(300rem + env(safe-area-inset-bottom))'; return; }
  bar.classList.add('show');
  if (main) main.style.paddingBottom = 'calc(430rem + env(safe-area-inset-bottom))';
  bar.innerHTML = `<b>${AR(n)} أصناف • ${AR(total)} ج.م</b><a href="/app/cart.html?shop=${encodeURIComponent(ID)}">اعرض السلة</a>`;
}

function menuItem(p) {
  const q = qtyOf(p.id);
  const sold = p.sold_out || p.is_active === false;
  return `<div class="mi ${sold ? 'sold' : ''}">
    ${p.image_url ? `<img src="${esc(p.image_url)}" alt="" loading="lazy">` : '<img alt="">'}
    <div class="in"><b>${esc(p.name)}</b>
      ${p.description ? `<p>${esc(p.description)}</p>` : ''}
      <div class="pr">${AR(p.price)} ج.م${sold ? ' • خلص' : ''}</div></div>
    ${sold ? '' : (q ? `<div class="qty"><button data-dec="${p.id}">−</button><b>${AR(q)}</b><button data-inc="${p.id}">+</button></div>`
                    : `<button class="add" data-inc="${p.id}">+</button>`)}
  </div>`;
}

function render() {
  const b = BIZ || {};
  const st = String(b.open_state || '').toLowerCase();
  const cat = b._cat || '';
  const w = waNum(b);
  const logo = b.logo_url || b.image_url || '';
  const initial = (b.name || 'س').trim().charAt(0);
  const dir = (b.lat && b.lon) ? `https://maps.google.com/?q=${b.lat},${b.lon}` : '';

  document.getElementById('top').innerHTML = `
    <div class="shead">
      <div class="stop">
        <a class="back" href="/app/explore.html" aria-label="رجوع">${IC.back}</a>
        <span class="spacer"></span>
        <button id="share" type="button" aria-label="مشاركة"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3"/></svg></button>
      </div>
      <div class="logo">${logo ? `<img src="${esc(logo)}" alt="${esc(b.name || '')}">` : `<b>${esc(initial)}</b>`}</div>
      <h1>${esc(b.name || '')}${b.is_verified ? ROSETTE : ''}</h1>
      <div class="meta">
        ${cat ? `<span>${esc(cat)}</span><i class="dot">•</i>` : ''}
        ${b.ratings_count ? `<span class="rt">${IC.star.replace('<svg', '<svg style="width:22rem;height:22rem"')} ${arNum(b.rating, 1)}</span><i class="dot">•</i>` : ''}
        ${b.prep_minutes ? `<span>${AR(b.prep_minutes)} دقيقة</span>` : ''}
      </div>
      ${st ? `<div class="st ${st === 'open' ? 'on' : 'closed'}">${st === 'open' ? '<i></i> مفتوح الآن' : 'مقفول دلوقتي'}</div>` : ''}
    </div>`;

  const lines = [];
  if (b.address) lines.push(`<div class="line">${pin}<span>${esc(b.address)}</span></div>`);
  if (b.opening_hours) lines.push(`<div class="line">${clock}<span>${esc(b.opening_hours)}</span></div>`);
  if (b.has_delivery) lines.push(`<div class="line">${truck}<span>توصيل متاح${b.min_order ? ' • أقل أوردر ' + AR(b.min_order) + ' ج.م' : ''}</span></div>`);

  const socials = [];
  if (b.facebook) socials.push(`<a href="${esc(b.facebook)}" target="_blank" rel="noopener" aria-label="فيسبوك"><svg viewBox="0 0 24 24" fill="#1877F2"><path d="M13.5 21v-7h2.4l.4-2.8h-2.8V9.4c0-.8.2-1.4 1.4-1.4h1.5V5.5c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2H8.2V14h2.3v7z"/></svg></a>`);
  if (b.instagram) socials.push(`<a href="${esc(b.instagram)}" target="_blank" rel="noopener" aria-label="إنستجرام"><svg viewBox="0 0 24 24" fill="none" stroke="#E1306C" stroke-width="1.9"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5.4"/><circle cx="12" cy="12" r="4.1"/><circle cx="17.2" cy="6.8" r="1.1" fill="#E1306C" stroke="none"/></svg></a>`);
  if (b.tiktok) socials.push(`<a href="${esc(b.tiktok)}" target="_blank" rel="noopener" aria-label="تيك توك"><svg viewBox="0 0 24 24" fill="#111"><path d="M13.1 2h2.7c.2 2 1.5 3.5 3.5 3.8v2.7c-1.3 0-2.5-.4-3.5-1.2v6.8c0 3.4-2.5 5.8-5.7 5.8S4.4 17.5 4.4 14.1c0-3.1 2.3-5.6 5.4-5.8v2.8c-1.6.2-2.7 1.5-2.7 3 0 1.7 1.3 3 3 3s3-1.3 3-3V2z"/></svg></a>`);
  if (b.website) socials.push(`<a href="${esc(b.website)}" target="_blank" rel="noopener" aria-label="الموقع"><svg viewBox="0 0 24 24" fill="none" stroke="#14224A" stroke-width="1.8"><circle cx="12" cy="12" r="8.6"/><path d="M3.6 12h16.8M12 3.4c2.4 2.4 3.6 5.4 3.6 8.6S14.4 18.2 12 20.6C9.6 18.2 8.4 15.2 8.4 12S9.6 5.8 12 3.4z"/></svg></a>`);

  document.getElementById('body').innerHTML = `
    <div class="infocard">
      ${lines.join('')}
      ${b.description ? `<div class="line"><span style="color:#5A6579">${esc(b.description)}</span></div>` : ''}
      ${socials.length ? `<div class="socials">${socials.join('')}</div>` : ''}
      <div class="acts">
        ${b.phone ? `<a class="call" href="tel:${esc(b.phone)}">${IC.call} اتصل</a>` : ''}
        ${w ? `<a class="wa" href="https://wa.me/${w}" target="_blank" rel="noopener">${IC.wa} واتساب</a>` : ''}
        ${dir ? `<a class="dir" href="${dir}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/></svg> اتجاهات</a>` : ''}
      </div>
    </div>
    ${COUPONS.length ? `<div class="cpwrap">
      <div class="mtitle"><b>${CP_GENERAL ? 'كوبونات متاحة' : 'كوبونات المحل'}</b><span>${AR(COUPONS.length)} كوبون</span></div>
      <div class="cps">${COUPONS.map(c => {
        const val = String(c.value_type) === 'percent' ? (AR(c.value) + '%') : (AR(c.value) + ' ج.م');
        return `<button class="cp" data-cp="${esc(c.code)}" data-cpt="${esc(c.title || '')}">
          <b>${esc(c.title || c.code)}</b>
          <span>خصم ${val}${Number(c.min_order) > 0 ? ' • من ' + AR(c.min_order) + ' ج.م' : ''}</span>
          <i>${esc(c.code)}</i>
          ${c.is_admin ? '<em class="cpb">كوبون عام</em>' : ''}
        </button>`;
      }).join('')}</div>
    </div>` : ''}
    <div class="mtitle"><b>المنيو</b><span>${LOADING ? '' : AR(PRODS.length) + ' صنف'}</span></div>
    <div class="menu">${LOADING ? '<div class="box"><p>بنحمّل المنيو…</p></div>' : (PRODS.length ? PRODS.map(menuItem).join('') : '<div class="box"><p>المنيو لسه مش مرفوع.</p></div>')}</div>`;

  const sh = document.getElementById('share');
  if (sh) sh.addEventListener('click', share);

  paintCart();
}

async function share() {
  const url = location.href;
  const data = { title: (BIZ && BIZ.name) || 'سند', text: (BIZ && BIZ.name) || '', url };
  try {
    if (navigator.share) { await navigator.share(data); return; }
    await navigator.clipboard.writeText(url);
    toast('اتنسخ لينك المحل');
  } catch (e) {}
}
function toast(msg) {
  let t = document.getElementById('tst');
  if (!t) { t = document.createElement('div'); t.id = 'tst'; document.body.appendChild(t); }
  t.textContent = msg; t.className = 'on';
  setTimeout(() => { t.className = ''; }, 2200);
}

document.addEventListener('click', e => {
  const cp = e.target.closest('[data-cp]');
  if (cp) {
    localStorage.setItem('sanad_coupon_' + ID, JSON.stringify({ code: cp.dataset.cp, title: cp.dataset.cpt, discount: 0 }));
    cp.classList.add('picked');
    const t = cp.querySelector('i'); if (t) t.textContent = 'اتحفظ — هيتطبق في السلة';
    return;
  }
  const inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]');
  if (inc) { const p = PRODS.find(x => x.id === inc.dataset.inc); if (p) { addItem(p); render(); } }
  if (dec) { decItem(dec.dataset.dec); render(); }
});

/* بنجيب المحل نفسه في طلب واحد — البيانات الأساسية بترسم على طول والمنيو بعده */
async function resolveBiz() {
  if (ID) {
    const r = await rest(`/businesses?select=*&id=eq.${encodeURIComponent(ID)}&limit=1`);
    return (r && r[0]) || null;
  }
  if (!SLUG) return null;
  try {
    const r = await rpc('api_public_business', { p_slug: SLUG });
    const b = Array.isArray(r) ? r[0] : r;
    if (b && b.id) return b;
  } catch (e) {}
  try { const r = await rest(`/businesses?select=*&slug=eq.${encodeURIComponent(SLUG)}&limit=1`); if (r[0]) return r[0]; } catch (e) {}
  try { const r = await rest(`/businesses?select=*&short_code=eq.${encodeURIComponent(String(SLUG).toLowerCase())}&limit=1`); if (r[0]) return r[0]; } catch (e) {}
  return null;
}

function notFound(msg) {
  document.getElementById('top').innerHTML = '';
  document.getElementById('body').innerHTML = `<div class="notfound"><b>المحل مش موجود</b>
    <p>${esc(msg || 'يمكن اللينك قديم أو المحل اتشال من سند.')}</p>
    <a href="/app/explore.html">اتفرج على المحلات</a></div>`;
}

(async function boot() {
  navBar('home');
  BIZ = await resolveBiz();
  if (!BIZ || !BIZ.id) {
    if (/^[a-z0-9]{3,12}$/i.test(SLUG)) { location.replace('/shop.html?c=' + encodeURIComponent(SLUG.toLowerCase())); return; }
    notFound(SLUG ? 'مفيش محل باللينك ده.' : 'اللينك ناقص — افتح صفحة المحل من لينكها الصح.');
    return;
  }
  ID = BIZ.id;
  if (!BIZ._cat && BIZ.category) BIZ._cat = BIZ.category;
  if (!BIZ.rating && BIZ.rating_avg) BIZ.rating = BIZ.rating_avg;
  if (!BIZ.ratings_count && BIZ.rating_count) BIZ.ratings_count = BIZ.rating_count;
  CART_KEY = 'sanad_cart_' + ID;
  try { const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); CART = Array.isArray(raw) ? raw : []; } catch (e) { CART = []; }

  document.title = (BIZ.name || 'المحل') + ' | سند';
  render();   // الهيدر والاسم والمعلومات أول حاجة

  try {
    const [prods, rate] = await Promise.all([
      rest(`/business_products?select=*&business_id=eq.${encodeURIComponent(ID)}&order=sort_order.asc`).catch(() => []),
      rpc('business_rating_summary', { p_business_id: ID }).catch(() => [])
    ]);
    if (rate && rate[0]) { BIZ.rating = rate[0].avg_rating || BIZ.rating; BIZ.ratings_count = rate[0].ratings_count || BIZ.ratings_count; }
    PRODS = (prods || []).filter(p => !p.archived_at);
    LOADING = false;
    render();   // المنيو بيظهر أول ما يوصل، والكوبونات بعد كده
    if (BIZ.category_id && !BIZ._cat) {
      try { const c = await rest(`/categories?select=id,name&id=eq.${BIZ.category_id}`); BIZ._cat = (c[0] || {}).name || ''; } catch (e) {}
    }
    try { const cs = await rpc('api_business_coupons', { p_business_id: ID }); COUPONS = (Array.isArray(cs) ? cs : []).map(c => Object.assign({}, c, { is_admin: false })); } catch (e) { COUPONS = []; }
    if (!COUPONS.length) {
      try {
        const hc = await rpc('api_home_coupons', { p_city_id: CITY_ID });
        COUPONS = (Array.isArray(hc) ? hc : []).filter(c => !c.business_id || c.is_admin === true).slice(0, 2).map(c => Object.assign({}, c, { is_admin: true }));
      } catch (e) { COUPONS = []; }
    }
    CP_GENERAL = COUPONS.length > 0 && COUPONS.every(c => c.is_admin);
  } catch (err) {}
  LOADING = false;
  render();
})();
