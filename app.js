/* نقطة الدخول: الإعدادات، الإحصائيات، إعداد اللعب المحلي */
const AVATARS = ['🦊','🐯','🦁','🐼','🐸','🐙','🦄','🐺','🦅','🐲','🐧','🦉','🐬','🦋','🐻','🐰','🦈','🐵'];
const MIN_PLAYERS = 3, MAX_PLAYERS = 12;

const $ = id => document.getElementById(id);
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2400);
}

/* ---------- الإعدادات ---------- */
let settings = Store.get('settings');
function applySettings() {
  document.body.classList.toggle('reduce-motion', settings.reduceMotion);
  $('set-mute').checked = settings.mute;
  $('set-ambient').checked = settings.ambient !== false;
  $('set-volume').value = settings.volume === undefined ? 60 : settings.volume;
  $('set-reduce').checked = settings.reduceMotion;
  $('set-timer').checked = settings.timerOn;
  $('timer-row').hidden = !settings.timerOn;
  $('timer-min').textContent = settings.timerMin;
}
function saveSettings() { Store.set('settings', settings); applySettings(); Sfx.refresh(); }
function initSettings() {
  $('set-mute').onchange = e => { settings.mute = e.target.checked; saveSettings(); };
  $('set-ambient').onchange = e => { settings.ambient = e.target.checked; saveSettings(); };
  $('set-volume').oninput = e => { settings.volume = +e.target.value; Store.set('settings', settings); Sfx.refresh(); };
  $('set-volume').onchange = () => Sfx.tick();
  $('set-reduce').onchange = e => { settings.reduceMotion = e.target.checked; saveSettings(); };
  $('set-timer').onchange = e => { settings.timerOn = e.target.checked; saveSettings(); };
  $('timer-minus').onclick = () => { settings.timerMin = Math.max(1, settings.timerMin - 1); saveSettings(); };
  $('timer-plus').onclick = () => { settings.timerMin = Math.min(30, settings.timerMin + 1); saveSettings(); };
  $('reset-data').onclick = async () => {
    if (await UI.confirm('سيتم مسح الإعدادات واللاعبين والإحصائيات والكلمات المخصصة من هذا الجهاز. متابعة؟', 'مسح')) {
      Store.clearAll(); settings = Store.get('settings'); players = []; outsiders = 1; pickedAvatar = AVATARS[0]; $('avatar-pick').textContent = pickedAvatar;
      applySettings(); renderScoring(); renderPlayers(); renderStats(); renderResume(); WordManager.updateSummary(); toast('تم مسح البيانات');
    }
  };
  applySettings();
}

/* ---------- الإحصائيات ---------- */
function renderStats() { Stats.renderHome(); }

/* ---------- متابعة اللعبة السابقة ---------- */
function renderResume() {
  const s = Store.get('session'), b = $('resume-btn');
  if (!s || !s.players) { b.hidden = true; return; }
  b.hidden = false; b.textContent = `متابعة اللعبة السابقة (${s.players.length} لاعبين — بعد الجولة ${s.round})`;
  b.onclick = () => LocalGame.resume();
}

/* ---------- إعدادات النقاط ---------- */
function renderScoring() {
  const box = $('scoring-box'), cfg = Scoring.config(); box.textContent = '';
  Scoring.FIELDS.forEach(f => {
    const row = document.createElement('div'); row.className = 'row-setting'; row.style.marginBottom = '8px';
    const lb = document.createElement('span'); lb.textContent = f.label;
    const st = document.createElement('div'); st.className = 'stepper';
    const mk = (t, d) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn sm'; b.textContent = t;
      b.onclick = () => { cfg[f.key] = Math.min(f.max, Math.max(f.min, cfg[f.key] + d)); Store.set('scoring', cfg); renderScoring(); }; return b; };
    const out = document.createElement('output'); out.textContent = cfg[f.key];
    st.append(mk('−', -1), out, mk('+', 1)); row.append(lb, st); box.appendChild(row);
  });
  const row = document.createElement('label'); row.className = 'row-setting';
  const lb = document.createElement('span'); lb.textContent = 'تخمين الخارج الصحيح يلغي فوز اللاعبين';
  const cb = document.createElement('input'); cb.type = 'checkbox'; cb.className = 'switch'; cb.checked = !!cfg.guessFlips;
  cb.onchange = () => { cfg.guessFlips = cb.checked; Store.set('scoring', cfg); };
  row.append(lb, cb); box.appendChild(row);
}

/* ---------- اللعب المحلي: إعداد اللاعبين ---------- */
let players = Store.get('players');
let outsiders = Store.get('outsiders');
let pickedAvatar = AVATARS[0];
let editIdx = -1;               /* -1: اختيار صورة للاعب الجديد، وإلا فهرس لاعب موجود */
let enterId = null;             /* اللاعب المضاف حديثاً (لحركة الدخول) */

function maxOutsiders() { return Math.max(1, Math.floor((players.length - 1) / 2)); }
const calmMotion = () => Store.get('settings').reduceMotion;

function startState() {
  const need = MIN_PLAYERS - players.length;
  if (need > 0) return { ok: false, msg: `أضف ${need} ${need === 1 ? 'لاعباً' : 'لاعبين'} على الأقل للبدء` };
  if (WordLibrary.available(WordLibrary.config()) === 0) return { ok: false, msg: 'لا توجد كلمات متاحة — عدّل التصنيفات أو المستويات' };
  const verr = Modes.validate(modeSel().id, players.length, outsiders);
  if (verr) return { ok: false, msg: modeSel().icon + ' ' + modeSel().name + ': ' + verr };
  return { ok: true, msg: `جاهز: ${players.length} لاعبين • ${outsiders} ${outsiders === 1 ? 'خارج' : 'خارجون'} عن السالفة` };
}

function renderPlayers() {
  const ul = $('player-list'); ul.textContent = '';
  players.forEach((p, i) => {
    const li = document.createElement('li'); if (p.id === enterId && !calmMotion()) li.className = 'enter';
    const num = document.createElement('span'); num.className = 'pnum'; num.textContent = i + 1;
    const av = document.createElement('button'); av.type = 'button'; av.className = 'avbtn'; av.textContent = p.avatar;
    av.setAttribute('aria-label', 'تغيير صورة ' + p.name); av.onclick = () => openAvatars(i);
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = p.name;
    const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'rm'; rm.textContent = '✕';
    rm.setAttribute('aria-label', 'حذف ' + p.name);
    rm.onclick = () => {
      const remove = () => { players.splice(players.findIndex(x => x.id === p.id), 1); persistPlayers(); };
      if (calmMotion()) return remove();
      li.classList.add('leaving'); setTimeout(remove, 210);
    };
    li.append(num, av, nm, rm); ul.appendChild(li);
  });
  enterId = null;
  $('players-empty').hidden = players.length > 0;
  outsiders = Math.max(1, Math.min(outsiders, maxOutsiders()));
  $('outsiders').textContent = outsiders;
  $('out-minus').disabled = outsiders <= 1;
  $('out-plus').disabled = outsiders >= maxOutsiders();
  $('out-hint').textContent = players.length < MIN_PLAYERS
    ? 'يتحدد الحد الأقصى بعد إضافة 3 لاعبين'
    : `الحد الأقصى مع ${players.length} لاعبين: ${maxOutsiders()} (أقل من نصف المجموعة)`;
  $('player-count').textContent = `${players.length} من ${MAX_PLAYERS}`;
  const st = startState(), reason = $('start-reason');
  reason.textContent = st.msg; reason.classList.toggle('ok', st.ok);
  $('start-local').disabled = !st.ok;
  $('add-player-btn').disabled = players.length >= MAX_PLAYERS;
  $('player-name').placeholder = players.length >= MAX_PLAYERS ? 'اكتملت المجموعة (12)' : 'اسم اللاعب';
}
function persistPlayers() { Store.set('players', players); Store.set('outsiders', outsiders); renderPlayers(); WordManager.updateSummary(); }

function currentAvatarOf(idx) { return idx >= 0 ? players[idx].avatar : pickedAvatar; }
function openAvatars(idx) {
  editIdx = idx;
  const grid = $('avatar-grid-inner'); grid.textContent = '';
  const cur = currentAvatarOf(idx);
  const usedByOthers = new Set(players.filter((_, i) => i !== idx).map(p => p.avatar));
  $('avatar-title').textContent = idx >= 0 ? 'صورة ' + players[idx].name : 'اختر صورة اللاعب';
  AVATARS.forEach(a => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = a;
    b.disabled = usedByOthers.has(a); if (a === cur) b.classList.add('sel');
    b.setAttribute('aria-label', 'صورة ' + a);
    b.onclick = () => {
      if (editIdx >= 0) { players[editIdx].avatar = a; persistPlayers(); }
      else { pickedAvatar = a; $('avatar-pick').textContent = a; }
      $('avatar-grid').hidden = true;
    };
    grid.appendChild(b);
  });
  $('avatar-grid').hidden = false;
}

function initLocalSetup() {
  $('avatar-pick').onclick = () => { if ($('avatar-grid').hidden || editIdx !== -1) openAvatars(-1); else $('avatar-grid').hidden = true; };
  $('avatar-close').onclick = () => { $('avatar-grid').hidden = true; };

  function addPlayer() {
    const name = $('player-name').value.trim();
    if (!name) return toast('اكتب اسم اللاعب أولاً');
    if (players.length >= MAX_PLAYERS) return toast('الحد الأقصى 12 لاعباً');
    if (players.some(p => p.name === name)) return toast('هذا الاسم مستخدم بالفعل');
    let av = pickedAvatar; if (players.some(p => p.avatar === av)) av = AVATARS.find(a => !players.some(p => p.avatar === a)) || av;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    players.push({ id, name, avatar: av }); enterId = id;
    /* اقترح صورة غير مستخدمة للاعب التالي */
    pickedAvatar = AVATARS.find(a => !players.some(p => p.avatar === a)) || AVATARS[0]; $('avatar-pick').textContent = pickedAvatar;
    $('avatar-grid').hidden = true; editIdx = -1;
    $('player-name').value = ''; persistPlayers();
    const ul = $('player-list'); ul.lastElementChild && ul.lastElementChild.scrollIntoView({ block: 'nearest', behavior: calmMotion() ? 'auto' : 'smooth' });
  }
  $('add-player-btn').onclick = addPlayer;
  $('player-name').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addPlayer(); } });
  $('out-minus').onclick = () => { outsiders = Math.max(1, outsiders - 1); persistPlayers(); };
  $('out-plus').onclick = () => {
    if (outsiders >= maxOutsiders()) return toast('عدد الخارجين كبير مقارنة بعدد اللاعبين');
    outsiders++; persistPlayers();
  };
  $('start-local').onclick = () => proceedToMode();
  Nav.onShow(id => { if (id === 'local-setup') { $('avatar-grid').hidden = true; renderPlayers(); renderModeSummary(); } if (id === 'modes') renderModes(); if (id === 'mode-config') renderConfig(); if (id === 'stats') Stats.renderScreen(); if (id === 'home') { Stats.renderHome(); renderResume(); } });
  $('avatar-pick').textContent = pickedAvatar;
  renderPlayers();
}

/* ---------- أوضاع اللعب: الاختيار والشرح والإعدادات ---------- */
function modeSel() { const id = Store.get('modes').selected; return Modes.get(id) || Modes.get('classic'); }
function selectMode(id) { const m = Store.get('modes'); m.selected = id; Store.set('modes', m); renderModeSummary(); }
function renderModeSummary() { const m = modeSel(), e = $('mode-summary'); if (e) e.textContent = m.icon + ' ' + m.name + ' — ' + m.level; if ($('start-local')) renderPlayersState(); }
function renderPlayersState() { const st = startState(), r = $('start-reason'); r.textContent = st.msg; r.classList.toggle('ok', st.ok); $('start-local').disabled = !st.ok; }

function showRules(m) {
  $('sheet-ic').textContent = m.icon; $('sheet-title').textContent = m.name;
  const ol = $('sheet-rules'); ol.textContent = ''; m.rules.forEach(t => { const li = document.createElement('li'); li.textContent = t; ol.appendChild(li); });
  $('sheet').hidden = false; $('sheet-ok').onclick = () => { $('sheet').hidden = true; };
}
/* من البطاقة أو من الإعداد: تحقق ثم إعدادات الوضع (إن وُجدت) ثم البدء */
function proceedToMode() {
  const st = startState(); if (!st.ok) return toast(st.msg);
  Store.set('players', players); Store.set('outsiders', outsiders);
  const m = modeSel();
  if (m.fields.length) Nav.go('mode-config'); else launchGame();
}
function launchGame() {
  const m = modeSel(), all = Store.get('modes');
  if (!all.seen.includes(m.id)) { all.seen = [...all.seen, m.id]; Store.set('modes', all); }
  LocalGame.start(players, outsiders, m.id);
}
function renderModes() {
  const box = $('modes-list'); box.textContent = ''; const sel = modeSel().id, n = players.length;
  $('modes-count').textContent = n + ' لاعبين';
  Modes.list().forEach(m => {
    const err = n >= 3 ? Modes.validate(m.id, n, outsiders) : '', fit = n >= m.players[0] && n <= m.players[1] && !err;
    const c = document.createElement('div'); c.className = 'mode-card' + (m.id === sel ? ' sel' : '') + (fit || n < 3 ? '' : ' disabled'); c.style.setProperty('--ac', m.color);
    const head = document.createElement('div'); head.className = 'mc-head';
    const ic = document.createElement('div'); ic.className = 'mc-ic'; ic.textContent = m.icon;
    const h = document.createElement('h3'); h.textContent = m.name; head.append(ic, h);
    const d = document.createElement('p'); d.className = 'mc-desc'; d.textContent = m.desc;
    const meta = document.createElement('div'); meta.className = 'mc-meta';
    [['الصعوبة: ' + m.level, ''], [m.players[0] + '–' + m.players[1] + ' لاعباً', ''], [n >= 3 ? (fit ? '✓ مناسب لعددكم' : '✗ ' + (err || 'لا يناسب عددكم')) : '', fit ? '' : 'bad']]
      .filter(x => x[0]).forEach(([t, cl]) => { const sp = document.createElement('span'); sp.textContent = t; if (cl) sp.className = cl; meta.appendChild(sp); });
    const btns = document.createElement('div'); btns.className = 'mc-btns';
    const r = document.createElement('button'); r.type = 'button'; r.className = 'btn btn-ghost'; r.textContent = 'شرح القواعد'; r.onclick = () => showRules(m);
    const go = document.createElement('button'); go.type = 'button'; go.className = 'btn btn-primary'; go.textContent = 'ابدأ اللعب';
    go.onclick = () => { selectMode(m.id); if (!startState().ok) { toast(startState().msg); Nav.back(); return; } proceedToMode(); };
    btns.append(r, go); c.append(head, d, meta, btns);
    if (m.id === 'classic') { const t = document.createElement('span'); t.className = 'mc-default'; t.textContent = 'الافتراضي'; c.appendChild(t); }
    box.appendChild(c);
  });
}
function cfgFields(m, host, n, k, onChange) {
  const cur = Modes.cfgOf(m.id);
  m.fields.forEach(f => {
    const opts = typeof f.options === 'function' ? f.options(n, k) : f.options;
    if (f.type !== 'chips' && !opts.some(o => o[0] === cur[f.key])) { cur[f.key] = opts.some(o => o[0] === f.def) ? f.def : opts[0][0]; saveCfg(m.id, cur); }
    const w = document.createElement('div'); w.className = 'mc-field';
    const l = document.createElement('label'); l.textContent = f.label; const o = document.createElement('div'); o.className = 'opts';
    opts.forEach(([v, t]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'opt-b'; b.textContent = t;
      const on = f.type === 'chips' ? (cur[f.key] || []).includes(v) : cur[f.key] === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
      b.onclick = () => {
        if (f.type === 'chips') { const a = cur[f.key] || []; cur[f.key] = a.includes(v) ? a.filter(x => x !== v) : [...a, v]; }
        else cur[f.key] = v;
        saveCfg(m.id, cur); onChange();
      };
      o.appendChild(b);
    });
    w.append(l, o); host.appendChild(w);
  });
}
function saveCfg(id, cfg) { const a = Store.get('modes'); a.cfg = { ...a.cfg, [id]: cfg }; Store.set('modes', a); }
function renderConfig() {
  const m = modeSel(), body = $('mc-body'); body.textContent = ''; document.body.style.setProperty('--ac', m.color);
  $('mc-title').textContent = 'إعدادات ' + m.name;
  const hero = document.createElement('div'); hero.className = 'mc-hero';
  const ic = document.createElement('div'); ic.className = 'mc-ic'; ic.textContent = m.icon;
  const tx = document.createElement('div'); const b = document.createElement('b'); b.textContent = m.name; const p = document.createElement('div'); p.className = 'hint'; p.textContent = m.desc; tx.append(b, p); hero.append(ic, tx);
  const det = document.createElement('details'); det.className = 'mc-rules'; det.open = !Store.get('modes').seen.includes(m.id);
  const sm = document.createElement('summary'); sm.textContent = 'شرح القواعد'; const ol = document.createElement('ol');
  m.rules.forEach(t => { const li = document.createElement('li'); li.textContent = t; ol.appendChild(li); }); det.append(sm, ol);
  body.append(hero, det);
  const re = () => renderConfig();
  cfgFields(m, body, players.length, outsiders, re);
  if (m.id === 'tournament') {
    const base = Modes.cfgOf('tournament').base, bm = Modes.get(base);
    if (bm && bm.fields.length) {
      const h = document.createElement('div'); h.className = 'mc-sub'; h.textContent = 'إعدادات ' + bm.name; body.appendChild(h);
      cfgFields(bm, body, players.length, outsiders, re);
    } else if (base === 'mix') {
      const h = document.createElement('p'); h.className = 'hint'; h.textContent = 'في الوضع العشوائي يُستخدم لكل وضع آخر ما حفظتموه من إعداداته (يمكن تعديلها بالدخول إلى الوضع نفسه).'; body.appendChild(h);
    }
  }
  const err = Modes.validate(m.id, players.length, outsiders) || (m.id === 'tournament' && Modes.cfgOf('tournament').base === 'mix' && !Modes.playable(players.length, outsiders).length ? 'لا يوجد وضع مناسب لعددكم' : '');
  $('mc-reason').textContent = err || `جاهز: ${players.length} لاعبين • ${outsiders} ${outsiders === 1 ? 'خارج' : 'خارجون'}`; $('mc-reason').classList.toggle('ok', !err);
  $('mc-start').disabled = !!err; $('mc-start').onclick = launchGame;
}

/* ---------- الإقلاع ---------- */
document.addEventListener('DOMContentLoaded', () => {
  Sfx.init(); Nav.init(); initSettings(); renderScoring(); renderResume(); WordManager.init(); Onboarding.init(); initLocalSetup(); renderModeSummary(); Install.init(); renderStats();
  if (location.hash === '#play') setTimeout(() => Nav.go('local-setup'), 950);
  setTimeout(() => $('loader').classList.add('done'), 900);
});
