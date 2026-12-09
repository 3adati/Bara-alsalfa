/* تثبيت اللعبة كتطبيق: أندرويد/كروم عبر نافذة التثبيت الرسمية، وآيفون عبر خطوات «إضافة إلى الشاشة الرئيسية» */
const Install = (() => {
  let deferred = null;
  const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; refresh(); });
  window.addEventListener('appinstalled', () => { deferred = null; refresh(); if (window.toast) toast('تم تثبيت اللعبة ✔'); });

  function steps() {
    const m = { sheetTitle: 'تثبيت اللعبة', ic: '📲' };
    const list = isIOS()
      ? ['افتح الرابط في متصفح «سفاري» (وليس داخل تطبيق آخر).', 'اضغط زر المشاركة ⬆️ أسفل الشاشة.', 'اختر «إضافة إلى الشاشة الرئيسية».', 'اضغط «إضافة» وستظهر أيقونة اللعبة.']
      : ['افتح الرابط في متصفح «كروم».', 'اضغط قائمة ⋮ أعلى الشاشة.', 'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».', 'أكّد وستظهر أيقونة اللعبة.'];
    return { ...m, list };
  }
  function refresh() {
    const card = document.getElementById('install-card'), btn = document.getElementById('install-btn'), note = document.getElementById('install-note');
    if (!card) return;
    if (isStandalone()) { note.textContent = 'اللعبة مثبّتة وتعمل كتطبيق ✔'; btn.hidden = true; return; }
    btn.hidden = false;
    note.textContent = deferred ? 'تعمل بلا إنترنت وتفتح بأيقونة على الشاشة.' : (isIOS() ? 'على الآيفون: اضغط «تثبيت» لمعرفة الخطوات.' : 'اضغط «تثبيت» لمعرفة الخطوات.');
  }
  async function install() {
    if (deferred) {
      deferred.prompt(); const r = await deferred.userChoice.catch(() => null); deferred = null; refresh();
      if (r && r.outcome === 'accepted' && window.toast) toast('جارٍ التثبيت…'); return;
    }
    const s = steps(), ol = document.getElementById('sheet-rules'); ol.textContent = '';
    s.list.forEach(t => { const li = document.createElement('li'); li.textContent = t; ol.appendChild(li); });
    document.getElementById('sheet-ic').textContent = s.ic; document.getElementById('sheet-title').textContent = s.sheetTitle;
    document.getElementById('sheet').hidden = false; document.getElementById('sheet-ok').onclick = () => { document.getElementById('sheet').hidden = true; };
  }
  function init() { const b = document.getElementById('install-btn'); if (b) b.onclick = install; refresh(); }
  return { init, refresh, _state: () => ({ deferred: !!deferred, standalone: isStandalone(), ios: isIOS() }) };
})();
