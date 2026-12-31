/* ==========================================================================
   Oranje Uurwerk — UI: timer page, tasks, settings, dialogs, unlocks
   ========================================================================== */
(() => {
  'use strict';
  const U = window.__UU;
  const { $, $$, clamp, esc, fmtClock, fmtDur, HOUR, MIN, S1_H, GOAL_H, LEVELS, STATS, LEGACY, GIFTS, MODE_TEXT, MODE_NAME, LIMITS, DEFAULTS } = U;

  /* ---------------------------------------------------------------- toasts */
  function toast(emo, msg, action = null, ttl = 5000) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="t-emo" aria-hidden="true">${emo}</span><span class="t-msg">${esc(msg)}</span>`;
    if (action) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = action.label;
      b.addEventListener('click', () => { action.fn(); el.remove(); });
      el.appendChild(b);
    }
    box.appendChild(el);
    while (box.children.length > 3) box.firstElementChild.remove();
    if (ttl) setTimeout(() => el.remove(), ttl);
    return el;
  }
  U.toast = toast;

  /* ---------------------------------------------------------------- dialogs */
  const anyOpen = () => !!document.querySelector('dialog[open]');
  function openDlg(d) {
    if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } }
  }
  function closeDlg(d) { if (d.open) d.close(); }
  U.openDlg = openDlg; U.closeDlg = closeDlg;
  $$('dialog').forEach((d) => {
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) { closeDlg(d); return; }
      if (e.target === d && d.id !== 'confirmDlg') { // click on backdrop
        const r = d.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDlg(d);
      }
    });
    d.addEventListener('close', () => setTimeout(pump, 280));
  });

  let confirmResolve = null;
  function confirmBox(title, text, okLabel = 'OK', cancelLabel = 'Cancel') {
    const d = $('#confirmDlg');
    $('#confirmTitle').textContent = title;
    $('#confirmText').textContent = text;
    $('#confirmYes').textContent = okLabel;
    $('#confirmNo').textContent = cancelLabel;
    if (confirmResolve) confirmResolve(false);
    return new Promise((res) => {
      confirmResolve = res;
      openDlg(d);
      $('#confirmYes').focus();
    });
  }
  U.confirmBox = confirmBox;
  $('#confirmYes').addEventListener('click', () => { const r = confirmResolve; confirmResolve = null; closeDlg($('#confirmDlg')); r && r(true); });
  $('#confirmNo').addEventListener('click', () => { const r = confirmResolve; confirmResolve = null; closeDlg($('#confirmDlg')); r && r(false); });
  $('#confirmDlg').addEventListener('close', () => { if (confirmResolve) { const r = confirmResolve; confirmResolve = null; r(false); } });

  /* ---------------------------------------------------------------- confetti */
  const cvs = $('#confetti');
  let confettiParts = [], confettiRaf = 0;
  function confetti(amount = 120) {
    if (U.reduceMotion() || document.hidden) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cvs.width = innerWidth * dpr; cvs.height = innerHeight * dpr;
    const cols = ['#F26A1B', '#FFB450', '#AE1C28', '#FFFFFF', '#2A55C0', '#D6336C'];
    for (let i = 0; i < amount; i++) {
      confettiParts.push({
        x: innerWidth / 2 + (Math.random() - .5) * innerWidth * .5, y: innerHeight * .32,
        vx: (Math.random() - .5) * 13, vy: -Math.random() * 12 - 4,
        s: 5 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - .5) * .35,
        c: cols[i % cols.length], life: 0, tulip: Math.random() < .18,
      });
    }
    try { if (cvs.showPopover) { if (cvs.matches(':popover-open')) cvs.hidePopover(); cvs.showPopover(); } } catch (e) { /* older browsers: plain fixed canvas */ }
    if (!confettiRaf) confettiRaf = requestAnimationFrame(drawConfetti);
  }
  function drawConfetti() {
    const ctx = cvs.getContext('2d');
    const dpr = cvs.width / innerWidth;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    confettiParts.forEach((p) => {
      p.life++; p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      if (p.c === '#FFFFFF') { ctx.strokeStyle = 'rgba(0,0,0,.15)'; }
      if (p.tulip) { ctx.font = `${p.s * 2.2}px serif`; ctx.fillText('🌷', -p.s, p.s); }
      else { ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); if (p.c === '#FFFFFF') ctx.strokeRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
      ctx.restore();
    });
    confettiParts = confettiParts.filter((p) => p.y < innerHeight + 40 && p.life < 400);
    if (confettiParts.length) confettiRaf = requestAnimationFrame(drawConfetti);
    else { confettiRaf = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); try { if (cvs.hidePopover && cvs.matches(':popover-open')) cvs.hidePopover(); } catch (e) { /* ignore */ } }
  }
  U.confetti = confetti;

  /* ---------------------------------------------------------------- shared card parts */
  const orn = ['tl', 'tr', 'bl', 'br'].map((c) => `<svg class="orn ${c}" viewBox="0 0 60 60"><use href="#orn"/></svg>`).join('');
  const ornTurn = orn.replace('orn tr"', 'orn tr" style="transform:rotate(90deg)"').replace('orn br"', 'orn br" style="transform:rotate(180deg)"').replace('orn bl"', 'orn bl"  style="transform:rotate(270deg)"');
  U.orn = ornTurn;
  U.cardBack = (label = '') => `<span class="back">${ornTurn}<span class="mid"><img src="assets/logo/oranje-uurwerk-mark.svg" alt="">${label ? `<span>${esc(label)}</span>` : ''}</span></span>`;
  U.pic = (it) => (it.photos ? { src: it.photos[0].src, thumb: it.photos[0].thumb, w: it.photos[0].w, h: it.photos[0].h, alt: it.photos[0].caption } : { src: it.img, thumb: it.thumb, w: it.w, h: it.h, alt: it.name });
  U.arVars = (p) => `--ar:${p.w} / ${p.h};--arn:${(p.w / p.h).toFixed(4)}`;

  /* ---------------------------------------------------------------- canal houses */
  const GABLES = [
    ['M5 130V48h7v-9h7v-9h7V21h8v9h7v9h7v9h7v82z', 44],
    ['M5 130V54c0-7 5-6 9-10 3-3 3-7 3-12V23q13-13 26 0v9c0 5 0 9 3 12 4 4 9 3 9 10v76z', 40],
    ['M5 130V50c0-10 9-10 13-20 2-14 22-14 24 0 4 10 13 10 13 20v80z', 40],
    ['M5 130V47L25 21v-6h10v6l20 26v83z', 40],
    ['M5 130V32H2v-7h56v7h-3v98z', 42],
  ];
  const DROP = [3, 12, 0, 8, 16, 5, 10, 1, 14, 6, 0, 9];
  const PAINT = ['#A63A22', '#2A55C0', '#D9822B', '#7A2A17', '#2E7D4F', '#C92A63', '#8C3A1E', '#17348C', '#C4551C', '#5B2A6B', '#A63A22', '#1F6E78'];
  let housesLevel = -1;
  const currentLevel = () => Math.min(LEVELS.length, Math.floor(U.S.progress.celebrated / 12) + 1);
  U.currentLevel = currentLevel;
  function buildHouses() {
    const lv = currentLevel();
    if (lv === housesLevel) return;
    housesLevel = lv;
    const L = LEVELS[lv - 1];
    $('#houses').innerHTML = L.items.map((it, i) => {
      const [g, attic] = GABLES[(i * 3 + lv) % 5];
      const win = [56, 73].map((y) => [11.5, 25.5, 39.5].map((x) => `<rect x="${x}" y="${y}" width="9" height="11"/>`).join('')).join('');
      const base = '<rect x="26" y="91" width="22" height="9"/>';
      const door = (i % 2) ? 'M11 124V95a5.5 5.5 0 0 1 11 0v29z' : 'M11 124V90h11v34z';
      return `<button class="house" type="button" data-i="${i}" style="--c:${it.color || PAINT[i]}">
        <svg viewBox="0 0 60 112" aria-hidden="true"><defs><clipPath id="hc${i}"><rect class="clip" x="0" y="112" width="60" height="112"/></clipPath></defs>
          <g transform="translate(0 ${DROP[i]})"><path class="sil" d="${g}"/><g class="sil-w"><circle cx="30" cy="${attic}" r="3.6"/>${win}</g></g>
          <g clip-path="url(#hc${i})"><g transform="translate(0 ${DROP[i]})"><path class="wall" d="${g}"/><path class="trim" d="${g}"/><g class="pane"><circle cx="30" cy="${attic}" r="3.6"/>${win}${DROP[i] < 12 ? base : ''}</g><path class="door" d="${door}"/></g></g>
        </svg></button>`;
    }).join('');
    $('#levelLabel').textContent = `Level ${lv} of ${LEVELS.length}`;
    $('#levelName').textContent = L.name;
  }
  function paintHouses() {
    buildHouses();
    const c = U.S.progress.celebrated, base = (housesLevel - 1) * 12;
    $$('.house').forEach((b, i) => {
      const n = base + i + 1, done = c >= n, cur = !done && c === n - 1;
      b.classList.toggle('done', done); b.classList.toggle('current', cur); b.classList.toggle('locked', !done && !cur);
      const it = LEVELS[housesLevel - 1].items[i];
      b.setAttribute('aria-label', done ? `${it.name}. Open this card.` : cur ? `Hour ${n}, in progress` : `Hour ${n}, not started`);
      b.title = done ? it.name : `Hour ${n}`;
      if (!cur) b.querySelector('.clip').setAttribute('y', done ? 0 : 130);
    });
  }
  const goTo = (L, i) => { if (L.n === 1) location.hash = `#map/${L.items[i].id}`; else { location.hash = `#${L.view}`; setTimeout(() => U.openItem(L.key, i), 60); } };
  $('#houses').addEventListener('click', (e) => {
    const b = e.target.closest('.house.done'); if (b) goTo(LEVELS[housesLevel - 1], +b.dataset.i);
  });
  $('#nextCard').addEventListener('click', () => { location.hash = `#${LEVELS[currentLevel() - 1].view}`; });
  $('#route').innerHTML = LEVELS.map((L) => `<i style="--c:${L.color};--p:0"></i>`).join('');

  /* ---------------------------------------------------------------- mini stats */
  let miniSet = null, miniEls = [];
  function buildMini(set) {
    if (miniSet === set) return;
    miniSet = set;
    $('#miniStats').innerHTML = set.map((s) => `<div class="mini-stat" title="${esc(s.name)}"><div class="ms-bar"><div></div></div><span class="ms-name">${esc(s.mini)}</span><span class="ms-val"></span></div>`).join('');
    miniEls = $$('#miniStats .mini-stat').map((el, i) => ({ s: set[i], val: $('.ms-val', el), bar: $('.ms-bar > div', el) }));
    $('#nlLiveTitle').textContent = set === LEGACY ? 'Golden Age 2.0, live' : 'Your Netherlands, live';
  }

  /* ---------------------------------------------------------------- render + live paint */
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const MODE_COLOR = { focus: '#FB8423', short: '#A9D8F6', long: '#14235F' };

  function render() {
    const S = U.S, t = S.timer;
    const b = document.body;
    b.classList.remove('mode-focus', 'mode-short', 'mode-long');
    b.classList.add(`mode-${t.mode}`);
    b.classList.toggle('is-running', t.running);
    if (themeMeta) themeMeta.content = MODE_COLOR[t.mode];
    $$('.mode-btn').forEach((m) => m.setAttribute('aria-selected', String(m.dataset.mode === t.mode)));
    const sb = $('#startBtn');
    sb.textContent = t.running ? 'PAUSE' : (U.elapsed() > 0 ? 'RESUME' : 'START');
    sb.classList.toggle('running', t.running);
    $('#clock').classList.toggle('editable', !t.running);
    const active = S.tasks.find((x) => x.id === S.activeTaskId);
    $('#roundNo').textContent = `#${U.todayRounds() + (t.mode === 'focus' ? 1 : 0) || 1}`;
    $('#roundMsg').textContent = t.mode === 'focus' && S.link && S.link.k ? S.link.x : t.mode === 'focus' && active && !active.done ? active.title : MODE_TEXT[t.mode];
    const mt = $('#miniToggle');
    mt.innerHTML = `<svg><use href="#${t.running ? 'i-pause' : 'i-play'}"/></svg>`;
    mt.setAttribute('aria-label', t.running ? 'Pause' : 'Start');
    $('#miniMode').textContent = MODE_NAME[t.mode];
    paintHouses();
    renderTasks();
    U.paintNav && U.paintNav();
    U.onRender && U.onRender();
    paintLive();
  }
  U.render = render;

  let clockTxt = '';
  function setClock(txt) {
    if (txt === clockTxt) return;
    const el = $('#clock');
    if (txt.length !== clockTxt.length) { el.innerHTML = [...txt].map((c) => `<span${c === ':' ? ' class="colon"' : ''}>${c}</span>`).join(''); el.classList.toggle('long', txt.length > 5); }
    else [...txt].forEach((c, i) => { if (c !== clockTxt[i]) el.children[i].textContent = c; });
    clockTxt = txt;
  }
  function paintLive(now = Date.now()) {
    const S = U.S, t = S.timer;
    const rem = U.remaining(now);
    const txt = fmtClock(rem);
    setClock(txt);
    const title = `${txt} - ${S.timer.mode === 'focus' ? 'Time to focus!' : 'Time for a break!'}`;
    if (document.title !== title) document.title = title;
    $('#boat').style.setProperty('--p', (U.elapsed(t, now) / t.durationMs).toFixed(5));
    $('#miniTime').textContent = txt;

    const live = U.liveFocusMs(now);
    const h = live / HOUR;
    $('#journeyTotal').textContent = `${fmtDur(live)} of ${GOAL_H}h`;
    $$('#route i').forEach((el, i) => el.style.setProperty('--p', clamp(h / 12 - i, 0, 1).toFixed(4)));
    const c = S.progress.celebrated;
    if (c >= GOAL_H) {
      $('#journeyNext').innerHTML = 'You have all <b>84 cards</b>. The new Golden Age is here, and it is yours.';
      $('#nextFill').style.setProperty('--p', 1);
    } else {
      const part = clamp(h - c, 0, 1);
      $('#journeyNext').innerHTML = `Card ${c + 1} turns over in <b>${esc(fmtDur(Math.max(MIN, (c + 1) * HOUR - live), true))}</b> of focus.`;
      $('#nextFill').style.setProperty('--p', part.toFixed(4));
      const cur = $('.house.current .clip');
      if (cur) cur.setAttribute('y', (112 - 104 * part).toFixed(2));
    }
    const s2 = c >= S1_H;
    buildMini(s2 ? LEGACY : STATS);
    for (const m of miniEls) {
      const tv = m.s.fmtMini(s2 ? U.legacyAt(m.s, m.s.id === 'art' ? c : h) : U.statAt(m.s, h));
      if (m.val.textContent !== tv) m.val.textContent = tv;
      m.bar.style.width = `${(s2 ? U.legacyCurve(h) : U.curve(h)) * 100}%`;
    }
    $('#liveRank').textContent = `#${U.rankAt(h)}`;
    U.paintNederland && U.paintNederland(now);
  }
  U.paintLive = paintLive;

  /* ---------------------------------------------------------------- timer controls */
  $('#startBtn').addEventListener('click', () => U.toggle());
  $('#skipBtn').addEventListener('click', () => { U.clickSound(); U.skip(); });
  $('#resetBtn').addEventListener('click', () => { U.clickSound(); U.resetRound(); });
  $$('.mode-btn').forEach((b) => b.addEventListener('click', () => U.chooseMode(b.dataset.mode)));
  $('#clock').addEventListener('click', () => { if (!U.S.timer.running) openSettings(U.S.timer.mode); });
  $('#miniToggle').addEventListener('click', () => U.toggle());
  $('#miniTime').addEventListener('click', () => { location.hash = '#timer'; });
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (['input', 'textarea', 'select', 'button', 'a', 'summary'].includes(tag) || e.target.isContentEditable || anyOpen()) return;
    e.preventDefault(); U.toggle();
  });

  /* ---------------------------------------------------------------- tasks */
  let editing = null; // null | 'new' | task id
  function renderTasks() {
    const S = U.S;
    const list = $('#taskList');
    list.innerHTML = S.tasks.map((t) => {
      if (t.id === editing) return '';
      return `<li class="task${t.id === S.activeTaskId ? ' active' : ''}${t.done ? ' done' : ''}" data-id="${t.id}">
        <button class="task-check" type="button" data-act="done" aria-label="${t.done ? 'Mark as not done' : 'Mark as done'}"><svg><use href="#i-check"/></svg></button>
        <div class="task-main"><div class="task-title">${esc(t.title)}</div>${t.note ? `<div class="task-note">${esc(t.note)}</div>` : ''}</div>
        <div class="task-count" title="Focus rounds done / planned"><b>${t.act}</b>/${t.est}</div>
        <button class="task-edit" type="button" data-act="edit" aria-label="Edit task"><svg width="16" height="16"><use href="#i-dots"/></svg></button>
      </li>`;
    }).join('');
    $('#addTaskBtn').hidden = editing === 'new';
    paintSummary();
  }
  function paintSummary() {
    const S = U.S, el = $('#taskSummary');
    if (!S.tasks.length) { el.hidden = true; return; }
    const st = S.settings;
    let act = 0, est = 0, left = 0;
    S.tasks.forEach((t) => { act += t.act; est += t.est; if (!t.done) left += Math.max(0, t.est - t.act); });
    let mins = 0;
    for (let k = 0; k < left; k++) {
      mins += st.focus;
      if (k < left - 1) mins += ((S.progress.cycle + k + 1) % st.interval === 0) ? st.long : st.short;
    }
    const t = S.timer;
    if (left > 0) {
      if (t.mode === 'focus') mins -= U.elapsed() / MIN;
      else mins += U.remaining() / MIN;
    }
    const fin = new Date(Date.now() + Math.max(0, mins) * MIN);
    el.hidden = false;
    el.innerHTML = `Rounds: <b>${act}</b>/<b>${est}</b><span class="sep"></span>Finish at <b>${U.pad(fin.getHours())}:${U.pad(fin.getMinutes())}</b> (${(Math.max(0, mins) / 60).toFixed(1)}h)`;
  }
  $('#taskList').addEventListener('click', (e) => {
    const li = e.target.closest('.task'); if (!li) return;
    const S = U.S, t = S.tasks.find((x) => x.id === li.dataset.id); if (!t) return;
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'done') { t.done = !t.done; if (t.done) U.clickSound(); }
    else if (act === 'edit') { openEditor(t.id); return; }
    else { S.activeTaskId = t.id; }
    U.touchTasks(); U.save(); render();
  });
  $('#addTaskBtn').addEventListener('click', () => openEditor('new'));

  function openEditor(id) {
    editing = id;
    const S = U.S;
    const t = id === 'new' ? { title: '', est: 1, act: 0, note: '' } : S.tasks.find((x) => x.id === id);
    if (!t) { editing = null; return; }
    const slot = $('#taskEditorSlot');
    slot.innerHTML = `<div class="task-editor" role="group" aria-label="${id === 'new' ? 'New task' : 'Edit task'}">
      <div class="te-body">
        <input type="text" id="teTitle" maxlength="200" placeholder="What are you working on?" value="${esc(t.title)}" aria-label="Task name">
        <div class="te-label">${id === 'new' ? 'How many focus rounds will it take?' : 'Rounds done / planned'}</div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          ${id === 'new' ? '' : `<div class="stepper" data-te="act"><button type="button" data-step="-1" aria-label="Fewer done">−</button><input type="number" id="teAct" min="0" max="999" value="${t.act}" aria-label="Rounds done"><button type="button" data-step="1" aria-label="More done">+</button></div><span style="font-weight:800;color:#999">/</span>`}
          <div class="stepper" data-te="est"><button type="button" data-step="-1" aria-label="Fewer rounds">−</button><input type="number" id="teEst" min="1" max="50" value="${t.est}" aria-label="Planned rounds"><button type="button" data-step="1" aria-label="More rounds">+</button></div>
        </div>
        <div style="margin-top:14px">${t.note ? '' : '<button type="button" class="link-btn" id="teNoteBtn">+ Add a note</button>'}
          <textarea class="te-note" id="teNote" placeholder="Some notes…" ${t.note ? '' : 'hidden'} aria-label="Note">${esc(t.note)}</textarea></div>
      </div>
      <div class="te-foot">
        ${id === 'new' ? '' : '<button type="button" class="btn btn-ghost" id="teDelete"><svg><use href="#i-trash"/></svg>Delete</button>'}
        <span class="spacer"></span>
        <button type="button" class="btn btn-ghost" id="teCancel">Cancel</button>
        <button type="button" class="btn btn-dark" id="teSave">Save</button>
      </div></div>`;
    renderTasks();
    const title = $('#teTitle'); title.focus();
    title.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveEditor(); if (e.key === 'Escape') closeEditor(); });
    $$('.stepper', slot).forEach((st) => bindStepper(st, () => {}, st.dataset.te === 'act' ? [0, 999] : [1, 50]));
    $('#teNoteBtn')?.addEventListener('click', (e) => { e.target.remove(); $('#teNote').hidden = false; $('#teNote').focus(); });
    $('#teCancel').addEventListener('click', closeEditor);
    $('#teSave').addEventListener('click', saveEditor);
    $('#teDelete')?.addEventListener('click', () => {
      S.tasks = S.tasks.filter((x) => x.id !== id);
      if (S.activeTaskId === id) S.activeTaskId = S.tasks.find((x) => !x.done)?.id || null;
      U.touchTasks(); U.save(); closeEditor();
    });
  }
  function closeEditor() { editing = null; $('#taskEditorSlot').innerHTML = ''; render(); }
  function saveEditor() {
    const S = U.S;
    const title = $('#teTitle').value.trim();
    if (!title) { $('#teTitle').focus(); $('#teTitle').placeholder = 'Please type a task name first'; return; }
    const est = clamp(parseInt($('#teEst').value, 10) || 1, 1, 50);
    const note = $('#teNote').value.trim();
    if (editing === 'new') {
      const t = { id: U.uid(), title, est, act: 0, note, done: false };
      S.tasks.push(t);
      if (!S.activeTaskId || !S.tasks.find((x) => x.id === S.activeTaskId && !x.done)) S.activeTaskId = t.id;
    } else {
      const t = S.tasks.find((x) => x.id === editing);
      if (t) { t.title = title; t.est = est; t.note = note; t.act = clamp(parseInt($('#teAct').value, 10) || 0, 0, 999); }
    }
    U.touchTasks(); U.save();
    closeEditor();
  }
  const menu = $('#taskMenu'), menuBtn = $('#taskMenuBtn');
  menuBtn.addEventListener('click', (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; menuBtn.setAttribute('aria-expanded', String(!menu.hidden)); });
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) { menu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); } });
  menu.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act; if (!act) return;
    menu.hidden = true;
    const S = U.S;
    if (act === 'clear-done') S.tasks = S.tasks.filter((t) => !t.done);
    if (act === 'clear-act') S.tasks.forEach((t) => { t.act = 0; });
    if (act === 'clear-all') {
      if (!S.tasks.length) return;
      if (!(await confirmBox('Clear all tasks?', 'This removes every task in the list. Your hours and unlocks stay safe.', 'Clear all'))) return;
      S.tasks = [];
    }
    if (!S.tasks.find((t) => t.id === S.activeTaskId)) S.activeTaskId = S.tasks.find((t) => !t.done)?.id || null;
    U.touchTasks(); U.save(); render();
  });

  /* ---------------------------------------------------------------- steppers */
  function bindStepper(el, onChange, range) {
    const input = $('input', el);
    const [lo, hi] = range;
    const setVal = (v) => { const n = clamp(Math.round(+v || 0), lo, hi); input.value = n; onChange(n); syncDisabled(); };
    const syncDisabled = () => { const v = +input.value; $$('button', el).forEach((b) => { b.disabled = (+b.dataset.step < 0 && v <= lo) || (+b.dataset.step > 0 && v >= hi); }); };
    let hold = 0, rep = 0;
    const stop = () => { clearTimeout(hold); clearInterval(rep); };
    $$('button', el).forEach((b) => {
      const step = +b.dataset.step;
      b.addEventListener('pointerdown', (e) => {
        if (b.disabled) return;
        e.preventDefault();
        setVal((+input.value || 0) + step);
        stop();
        hold = setTimeout(() => { rep = setInterval(() => setVal((+input.value || 0) + step), 70); }, 420);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, stop));
      b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setVal((+input.value || 0) + step); } });
    });
    input.addEventListener('change', () => setVal(input.value));
    input.addEventListener('blur', () => setVal(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); setVal(input.value); input.blur(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); setVal((+input.value || 0) + 1); }
      if (e.key === 'ArrowDown') { e.preventDefault(); setVal((+input.value || 0) - 1); }
    });
    syncDisabled();
    return { setVal, sync: () => syncDisabled() };
  }
  U.bindStepper = bindStepper;

  /* ---------------------------------------------------------------- settings */
  const SET_INPUTS = { focus: '#setFocus', short: '#setShort', long: '#setLong', interval: '#setInterval', alarmSecs: '#setAlarm' };
  const steppers = {};
  function applySetting(key, val) {
    const S = U.S;
    if (S.settings[key] === val) return;
    S.settings[key] = val;
    U.touchSettings();
    const t = S.timer;
    if (['focus', 'short', 'long'].includes(key) && t.mode === key && !t.running && U.elapsed() === 0) {
      t.durationMs = val * MIN; U.touchTimer();
    }
    U.save();
    paintSettingsNotes();
    render();
  }
  $$('#settingsDlg .stepper').forEach((el) => {
    const key = el.dataset.key;
    steppers[key] = bindStepper(el, (v) => applySetting(key, v), LIMITS[key]);
  });
  $('#presets').addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]'); if (!b) return;
    const [f, s, l] = b.dataset.preset.split(',').map(Number);
    [['focus', f], ['short', s], ['long', l]].forEach(([k, v]) => { $(SET_INPUTS[k]).value = v; applySetting(k, v); steppers[k].sync(); });
    U.clickSound();
  });
  const toggles = { autoBreaks: '#setAutoBreaks', autoFocus: '#setAutoFocus', chimes: '#setChimes', keepAwake: '#setKeepAwake' };
  Object.entries(toggles).forEach(([k, sel]) => $(sel).addEventListener('change', (e) => {
    applySetting(k, e.target.checked);
    if (k === 'keepAwake') U.keepAwake(U.S.timer.running);
  }));
  $('#setVolume').addEventListener('input', (e) => {
    const v = +e.target.value;
    $('#volOut').textContent = `${v}%`;
    U.S.settings.volume = v; U.touchSettings(); U.save();
    const a = $('#alarm'); if (a && !U.alarmPlaying) a.volume = v / 100;
  });
  $('#testSound').addEventListener('click', () => { U.primeAudio(); if (U.alarmPlaying) U.stopAlarm(); else U.playAlarm(true); });
  $('#setNotify').addEventListener('change', async (e) => {
    const hint = $('#notifyHint');
    if (!e.target.checked) { applySetting('notify', false); return; }
    if (!('Notification' in window)) { e.target.checked = false; hint.textContent = 'Your browser does not support notifications.'; return; }
    let p = Notification.permission;
    if (p === 'default') { try { p = await Notification.requestPermission(); } catch (err) { p = 'denied'; } }
    if (p !== 'granted') { e.target.checked = false; applySetting('notify', false); hint.textContent = 'Notifications are blocked. Allow them in your browser’s site settings.'; return; }
    hint.textContent = 'You will get a message when a round ends (while this tab is in the background).';
    applySetting('notify', true);
  });
  function paintSettingsNotes() {
    const t = U.S.timer;
    $('#setRunningNote').hidden = !(t.running || U.elapsed() > 0);
    const st = U.S.settings;
    $$('#presets .preset').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === `${st.focus},${st.short},${st.long}`)));
    $('#alarmLenHint').textContent = st.alarmSecs >= 48 ? 'seconds: the full anthem' : 'seconds (48 = the full anthem)';
  }
  function openSettings(focusKey) {
    const st = U.S.settings;
    Object.entries(SET_INPUTS).forEach(([k, sel]) => { $(sel).value = st[k]; steppers[k].sync(); });
    Object.entries(toggles).forEach(([k, sel]) => { $(sel).checked = !!st[k]; });
    $('#setVolume').value = st.volume; $('#volOut').textContent = `${st.volume}%`;
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    $('#setNotify').checked = st.notify && perm === 'granted';
    $('#setPreview').checked = U.preview;
    $('#storageNote').textContent = U.Store.kind === 'cloud' ? 'Your progress is saved with this artifact’s storage (and a copy in this browser).'
      : U.Store.kind === 'local' ? U.acct ? 'Your progress is saved in your account, with a copy in this browser.' : 'Your progress is saved in this browser on this device (localStorage).'
        : 'This browser is blocking storage, so progress lasts only until you close the tab. Use “Save backup” to keep it.';
    paintSettingsNotes();
    openDlg($('#settingsDlg'));
    if (focusKey && SET_INPUTS[focusKey]) setTimeout(() => { $(SET_INPUTS[focusKey]).focus(); $(SET_INPUTS[focusKey]).select(); }, 60);
  }
  U.openSettings = openSettings;
  $('#openSettings').addEventListener('click', () => openSettings());

  $('#setPreview').addEventListener('change', (e) => { U.preview = e.target.checked; U.afterPreview && U.afterPreview(); toast('🃏', U.preview ? 'All cards are visible. Open Collection to look around.' : 'Cards you have not earned are face down again.'); });

  // data
  $('#exportBtn').addEventListener('click', async () => {
    await U.flush();
    const blob = new Blob([JSON.stringify({ app: 'oranje-uurwerk', savedAt: new Date().toISOString(), state: U.S }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `oranje-uurwerk-backup-${U.dayKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('💾', 'Backup saved to your downloads.');
  });
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      const st = U.sanitize(obj.state || obj);
      const hours = (st.progress.focusMs / HOUR).toFixed(1);
      if (!(await confirmBox('Load this backup?', `It has ${hours} hours of focus and ${st.progress.celebrated} unlocks. It will replace what is in this browser now.`, 'Load backup'))) return;
      { const P = st.progress; P.base = { ms: P.focusMs, n: P.sessions, days: P.days, u: Date.now() }; for (const id of Object.keys(st.log)) st.out[id] = 1; for (const e of Object.values(U.S.log)) if (!st.log[e.id]) st.log[e.id] = e; }
      st.progress.epoch = Date.now(); U.recount(st); st.last = U.S.last; st.timer.at = Date.now(); st.settingsAt = Date.now(); st.tasksAt = Date.now();
      U.S = st;
      await U.Store.set(U.slot(), JSON.stringify(st));
      window.dispatchEvent(new CustomEvent('uu-save'));
      closeDlg($('#settingsDlg'));
      U.afterReset && U.afterReset();
      toast('✅', 'Backup loaded. Welcome back!');
    } catch (err) {
      toast('⚠️', 'That file is not an Oranje Uurwerk backup. Pick the .json file you saved before.');
    }
  });
  $('#resetAllBtn').addEventListener('click', async () => {
    if (!(await confirmBox('Start a new journey?', 'This sets your hours, unlocks, gifts and report back to zero. Your tasks and settings stay. Tip: save a backup first.', 'Start over'))) return;
    const S = U.S;
    U.stopAlarm();
    S.progress = U.freshProgress();
    S.timer = U.freshTimer('focus', S.settings);
    U.keepAwake(false); U.heartbeat();
    await U.save(true);
    closeDlg($('#settingsDlg'));
    U.afterReset && U.afterReset();
    toast('🌱', 'A fresh start. Your first province is one hour away!');
  });

  /* ---------------------------------------------------------------- unlocks */
  const queue = [];
  function checkUnlocks(now = Date.now()) {
    const P = U.S.progress;
    const h = Math.min(GOAL_H, Math.floor(U.liveFocusMs(now) / HOUR));
    if (h <= P.celebrated) return;
    const from = P.celebrated + 1;
    if (h - P.celebrated > 3) {
      queue.push({ t: 'bulk', from, to: h });
    } else {
      for (let n = from; n <= h; n++) {
        queue.push({ t: 'unlock', n });
        if (n === S1_H && !P.finaleShown) { queue.push({ t: 'finale', s: 1 }); P.finaleShown = true; }
        if (n % 12 === 0 && n < GOAL_H) queue.push({ t: 'level', lv: n / 12 + 1 });
      }
    }
    if (h >= S1_H && !P.finaleShown) { queue.push({ t: 'finale', s: 1 }); P.finaleShown = true; }
    if (h >= GOAL_H && !P.finale2Shown) { queue.push({ t: 'finale', s: 2 }); P.finale2Shown = true; }
    P.celebrated = h;
    if (h >= GOAL_H && !P.doneAt) P.doneAt = now;
    U.save(true);
    U.chime();
    render();
    U.markNewMap && U.markNewMap(from, h);
    pump();
  }
  U.checkUnlocks = checkUnlocks;

  function pump() {
    if (anyOpen() || !queue.length) return;
    const it = queue.shift();
    if (it.t === 'unlock') showUnlock(it.n);
    else if (it.t === 'level') showLevel(it.lv);
    else if (it.t === 'bulk') showBulk(it.from, it.to);
    else if (it.t === 'finale') showFinale(it.s);
  }
  U.pump = pump;

  const DELTA = {
    hdi: (d) => `+${d.toFixed(3)}`, qol: (d) => `+${d.toFixed(1)}`, health: (d) => `+${d.toFixed(1)}`, safety: (d) => `+${d.toFixed(1)}`,
    edu: (d) => `+${d.toFixed(1)}`, tourism: (d) => `+${d.toFixed(2)}M`, pop: (d) => `+${d.toFixed(2)}M`, gdp: (d) => `+€${d.toFixed(1)}B`,
  };
  const giftHtml = (g) => (g.word
    ? `<div class="gift-line"><div><b>Your Dutch word</b><div class="word" lang="nl">${esc(g.word)}</div><span>Say “${esc(g.say)}”. ${esc(g.text)}</span></div></div>`
    : `<div class="gift-line"><span class="g-emo" aria-hidden="true">${g.emo}</span><div><b>Your gift: ${esc(g.name)}</b><br><span>${esc(g.text)}</span></div></div>`);

  function openUnlock({ room, stage, kicker, title, sub, body = '', foot }) {
    const d = $('#unlockDlg');
    d.style.setProperty('--room', room);
    $('#unlockStage').innerHTML = stage;
    $('#unlockKicker').textContent = kicker; $('#unlockTitle').textContent = title; $('#unlockSub').textContent = sub;
    $('#unlockBody').innerHTML = body; $('#unlockFoot').innerHTML = foot;
    openDlg(d); d.scrollTop = 0;
  }
  let turning = null;
  function showUnlock(n) {
    const { L, idx, item, gift } = U.hourInfo(n);
    const p = U.pic(item);
    turning = { n, L, idx, item, gift, p };
    openUnlock({
      room: L.room, kicker: `Hour ${n} of ${GOAL_H} is done!`, title: 'You have a new card', sub: `${L.name}, card ${idx + 1} of 12. Tap the card to turn it over.`,
      stage: `<button class="flip" id="flip" type="button" style="${U.arVars(p)}" aria-label="Turn the card over">${U.cardBack()}<span class="front"><img src="${p.src}" alt="${esc(p.alt)}"></span></button>`,
      foot: '<button class="btn btn-main" type="button" id="turnBtn">Turn it over</button>',
    });
    $('#turnBtn').focus();
  }
  function turnCard() {
    if (!turning) return;
    const { n, L, idx, item, gift, p } = turning; turning = null;
    const flip = $('#flip');
    flip.classList.add('turned'); flip.setAttribute('aria-label', 'See the picture on the full screen');
    flip.addEventListener('click', () => U.openLightbox([{ src: p.src, caption: item.photos ? p.alt : item.name, w: p.w }], 0));
    const rows = n <= S1_H
      ? STATS.map((s) => [s.mini, DELTA[s.id](U.statAt(s, n) - U.statAt(s, n - 1))])
      : LEGACY.map((s) => [s.mini, s.delta(U.legacyAt(s, n) - U.legacyAt(s, n - 1))]);
    $('#unlockKicker').textContent = `${L.noun} ${idx + 1} of 12`;
    $('#unlockTitle').textContent = item.name;
    $('#unlockSub').textContent = item.tag || item.subtitle;
    $('#unlockBody').innerHTML = `${giftHtml(gift)}<div class="deltas">${rows.map(([a, b]) => `<div><span>${esc(a)}</span><b>${b}</b></div>`).join('')}</div>${n <= S1_H ? `<p>The Netherlands is now number ${U.rankAt(n)} in the world.</p>` : ''}`;
    $('#unlockFoot').innerHTML = `<button class="btn" type="button" data-go="${L.n}:${idx}">${L.n === 1 ? 'See it on the map' : 'Read the story'}</button><button class="btn btn-main" type="button" data-close>Keep going</button>`;
    U.chime();
    setTimeout(() => confetti(), U.reduceMotion() ? 0 : 450);
    $('#unlockFoot .btn-main').focus({ preventScroll: true });
  }
  $('#unlockDlg').addEventListener('click', (e) => { if (turning && (e.target.closest('#flip') || e.target.closest('#turnBtn'))) { e.stopPropagation(); turnCard(); } });

  const fan = (L) => `<div class="fan">${L.items.slice(0, 4).map(() => `<div>${U.cardBack()}</div>`).join('')}</div>`;
  function showLevel(lv) {
    const L = LEVELS[lv - 1];
    openUnlock({
      room: L.room, stage: fan(L), kicker: `Level ${lv} of ${LEVELS.length}`, title: L.name, sub: L.intro,
      body: `<p>Hours ${(lv - 1) * 12 + 1} to ${lv * 12}. Twelve cards are waiting, face down.</p>`,
      foot: `<button class="btn" type="button" data-go="${lv}:-1">See the room</button><button class="btn btn-main" type="button" data-close>Let’s go</button>`,
    });
    confetti();
  }
  function showBulk(from, to) {
    const L = LEVELS[Math.floor((to - 1) / 12)];
    openUnlock({
      room: L.room, stage: fan(L), kicker: `Hours ${from} to ${to} are done!`, title: `${to - from + 1} new cards`, sub: 'You have been busy. They are all in your collection now.',
      body: '<p>Your gifts and Dutch words are waiting in Nederland.</p>',
      foot: `<button class="btn" type="button" data-go="${L.n}:-1">See my cards</button><button class="btn btn-main" type="button" data-close>Keep going</button>`,
    });
    confetti();
  }
  function showFinale(season = 1) {
    const one = season === 1;
    $('#finaleTitle').textContent = one ? 'Gefeliciteerd! Number one!' : 'The new Golden Age is here!';
    $('#finaleText').textContent = one ? '36 hours of focus. The Netherlands is now the best country in the world to live in.' : '84 hours of focus. You collected every card in the game.';
    $('#finaleList').innerHTML = (one ? [['World rank', '#1'], ...STATS.map((s) => [s.mini, s.fmtEnd(s.to)])] : [['World rank', '#1'], ...LEGACY.map((s) => [s.name, s.fmtEnd(s.to)]), ['Cards', '84'], ['Dutch words', '48']]).map(([a, b]) => `<div><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('');
    $('#finaleMore').textContent = one ? 'Season 1 is complete. Season 2 starts right now, with 48 more cards: legends, Delft Blue figurines, Mini Holland and the great Dutch paintings.' : 'Provinces, icons, innovations, legends, figurines, landmarks and masterpieces. That is a lot of real, hard work. Wees trots. Be proud.';
    $('#finaleNew').hidden = one; $('#finaleGems').hidden = one;
    $('#finaleGo').textContent = one ? 'Start Season 2' : 'Keep focusing';
    openDlg($('#finaleDlg'));
    confetti(260);
    setTimeout(() => confetti(200), 900);
  }
  U.showFinale = showFinale;
  $('#unlockFoot').addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]'); if (!b) return;
    const [lv, i] = b.dataset.go.split(':').map(Number);
    closeDlg($('#unlockDlg'));
    if (i < 0) location.hash = `#${LEVELS[lv - 1].view}`; else goTo(LEVELS[lv - 1], i);
  });
  $('#finaleNew').addEventListener('click', () => { closeDlg($('#finaleDlg')); $('#resetAllBtn').click(); });
})();
