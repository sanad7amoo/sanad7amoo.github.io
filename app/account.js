/* حسابي — نفس Supabase auth بتاع DalilAccount */
const SKEY = 'sanad_session';
const getS = () => { try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } };
const setS = s => localStorage.setItem(SKEY, JSON.stringify(s));
const clearS = () => localStorage.removeItem(SKEY);
const token = () => { const s = getS(); return s && s.access_token ? s.access_token : ''; };
const uid = () => { const s = getS(); return s && s.user ? s.user.id : ''; };
let MODE = 'in';
let ADDRS = [];
const deviceId = () => {
  let d = localStorage.getItem('sanad_device');
  if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : 'dev-' + Date.now() + '-' + Math.random().toString(16).slice(2)); localStorage.setItem('sanad_device', d); }
  return d;
};

async function authPost(path, body) {
  const r = await fetch(SB + path, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  });
  const txt = await r.text();
  let j = null; try { j = JSON.parse(txt); } catch (e) {}
  return { ok: r.ok, status: r.status, j, txt };
}
function msgFor(j, status) {
  const m = (j && (j.error_description || j.msg || j.message || j.error)) || '';
  if (/Invalid login credentials/i.test(m)) return 'الإيميل أو الباسورد غلط';
  if (/already registered|User already/i.test(m)) return 'الإيميل ده متسجّل قبل كده';
  if (/Password should be/i.test(m)) return 'الباسورد لازم ٦ حروف على الأقل';
  if (/valid email/i.test(m)) return 'اكتب إيميل صحيح';
  if (/Email not confirmed/i.test(m)) return 'لازم تأكيد الإيميل الأول';
  return m || ('حصلت مشكلة (' + status + ')');
}

function loggedOut() {
  document.getElementById('an').textContent = 'حسابي';
  document.getElementById('ap').textContent = 'سجّل دخولك عشان طلباتك ومفضّلاتك تتحفظ';
  document.getElementById('body').innerHTML = `
    <div class="tabs">
      <button data-mode="in" class="${MODE === 'in' ? 'on' : ''}">تسجيل الدخول</button>
      <button data-mode="up" class="${MODE === 'up' ? 'on' : ''}">حساب جديد</button>
    </div>
    <div class="box">
      ${MODE === 'up' ? `<label>الاسم</label><input id="nm" placeholder="اسمك بالكامل">
      <label>الموبايل</label><input id="ph" inputmode="tel" placeholder="01xxxxxxxxx">` : ''}
      <label>الإيميل</label><input id="em" inputmode="email" placeholder="you@example.com">
      <label>الباسورد</label><input id="pw" type="password" placeholder="••••••">
      <button class="go" id="go">${MODE === 'in' ? 'دخول' : 'إنشاء الحساب'}</button>
      <div class="err" id="err"></div>
      <div class="ok" id="ok"></div>
    </div>`;
}

function loggedIn(s) {
  const u = s.user || {};
  const md = u.user_metadata || {};
  const name = md.name || md.full_name || (u.email || '').split('@')[0];
  document.getElementById('an').textContent = name;
  document.getElementById('ap').textContent = [md.phone, u.email].filter(Boolean).join(' • ');
  document.getElementById('body').innerHTML = `
    <div class="menu">
      <button class="mi" id="editProf" type="button"><span class="ic">${'<svg viewBox="0 0 24 24" fill="none" stroke="#F2740A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10-10-4-4L4 16z"/><path d="M14.5 5.5l4 4"/></svg>'}</span><b>تعديل بياناتي</b>${chev()}</button>
      <a class="mi" href="orders.html"><span class="ic">${'<svg viewBox="0 0 24 24" fill="none" stroke="#F2740A" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3.4h12v17.2l-3-1.9-3 1.9-3-1.9-3 1.9z"/><path d="M9.2 8.4h5.6M9.2 12.2h5.6" stroke-linecap="round"/></svg>'}</span><b>طلباتي</b>${chev()}</a>
      <a class="mi" href="favs.html"><span class="ic">${'<svg viewBox="0 0 24 24" fill="none" stroke="#F2740A" stroke-width="1.8"><path d="M12 20.3l-1.4-1.3C5.4 14.4 2 11.3 2 7.6 2 4.7 4.3 2.4 7.2 2.4c1.6 0 3.1.7 4.1 1.9 1-1.2 2.5-1.9 4.1-1.9C18.3 2.4 20.6 4.7 20.6 7.6c0 3.7-3.4 6.8-8.6 11.4z"/></svg>'}</span><b>المفضلة</b>${chev()}</a>
      <a class="mi" href="notifications.html"><span class="ic">${'<svg viewBox="0 0 24 24" fill="none" stroke="#F2740A" stroke-width="1.8" stroke-linecap="round"><path d="M18 8a6 6 0 1 0-12 0c0 6-2.4 7-2.4 7h16.8S18 14 18 8"/><path d="M10.3 20.5a2 2 0 0 0 3.4 0"/></svg>'}</span><b>الإشعارات</b>${chev()}</a>
    </div>
    <div class="box"><div class="abox-hd"><label style="margin:0">عناويني</label><button class="add-addr" id="addAddr" type="button">+ ضيف عنوان</button></div><div id="addrs"><div class="err" style="color:#7C8798;font-weight:600">بنحمّل…</div></div></div>
    <div class="menu"><button class="mi out" id="out"><span class="ic">${'<svg viewBox="0 0 24 24" fill="none" stroke="#B3261E" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H15"/><path d="M14 12h7M18 8.5l3.5 3.5L18 15.5"/></svg>'}</span><b>تسجيل الخروج</b></button></div>`;
  loadAddrs();
}
const chev = () => '<svg class="ch" viewBox="0 0 24 24" fill="none" stroke="#C3C9D4" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';

async function loadAddrs() {
  const box = document.getElementById('addrs');
  try {
    const r = await fetch(SB + '/rest/v1/addresses?select=id,label,address,zone_id,details,is_default&order=is_default.desc', {
      headers: { apikey: KEY, Authorization: 'Bearer ' + token() }
    });
    const a = await r.json();
    ADDRS = a || [];
    box.innerHTML = ADDRS.length
      ? ADDRS.map(x => `<div class="addr">
          <div style="flex:1;min-width:0"><b>${esc(x.label || 'عنوان')}${x.is_default ? ' <i class="def">افتراضي</i>' : ''}</b><span>${esc([x.address, x.details].filter(Boolean).join(' — '))}</span></div>
          <div class="addr-act">
            ${x.is_default ? '' : `<button type="button" data-def="${esc(x.id)}" title="خليه افتراضي">افتراضي</button>`}
            <button type="button" class="del" data-del="${esc(x.id)}" title="امسح">×</button>
          </div>
        </div>`).join('')
      : '<div style="font-size:calc(20rem*var(--t));font-weight:600;color:#7C8798">مفيش عناوين محفوظة لسه — ضيف عنوانك عشان الطلب يوصلك أسرع.</div>';
  } catch (e) {
    box.innerHTML = '<div style="font-size:calc(20rem*var(--t));font-weight:600;color:#7C8798">مش قادرين نجيب العناوين</div>';
  }
}

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-mode]');
  if (t) { MODE = t.dataset.mode; loggedOut(); return; }
  if (e.target.closest('#out')) { clearS(); loggedOut(); return; }
  if (e.target.closest('#go')) {
    const err = document.getElementById('err'), ok = document.getElementById('ok'), btn = document.getElementById('go');
    err.textContent = ''; ok.textContent = '';
    const em = document.getElementById('em').value.trim();
    const pw = document.getElementById('pw').value;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { err.textContent = 'اكتب إيميل صحيح'; return; }
    if (pw.length < 6) { err.textContent = 'الباسورد لازم ٦ حروف على الأقل'; return; }
    btn.disabled = true; btn.textContent = MODE === 'in' ? 'بندخل…' : 'بنعمل الحساب…';
    try {
      if (MODE === 'in') {
        const r = await authPost('/auth/v1/token?grant_type=password', { email: em, password: pw });
        if (!r.ok) { err.textContent = msgFor(r.j, r.status); btn.disabled = false; btn.textContent = 'دخول'; return; }
        setS(r.j); boot();
      } else {
        const nm = document.getElementById('nm').value.trim();
        const ph = document.getElementById('ph').value.trim();
        if (nm.length < 2) { err.textContent = 'اكتب اسمك'; btn.disabled = false; btn.textContent = 'إنشاء الحساب'; return; }
        const r = await authPost('/auth/v1/signup', { email: em, password: pw, data: { name: nm, phone: ph } });
        if (!r.ok) { err.textContent = msgFor(r.j, r.status); btn.disabled = false; btn.textContent = 'إنشاء الحساب'; return; }
        if (r.j && r.j.access_token) { setS(r.j); boot(); }
        else { MODE = 'in'; loggedOut(); document.getElementById('ok').textContent = 'اتعمل الحساب — أكّد الإيميل بعدين ادخل.'; }
      }
    } catch (ex) {
      err.textContent = 'مفيش نت — جرّب تاني'; btn.disabled = false; btn.textContent = MODE === 'in' ? 'دخول' : 'إنشاء الحساب';
    }
  }
});

/* ---------- شيت عام ---------- */
function sheet(html) {
  const w = document.createElement('div');
  w.className = 'sheetwrap';
  w.innerHTML = `<div class="sheet">${html}</div>`;
  document.body.appendChild(w);
  requestAnimationFrame(() => w.classList.add('on'));
  const close = () => { w.classList.remove('on'); setTimeout(() => w.remove(), 240); };
  w.addEventListener('click', e => { if (e.target === w || e.target.closest('.sheetclose')) close(); });
  return { el: w, close };
}

function editProfileSheet() {
  const u = (getS() || {}).user || {};
  const md = u.user_metadata || {};
  const sh = sheet(`<h3>تعديل بياناتي</h3>
    <p>الاسم والموبايل بيظهروا للمكتب لما تطلب.</p>
    <label>الاسم</label><input id="pn" value="${esc(md.name || md.full_name || '')}" placeholder="اسمك">
    <label>الموبايل</label><input id="pp" inputmode="tel" value="${esc(md.phone || '')}" placeholder="01xxxxxxxxx">
    <button class="go" id="psave">حفظ</button>
    <div class="err" id="perr"></div>
    <button class="sheetclose" type="button">قفل</button>`);
  sh.el.querySelector('#psave').addEventListener('click', async () => {
    const nm = sh.el.querySelector('#pn').value.trim();
    const ph = sh.el.querySelector('#pp').value.trim();
    const err = sh.el.querySelector('#perr');
    err.textContent = '';
    if (nm.length < 2) { err.textContent = 'اكتب اسمك'; return; }
    const btn = sh.el.querySelector('#psave');
    btn.disabled = true; btn.textContent = 'بنحفظ…';
    try {
      const r = await fetch(SB + '/auth/v1/user', {
        method: 'PUT',
        headers: { apikey: KEY, Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { name: nm, phone: ph } })
      });
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      const sess = getS(); sess.user = j; setS(sess);
      localStorage.setItem('sanad_name', nm);
      if (ph) localStorage.setItem('sanad_phone', ph);
      sh.close(); boot();
    } catch (e) {
      err.textContent = 'مش قادرين نحفظ دلوقتي — جرّب تاني.';
      btn.disabled = false; btn.textContent = 'حفظ';
    }
  });
}

let ZONES2 = [];
async function addAddressSheet() {
  if (!ZONES2.length) {
    try { const z = await fetch(SB + '/rest/v1/delivery_zones?select=id,name,fee,is_active&order=name.asc&limit=200', { headers: { apikey: KEY, Authorization: 'Bearer ' + token() } }); ZONES2 = (await z.json() || []).filter(x => x.is_active !== false); } catch (e) { ZONES2 = []; }
  }
  const sh = sheet(`<h3>عنوان جديد</h3>
    <p>اكتب اسم العنوان والتفاصيل عشان السواق يلاقيك بسرعة.</p>
    <label>اسم العنوان</label><input id="al" placeholder="البيت، الشغل…">
    <label>العنوان</label><input id="aa" placeholder="الشارع، رقم العمارة، الدور">
    <label>تفاصيل إضافية (اختياري)</label><input id="ad2" placeholder="علامة مميزة">
    ${ZONES2.length ? `<label>منطقة التوصيل</label><select class="sel" id="az"><option value="">اختار المنطقة</option>${ZONES2.map(z => `<option value="${esc(z.id)}">${esc(z.name)}${z.fee ? ' • ' + AR(z.fee) + ' ج.م' : ''}</option>`).join('')}</select>` : ''}
    <button class="go" id="asave">حفظ العنوان</button>
    <div class="err" id="aerr"></div>
    <button class="sheetclose" type="button">قفل</button>`);
  sh.el.querySelector('#asave').addEventListener('click', async () => {
    const label = sh.el.querySelector('#al').value.trim();
    const address = sh.el.querySelector('#aa').value.trim();
    const details = sh.el.querySelector('#ad2').value.trim();
    const zone = sh.el.querySelector('#az') ? sh.el.querySelector('#az').value : '';
    const err = sh.el.querySelector('#aerr');
    err.textContent = '';
    if (label.length < 1 || address.length < 4) { err.textContent = 'اكتب اسم العنوان والتفاصيل.'; return; }
    const btn = sh.el.querySelector('#asave');
    btn.disabled = true; btn.textContent = 'بنحفظ…';
    try {
      const body = { label: label, address: address, details: details || null, is_default: !ADDRS.length, device_id: deviceId() };
      if (zone) body.zone_id = zone;
      if (uid()) body.user_id = uid();
      const r = await fetch(SB + '/rest/v1/addresses', {
        method: 'POST',
        headers: { apikey: KEY, Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(body)
      });
      if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 80));
      sh.close(); loadAddrs();
    } catch (e) {
      err.textContent = 'مش قادرين نحفظ العنوان — جرّب تاني.';
      btn.disabled = false; btn.textContent = 'حفظ العنوان';
    }
  });
}

document.addEventListener('click', async e => {
  if (e.target.closest('#editProf')) { editProfileSheet(); return; }
  if (e.target.closest('#addAddr')) { addAddressSheet(); return; }
  const del = e.target.closest('[data-del]');
  if (del) {
    if (!confirm('تمسح العنوان ده؟')) return;
    try {
      await fetch(SB + '/rest/v1/addresses?id=eq.' + encodeURIComponent(del.dataset.del), { method: 'DELETE', headers: { apikey: KEY, Authorization: 'Bearer ' + token() } });
      loadAddrs();
    } catch (e) {}
    return;
  }
  const def = e.target.closest('[data-def]');
  if (def) {
    try {
      await fetch(SB + '/rest/v1/addresses?id=eq.' + encodeURIComponent(def.dataset.def), {
        method: 'PATCH', headers: { apikey: KEY, Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_default: true })
      });
      await fetch(SB + '/rest/v1/addresses?id=neq.' + encodeURIComponent(def.dataset.def), {
        method: 'PATCH', headers: { apikey: KEY, Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_default: false })
      });
      loadAddrs();
    } catch (e) {}
  }
});

function boot() { navBar('account'); const s = getS(); if (s && s.access_token) loggedIn(s); else loggedOut(); }
boot();
