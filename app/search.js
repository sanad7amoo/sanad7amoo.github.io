/* البحث — نفس SearchActivity: بحث في المحلات + كلمات مشهورة + التصنيفات */
let S = { q: '', busy: 0 };
let CATS = [], CATMAP = {}, TIMER = null;

const like = s => encodeURIComponent('*' + s.replace(/[%_]/g, '') + '*');

function card(o) {
  const img = o.image_url || o.cover_url || '';
  const r = Number(o.rating || 0), rc = Number(o.ratings_count || 0);
  const cat = CATMAP[o.category_id] || '';
  const meta = [];
  if (cat) meta.push(cat);
  if (o.prep_minutes) meta.push(AR(o.prep_minutes) + ' دقيقة');
  return `<a class="bc" href="shop.html?id=${encodeURIComponent(o.id)}">
    <div class="ph">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : ''}</div>
    <div class="bd"><b>${esc(o.name)}</b>
      <div class="meta">
        <svg viewBox="0 0 24 24" fill="#FFB300"><path d="M12 2.4l2.9 6.1 6.7.9-4.9 4.7 1.2 6.6L12 17.5 6.1 20.7l1.2-6.6L2.4 9.4l6.7-.9z"/></svg>
        <span>${rc ? arNum(r, 1) : '—'}</span>
        ${rc ? `<i>(${AR(rc)})</i>` : ''}
        ${meta.length ? `<i>•</i><span>${esc(meta.join(' • '))}</span>` : ''}
      </div>
    </div></a>`;
}

function paintQuick(words) {
  const box = document.getElementById('quick');
  const chips = (words || []).slice(0, 8).map(w => `<button data-w="${esc(w)}">${esc(w)}</button>`).join('');
  box.innerHTML = `
    ${chips ? `<div class="popt">الأكثر بحثًا</div><div class="pops">${chips}</div>` : ''}
    <div class="cats">${CATS.map(c => `<a href="category.html?id=${encodeURIComponent(c.id)}">${esc(c.name)}</a>`).join('')}</div>
    <a class="more" href="explore.html">دوّر في دليل الأرقام (دكاترة، صنايعية، خدمات)</a>`;
}

async function run() {
  const q = S.q.trim();
  const res = document.getElementById('res');
  const quick = document.getElementById('quick');
  document.getElementById('clr').hidden = !q;
  if (!q) { quick.style.display = 'block'; res.innerHTML = ''; return; }
  quick.style.display = 'none';
  const mine = ++S.busy;
  res.innerHTML = '<div class="hint">بندوّر…</div>';
  try {
    const [byName, cats] = await Promise.all([
      rest(`/businesses?select=id,name,image_url,cover_url,rating,ratings_count,prep_minutes,open_state,category_id,description&status=eq.published&or=(name.ilike.${like(q)},description.ilike.${like(q)})&limit=40`).catch(() => []),
      rest(`/categories?select=id,name&name=ilike.${like(q)}&limit=20`).catch(() => [])
    ]);
    let rows = Array.isArray(byName) ? byName.slice() : [];
    if (Array.isArray(cats) && cats.length) {
      const ids = cats.map(c => c.id).join(',');
      const byCat = await rest(`/businesses?select=id,name,image_url,cover_url,rating,ratings_count,prep_minutes,open_state,category_id,description&status=eq.published&category_id=in.(${ids})&limit=40`).catch(() => []);
      (byCat || []).forEach(b => { if (!rows.some(x => x.id === b.id)) rows.push(b); });
    }
    if (mine !== S.busy) return;
    rows.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    res.innerHTML = rows.length
      ? `<div class="cnt">${AR(rows.length)} نتيجة لـ «${esc(q)}»</div><div class="grid">${rows.map(card).join('')}</div>
         <a class="more" href="explore.html?q=${encodeURIComponent(q)}">شوف «${esc(q)}» في دليل الأرقام</a>`
      : `<div class="hint">مفيش نتايج لـ «${esc(q)}» في المحلات.<br><a href="explore.html?q=${encodeURIComponent(q)}" style="color:#F2740A;font-weight:900">جرّب تدوّر في دليل الأرقام</a></div>`;
  } catch (e) {
    if (mine === S.busy) res.innerHTML = '<div class="hint">مش قادرين نبحث دلوقتي — جرّب تاني.</div>';
  }
}

document.getElementById('q').addEventListener('input', e => {
  S.q = e.target.value;
  clearTimeout(TIMER);
  TIMER = setTimeout(run, 260);
});
document.getElementById('clr').addEventListener('click', () => {
  S.q = ''; document.getElementById('q').value = ''; document.getElementById('q').focus(); run();
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-w]');
  if (b) { S.q = b.dataset.w; document.getElementById('q').value = S.q; run(); }
});

(async function boot() {
  navBar('home');
  try {
    const cs = await rest('/categories?select=id,name&limit=400');
    CATS = (cs || []).filter(c => c.name);
    CATS.forEach(c => { CATMAP[c.id] = c.name; });
  } catch (e) { CATS = []; }
  let words = [];
  try {
    const p = await rpc('api_popular_list', { p_city: CITY });
    words = (p || []).map(x => x.word).filter(Boolean);
  } catch (e) { words = []; }
  paintQuick(words);
  const P = new URLSearchParams(location.search).get('q');
  if (P) { S.q = P; document.getElementById('q').value = P; }
  document.getElementById('q').focus();
  if (S.q) run();
})();
