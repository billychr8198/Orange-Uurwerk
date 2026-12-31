/* ==========================================================================
   Oranje Uurwerk: the link with The Magic of America, and the account window.
   Both sites live on the same address, so this page can read today's list from
   the browser. With an account the list also arrives on other devices.
   The rounds themselves are read by The Magic of America (js/focus.js there).
   ========================================================================== */
(() => {
  'use strict';
  const U = window.__UU, C = window.UCloud, { $, $$, esc, fmtDur } = U;
  const AM = 'magic-of-america-2027', ASK = 'oranje-uurwerk-request';
  const embed = new URLSearchParams(location.search).has('embed') && window.top !== window;
  const home = location.protocol.startsWith('http') ? new URL('../magicamerica/', location.href).href.split('?')[0] : 'https://billychr8198.github.io/magicamerica/';
  if (embed) document.documentElement.classList.add('embed');
  $$('[data-america]').forEach((a) => { a.href = `${home}#${a.dataset.america}`; if (embed) a.target = '_top'; });
  const ls = (k) => { try { return window.localStorage.getItem(k); } catch (e) { return null; } };
  const json = (k) => { try { return JSON.parse(ls(k)); } catch (e) { return null; } };
  const hm = (t) => { const d = new Date(t); return `${U.pad(d.getHours())}:${U.pad(d.getMinutes())}`; };
  const in2027 = () => U.dayKey().startsWith('2027');

  /* ---------------------------------------------------------------- what The Magic of America knows */
  const BASIC = [['work', 'Work', 1], ['study', 'Study', 1], ['health', 'Health', 0], ['home', 'Home', 0], ['people', 'People', 0], ['rest', 'Rest', 0]].map(([id, t, h]) => ({ id, t, h: !!h, u: 0 }));
  const newest = (...L) => { const m = new Map(); L.flat().forEach((q) => { if (q && q.id && (!m.has(q.id) || (q.u || 1) >= (m.get(q.id).u || 1))) m.set(q.id, q); }); return [...m.values()]; };
  function america() {
    const a = json(`${AM}-account`), uid = U.acct ? U.acct.uid : null, day = U.dayKey();
    const here = a ? (uid && uid !== a.uid ? null : json(`${AM}-u-${a.uid}`)) : json(AM), cl = C.am && C.am.day === day ? C.am : null;
    const d = (here && here.days && here.days[day]) || {}, del = { ...(d.del || {}), ...((cl && cl.del) || {}) };
    for (const [k, v] of Object.entries(d.del || {})) del[k] = Math.max(del[k] || 0, v);
    return {
      on: !!(here || a || (cl && cl.on) || (U.S.link && U.S.link.k)),
      tasks: newest((cl && cl.t) || [], d.t || []).filter((t) => t.x && !(del[t.id] >= (t.u || 1))).sort((x, y) => (x.s == null ? 9999 : x.s) - (y.s == null ? 9999 : y.s)),
      cats: newest(BASIC, (cl && cl.cats) || [], (here && here.cats) || []).filter((q) => !q.x),
      subs: newest((cl && cl.subs) || [], (here && here.subs) || []).filter((q) => !q.x).sort((x, y) => x.t.localeCompare(y.t)),
    };
  }
  const counting = (A) => A.cats.filter((q) => q.h);
  function setLink(l) { U.S.link = l ? U.cleanLink(l) : null; U.S.linkAt = Date.now(); U.save(true); U.render(); }

  /* ---------------------------------------------------------------- the line under the clock, and today's rounds */
  let sig = '';
  function paint(force) {
    const A = america(), S = U.S, L = S.link || {}, focus = S.timer.mode === 'focus';
    const b = $('#goes');
    b.hidden = !A.on || !focus;
    if (A.on) $('#goesText').textContent = L.g ? 'General Focus, not counted' : L.k ? 'On your list in The Magic of America' : `On your calendar${L.x ? ` as “${L.x}”` : ''}`;
    const day = U.dayKey(), rounds = Object.values(S.log).filter((e) => e.seg.length && U.dayKey(e.seg[e.seg.length - 1] - 1) === day && U.segMs(e.seg) >= 60000).sort((x, y) => x.seg[0] - y.seg[0]);
    const now = JSON.stringify([A.on, day, rounds, L]);
    if (now === sig && !force) return;
    sig = now;
    const box = $('#america');
    if (!A.on) {
      box.innerHTML = `<h2>Plan your day too</h2><p>The Magic of America is a daily planner for 2027. Your focus rounds appear on its calendar by themselves.</p><a class="text-link" href="${home}#today"${embed ? ' target="_top"' : ''}>Open The Magic of America</a>`;
      return;
    }
    const total = rounds.filter((e) => !e.g).reduce((m, e) => m + U.segMs(e.seg), 0);
    box.innerHTML = `<h2>Today’s rounds</h2>${!in2027() ? '<p class="soft">The Magic of America counts from 1 January 2027. Until then your rounds stay here.</p>' : ''}
      ${rounds.length ? `<ul class="rounds">${rounds.map((e) => `<li><div><b>${esc(e.x || (e.g ? 'General Focus' : 'Focus'))}</b><span>${hm(e.seg[0])} to ${hm(e.seg[e.seg.length - 1])}, ${esc(fmtDur(U.segMs(e.seg), true))}</span></div>
        <div class="pick" role="group" aria-label="Where this round goes"><button type="button" data-round="${e.id}" data-g="0" aria-pressed="${!e.g}">Calendar</button><button type="button" data-round="${e.id}" data-g="1" aria-pressed="${e.g}">General</button></div></li>`).join('')}</ul>
        <p class="soft">${total ? `${esc(fmtDur(total, true))} on your calendar today. ` : ''}General rounds add no study or work hours there.</p>` : '<p class="soft">Your first round of today will show up here and on your calendar.</p>'}
      <a class="text-link" href="${home}#today"${embed ? ' target="_top"' : ''}>Open today’s calendar</a>`;
  }
  $('#america').addEventListener('click', (e) => {
    const b = e.target.closest('[data-round]'); if (!b) return;
    U.editRound(b.dataset.round, { g: b.dataset.g === '1' }); U.clickSound(); paint();
    const again = $(`[data-round="${b.dataset.round}"][data-g="${b.dataset.g}"]`); if (again) again.focus();
  });
  window.addEventListener('uu-round', (e) => {
    const r = U.S.log[e.detail]; paint();
    if (!r || !america().on || !in2027() || U.segMs(r.seg) < 60000) return;
    if (r.g) U.toast('🧡', `${fmtDur(U.segMs(r.seg), true)} added to General Focus.`);
    else U.toast('📅', `On your calendar, ${hm(r.seg[0])} to ${hm(r.seg[r.seg.length - 1])}.`, { label: 'Don’t count it', fn: () => { U.editRound(r.id, { g: true }); paint(); } }, 12000);
  });

  /* ---------------------------------------------------------------- where does this round go? */
  function openGoes() {
    const A = america(), L = U.S.link || {}, open = A.tasks.filter((t) => !t.d || t.id === L.k), cs = counting(A);
    const pickNow = L.g ? 'general' : L.k && open.some((t) => t.id === L.k) ? L.k : 'block';
    const row = (v, title, small) => `<label class="opt"><input type="radio" name="goes" value="${esc(v)}"${pickNow === v ? ' checked' : ''}><span><b>${esc(title)}</b>${small ? `<small>${esc(small)}</small>` : ''}</span></label>`;
    const clock = (m) => `${U.pad(Math.floor(m / 60))}:${U.pad(m % 60)}`;
    $('#goesBody').innerHTML = `${open.length ? `<h3>A task on today’s list</h3>${open.map((t) => { const p = A.subs.find((q) => q.id === t.p); return row(t.id, t.x, [t.s != null && t.e > t.s ? `${clock(t.s)} to ${clock(t.e)}` : '', p ? p.t : ''].filter(Boolean).join(', ')); }).join('')}` : ''}
      <h3>Without a task</h3>
      ${row('block', 'A focus block on the calendar', 'Counts as study and work hours')}
      <div class="sub" id="goesSub"><label>Name<input type="text" id="goesName" maxlength="120" placeholder="Focus" value="${esc(!L.k ? L.x || '' : '')}"></label>
        <label>Category<select id="goesCat">${(cs.length ? cs : BASIC.slice(0, 2)).map((q) => `<option value="${esc(q.id)}"${q.id === (L.c || 'study') ? ' selected' : ''}>${esc(q.t)}</option>`).join('')}</select></label>
        ${A.subs.length ? `<label>Course or project<select id="goesSubj"><option value="">None</option>${A.subs.map((q) => `<option value="${esc(q.id)}"${q.id === L.p ? ' selected' : ''}>${esc(q.t)}</option>`).join('')}</select></label>` : ''}</div>
      ${row('general', 'General Focus', 'Kept in your Focus total. It is not counted in your study and work hours. Only for this round.')}`;
    const sub = () => { $('#goesSub').hidden = $('#goesBody input[name=goes]:checked').value !== 'block'; };
    $$('#goesBody input[name=goes]').forEach((r) => r.addEventListener('change', sub)); sub();
    U.openDlg($('#goesDlg'));
  }
  $('#goes').addEventListener('click', openGoes);
  $('#goesSave').addEventListener('click', () => {
    const v = $('#goesBody input[name=goes]:checked').value, A = america(), L = U.S.link || {};
    if (v === 'general') setLink({ ...L, k: L.k || '', g: true });
    else if (v === 'block') { const p = $('#goesSubj'); setLink({ x: $('#goesName').value.trim(), c: $('#goesCat').value, p: p ? p.value : '' }); } else { const t = A.tasks.find((x) => x.id === v); if (t) setLink({ k: t.id, kd: U.dayKey(), x: t.x, c: t.c, p: t.p }); }
    U.closeDlg($('#goesDlg'));
  });

  /* ---------------------------------------------------------------- "Focus" was pressed on a task there */
  async function ask() {
    const q = json(ASK); if (!q || !q.at || (q.embed && !embed)) return;
    try { window.localStorage.removeItem(ASK); } catch (e) { /* ignore */ }
    if (Date.now() - q.at > 120000) return;
    const S = U.S, L = S.link || {}, t = S.timer;
    if (location.hash && location.hash !== '#timer') location.hash = '#timer';
    if (t.mode === 'focus' && U.elapsed() > 60000 && L.k !== q.k) {
      if (!(await U.confirmBox(`Use this round for “${q.x}”?`, `You have already focused ${fmtDur(U.elapsed(), true)} in this round. The whole round will be saved under the new task.`, 'Yes, switch', 'No, keep it'))) return;
    } else if (t.mode !== 'focus') {
      if (t.running && !(await U.confirmBox('End your break?', 'Your next focus round is ready to start.', 'End the break', 'Keep resting'))) { setLink(q); return; }
      U.switchTo('focus');
    }
    setLink(q);
    const s = $('#startBtn'); if (s) s.focus();
  }

  /* a task that is ticked or gone does not keep collecting rounds; a new day starts without yesterday's task */
  function tidy() {
    const S = U.S, L = S.link; if (!L || !L.k || (S.timer.mode === 'focus' && U.elapsed() > 0)) return;
    const t = america().tasks.find((x) => x.id === L.k);
    if (L.kd !== U.dayKey() || (t && t.d)) setLink(null);
  }

  const oldRender = U.render;
  U.render = () => { oldRender(); paint(); };
  window.addEventListener('storage', (e) => { if (e.key === ASK && e.newValue) ask(); else if (e.key && e.key.startsWith(AM)) { tidy(); paint(); } });
  window.addEventListener('uu-america', () => { tidy(); paint(); });
  setInterval(() => { tidy(); paint(); }, 20000);

  /* ---------------------------------------------------------------- account window */
  const STATE = { loading: 'Connecting to your account.', syncing: 'Saving to your account.', synced: 'Everything is saved to your account.', offline: 'There is no connection. Your hours are kept on this device and go out when it is back.', out: '' };
  function badge() {
    const b = $('#account'), st = C.state; b.hidden = !C.ready;
    b.dataset.state = !U.acct ? 'out' : st === 'error' ? 'bad' : st === 'synced' ? 'ok' : 'busy';
    b.setAttribute('aria-label', U.acct ? 'Your account' : 'Sign in'); b.title = U.acct ? U.acct.email : 'Sign in';
    const l = $('#acctState'); if (l) l.textContent = st === 'error' ? C.err : STATE[st] || '';
    const er = $('#acctErr'); if (er && !U.acct && st === 'error') er.textContent = C.err;
    $('#acctRow').hidden = !C.ready; $('#acctOpen').textContent = U.acct ? 'Open your account' : 'Sign in or create an account'; $('#acctHint').textContent = U.acct ? `${U.acct.email}. ${st === 'error' ? C.err : STATE[st] || ''}` : st === 'error' ? C.err : 'The same hours and cards on your phone and your computer. One account for this timer and The Magic of America.';
  }
  function openAcct() {
    if (!C.ready) return;
    if (U.acct) {
      $('#acctBody').innerHTML = `<p><b>${esc(U.acct.email)}</b></p><p id="acctState" role="status"></p><div class="data-row"><button class="btn btn-main" type="button" data-acct="sync">Save now</button><button class="btn" type="button" data-acct="out">Sign out</button></div>
        <p class="set-note">This is also your account in The Magic of America. Signing out here signs you out there too. You can delete the account there.</p><p class="acct-err" id="acctErr" role="alert"></p>`;
    } else {
      C.warm();
      $('#acctBody').innerHTML = `<p>One account for this timer and The Magic of America. Your hours, cards and tasks are then the same on your phone and your computer, and only you can see them.</p>
        <button class="btn btn-main wide" type="button" data-acct="google">Continue with Google</button><p class="or">or use your email</p>
        <form id="acctForm"><label>Email<input type="email" id="acctMail" autocomplete="email"></label><label>Password<input type="password" id="acctPass" autocomplete="current-password" minlength="6"></label>
        <p class="acct-err" id="acctErr" role="alert"></p><div class="data-row"><button class="btn btn-main">Sign in</button><button class="btn" type="button" data-acct="new">Create an account</button></div></form>
        <p class="set-note"><button class="link-btn" type="button" data-acct="reset">I forgot my password</button></p>`;
    }
    U.openDlg($('#acctDlg')); badge();
  }
  async function acctDo(k) {
    const er = $('#acctErr'), B = $$('#acctBody button'), m = $('#acctMail') && $('#acctMail').value.trim(), p = $('#acctPass') && $('#acctPass').value;
    er.textContent = ''; B.forEach((b) => { b.disabled = true; });
    try {
      if (k === 'google') await C.google(); else if (k === 'in') await C.signIn(m, p); else if (k === 'new') await C.create(m, p);
      else if (k === 'reset') { await C.reset(m); er.textContent = 'If that address has an account, an email with a link is on its way. Look in the spam folder too.'; } else if (k === 'sync') await C.retry();
      else if (k === 'out' && await C.signOut()) { U.closeDlg($('#acctDlg')); U.toast('👋', 'Signed out.'); }
    } catch (e) { if (!/popup-closed|cancelled-popup/.test((e && e.code) || '')) { const x = $('#acctErr'); if (x) x.textContent = C.text(e); } } finally { B.forEach((b) => { b.disabled = false; }); }
  }
  $('#account').addEventListener('click', openAcct); $('#acctOpen').addEventListener('click', openAcct);
  $('#acctBody').addEventListener('click', (e) => { const b = e.target.closest('[data-acct]'); if (b) acctDo(b.dataset.acct); });
  $('#acctBody').addEventListener('submit', (e) => { e.preventDefault(); acctDo('in'); });
  window.addEventListener('uu-cloud', badge);
  window.addEventListener('uu-account', () => {
    U.afterReset(); badge(); paint(true);
    if ($('#acctDlg').open) U.closeDlg($('#acctDlg'));
    if (U.acct) U.toast('👋', `Signed in as ${U.acct.email}.`);
  });

  /* The Magic of America shows this page in its Timer tab and may call these */
  window.UurwerkLink = { ask, pause: () => { if (U.S.timer.running) U.pause(); }, resume: () => { if (!U.S.timer.running) { U.primeAudio(); U.start(); } } };
  window.addEventListener('uu-ready', () => { window.UurwerkLink.ready = true; tidy(); badge(); paint(true); ask(); });
})();
