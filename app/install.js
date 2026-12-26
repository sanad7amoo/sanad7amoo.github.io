/* سند — تنبيه «ضيفه على الشاشة الرئيسية» — سفاري في الآيفون بس، وفي مسار الصفحة نفسه (مش فوق المحتوى) */
(function () {
  var K = 'sanad_a2hs_hidden';
  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Android|FBAN|FBAV/.test(ua);
  var standalone = navigator.standalone === true ||
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches);
  if (!isIOS || !isSafari || standalone) return;
  try { if (localStorage.getItem(K) === '1') return; } catch (e) {}

  function build() {
    if (document.getElementById('a2hs')) return;
    var host = document.querySelector('main.scroll') || document.querySelector('.scroll') || document.body;
    var el = document.createElement('div');
    el.id = 'a2hs';
    el.innerHTML = '<div class="a2hs-in">' +
      '<img src="/logo-128.png" alt="سند">' +
      '<div class="a2hs-tx"><b>خلي سند على شاشتك</b>' +
      '<span>دوس على زر المشاركة في سفاري، وبعدين «إضافة إلى الشاشة الرئيسية» — يفتح زي أي تطبيق.</span></div>' +
      '<button class="a2hs-x" type="button" aria-label="قفل">&times;</button></div>';
    host.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('on'); });
    el.querySelector('.a2hs-x').addEventListener('click', function () {
      el.classList.remove('on');
      try { localStorage.setItem(K, '1'); } catch (e) {}
      setTimeout(function () { el.remove(); }, 260);
    });
  }

  if (document.readyState === 'complete') setTimeout(build, 2200);
  else window.addEventListener('load', function () { setTimeout(build, 2200); });
})();
