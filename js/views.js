/* ==========================================================================
   Oranje Uurwerk — views: routing, map, collections, Nederland, start-up
   ========================================================================== */
(() => {
  'use strict';
  const U = window.__UU;
  const { $, $$, clamp, esc, fmtDur, HOUR, MIN, S1_H, GOAL_H, LEVELS, STATS, LEGACY, GIFTS } = U;
  const D = window.UURWERK_DATA;
  const ROOMS = LEVELS.map((L) => L.view);
  const VIEWS = ['timer', ...ROOMS, 'nederland', 'guide'];
  let currentView = 'timer';
  let selectedProv = null;

  /* ---------------------------------------------------------------- counts & nav dots */
  const counts = () => {
    const c = U.S.progress.celebrated, o = { nederland: c };
    LEVELS.forEach((L, i) => { o[L.view] = clamp(c - i * 12, 0, 12); });
    return o;
  };
  const isNew = (k, cn = counts()) => cn[k] > (U.S.progress.seen[k] || 0) && currentView !== k;
  function paintNav() {
    const cn = counts();
    $('.nav-btn[data-nav="nederland"]').classList.toggle('has-new', isNew('nederland', cn));
    $('#navCollection').classList.toggle('has-new', ROOMS.some((r) => isNew(r, cn)));
    $('#navCollection').href = `#${LEVELS[U.currentLevel() - 1].view}`;
    $('#rooms').innerHTML = LEVELS.map((L) => `<a class="room-tab${isNew(L.view, cn) ? ' has-new' : ''}" href="#${L.view}" style="--c:${L.color}"${currentView === L.view ? ' aria-current="page"' : ''}>${esc(L.tab)} ${U.levelUnlocked(L.n) ? `<small>${cn[L.view]}/12</small>` : '<svg><use href="#i-lock"/></svg>'}<i class="dot"></i></a>`).join('');
  }
  U.paintNav = paintNav;
  function markSeen(v) {
    const cn = counts();
    if (v in cn && (U.S.progress.seen[v] || 0) < cn[v]) { U.S.progress.seen[v] = cn[v]; U.save(); }
    paintNav();
  }

  /* ---------------------------------------------------------------- routing */
  function route() {
    const raw = decodeURIComponent((location.hash || '#timer').slice(1));
    let [v, sub] = raw.split('/');
    if (!VIEWS.includes(v)) v = 'timer';
    showView(v);
    if (v === 'map') { selectProvince(sub || selectedProv, { scroll: !!sub && window.innerWidth <= 1040 }); if (sub) locate(sub); };
  }
  function showView(v) {
    const changed = v !== currentView;
    currentView = v;
    const inRoom = ROOMS.includes(v);
    document.body.dataset.page = v;
    document.body.classList.toggle('in-room', inRoom);
    const pane = v === 'map' || !inRoom ? v : 'cards';
    $$('.view').forEach((el) => el.classList.toggle('active', el.dataset.view === pane));
    const tab = inRoom ? 'collection' : v;
    $$('.nav-btn[data-nav]').forEach((a) => { if (a.dataset.nav === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#miniTimer').classList.toggle('show', v !== 'timer');
    if (v === 'guide') { const f = $('#ytFrame'); if (f && !f.src) f.src = f.dataset.src; }
    if (v === 'map') paintMap();
    if (pane === 'cards') renderRoom(LEVELS[ROOMS.indexOf(v)]);
    if (v === 'nederland') renderNederland();
    markSeen(v);
    if (changed) { window.scrollTo(0, 0); const t = $('.room-tab[aria-current]'), r = $('#rooms'); if (t) r.scrollLeft = t.offsetLeft - (r.clientWidth - t.offsetWidth) / 2; }
  }
  window.addEventListener('hashchange', route);
  U.onRender = () => {
    if (currentView === 'map') paintMap();
    if (ROOMS.includes(currentView) && currentView !== 'map') renderRoom(LEVELS[ROOMS.indexOf(currentView)]);
    if (currentView === 'nederland') renderNederland();
    if (currentView !== 'timer') markSeen(currentView);
  };

  /* ---------------------------------------------------------------- map */
  const provHour = (i) => i + 1;
  const provUnlocked = (i) => U.isOpen(provHour(i));
  const LABEL_FIX = { 'north-holland': [398, 262], zeeland: [150, 600], 'south-holland': [318, 440], flevoland: [536, 316], utrecht: [458, 414], limburg: [626, 648] };

  function buildMap() {
    const provs = D.provinces;
    const paths = provs.map((p, i) => `<path class="prov" id="prov-${p.id}" data-i="${i}" d="${p.path}" tabindex="0" role="button" aria-label="${esc(p.name)}"></path>`).join('');
    const labels = provs.map((p) => { const [x, y] = LABEL_FIX[p.id] || p.label; return `<text class="prov-label" id="lab-${p.id}" x="${x}" y="${y}">${esc(p.name)}</text>`; }).join('');
    $('#mapSvgHolder').innerHTML = `<svg viewBox="68 8 824 782" aria-label="Map of the 12 provinces of the Netherlands" role="group">
      <defs><pattern id="lockedHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#EEF4FB"/><rect width="2.4" height="7" fill="#C3D3E8"/></pattern></defs>
      <text class="sea-label" x="150" y="330">Noordzee</text>
      <text class="sea-label" x="482" y="222" style="font-size:12px;letter-spacing:.06em">IJsselmeer</text>
      <g id="provGroup">${paths}</g>
      <g id="labelGroup">${labels}</g>
      <g id="locatorGroup"></g>
    </svg>`;
    $('#provGroup').addEventListener('click', (e) => { const p = e.target.closest('.prov'); if (p) pickProvince(+p.dataset.i); });
    $('#provGroup').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const p = e.target.closest('.prov'); if (!p) return;
      e.preventDefault(); pickProvince(+p.dataset.i);
    });
  }
  function pickProvince(i) {
    const p = D.provinces[i];
    history.replaceState(null, '', `#map/${p.id}`);
    selectProvince(p.id, { scroll: window.innerWidth <= 1040 });
    U.clickSound();
  }
  function paintMap() {
    const c = U.S.progress.celebrated;
    D.provinces.forEach((p, i) => {
      const el = $(`#prov-${p.id}`); if (!el) return;
      const un = provUnlocked(i);
      el.classList.toggle('locked', !un);
      el.style.fill = un ? p.color : '';
      el.setAttribute('aria-label', un ? `${p.name}, unlocked` : `${p.name}, locked until hour ${provHour(i)}`);
      $(`#lab-${p.id}`).classList.toggle('locked', !un);
    });
    const n = Math.min(12, c);
    $('#mapBadge').textContent = `${n} of 12`;
    $('#mapNote').innerHTML = previewNote();
    if (!selectedProv) renderProvIntro();
    else if ($('#provDetail').dataset.state !== `${selectedProv}:${provUnlocked(D.provinces.findIndex((p) => p.id === selectedProv))}`) selectProvince(selectedProv, { scroll: false });
  }
  function locate(id) {
    const p = D.provinces.find((x) => x.id === id); if (!p) return;
    const [x, y] = p.centroid;
    $('#locatorGroup').innerHTML = `<circle class="locator" cx="${x}" cy="${y}" r="26"/><circle class="locator" cx="${x}" cy="${y}" r="26" style="animation-delay:.5s"/>`;
  }
  let newMapFlash = null;
  U.markNewMap = (from, to) => { if (from <= 12) newMapFlash = D.provinces[Math.min(12, to) - 1]?.id || null; };

  function renderProvIntro() {
    const box = $('#provDetail');
    box.dataset.state = 'intro';
    const c = U.S.progress.celebrated;
    const next = c < 12 ? D.provinces[c] : null;
    const chips = D.provinces.map((p, i) => `<button class="chip${provUnlocked(i) ? '' : ' locked'}" type="button" data-id="${p.id}"><i style="${provUnlocked(i) ? `background:${p.color}` : ''}"></i>${esc(p.name)}</button>`).join('');
    box.innerHTML = `<h2>${c >= 12 ? 'The whole country is awake' : 'Tap a province'}</h2>
      <p>${c === 0 ? 'Your map is still asleep. Finish your first hour of focus and <b>Drenthe</b> wakes up, full of colour.' : c >= 12 ? 'You unlocked every province. Pick one to read its story and see its places again.' : `You unlocked <b>${c}</b> of 12 provinces. Next up is <b>${esc(next.name)}</b>.`}</p>
      <div class="chips">${chips}</div>`;
  }
  $('#provDetail').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.photo')) { e.preventDefault(); openLightbox(currentPhotos, currentPhoto); } });
  $('#provDetail').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) { pickProvince(D.provinces.findIndex((p) => p.id === chip.dataset.id)); return; }
    const th = e.target.closest('[data-ph]');
    if (th) { showPhoto(+th.dataset.ph); return; }
    if (e.target.closest('.photo')) { openLightbox(currentPhotos, currentPhoto); return; }
    if (e.target.closest('[data-back]')) { selectedProv = null; history.replaceState(null, '', '#map'); $$('.prov.selected').forEach((x) => x.classList.remove('selected')); renderProvIntro(); }
  });

  let currentPhotos = [], currentPhoto = 0;
  function showPhoto(i) {
    currentPhoto = i;
    const ph = currentPhotos[i];
    const hero = $('#provDetail .photo');
    if (!hero || !ph) return;
    $('img', hero).src = ph.src; $('img', hero).alt = ph.caption;
    $('.blur', hero).style.backgroundImage = `url("${ph.thumb}")`;
    $('#provDetail .photo-cap').textContent = ph.caption;
    $$('#provDetail .thumbs button').forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
  }
  function selectProvince(id, { scroll = false } = {}) {
    const i = D.provinces.findIndex((p) => p.id === id);
    if (i < 0) { selectedProv = null; renderProvIntro(); return; }
    selectedProv = id;
    const p = D.provinces[i];
    $$('.prov.selected').forEach((x) => x.classList.remove('selected'));
    const el = $(`#prov-${p.id}`);
    if (el) { el.classList.add('selected'); el.parentNode.appendChild(el); }
    const un = provUnlocked(i);
    const box = $('#provDetail');
    box.dataset.state = `${id}:${un}`;
    currentPhotos = p.photos; currentPhoto = 0;
    if (un) {
      const ph = p.photos[0];
      box.innerHTML = `<div class="photo" role="button" tabindex="0" aria-label="See this photo on the full screen"><span class="blur" style="background-image:url('${ph.thumb}')"></span><img src="${ph.src}" alt="${esc(ph.caption)}"></div>
        <p class="photo-cap">${esc(ph.caption)}</p>
        <div class="thumbs">${p.photos.map((x, k) => `<button type="button" data-ph="${k}" aria-label="${esc(x.caption)}" aria-current="${k === 0}"><img src="${x.thumb}" alt="" width="${x.w}" height="${x.h}"></button>`).join('')}</div>
        <h2>${esc(p.name)}</h2>${p.dutch !== p.name ? `<span class="dutch" lang="nl">${esc(p.dutch)}</span>` : ''}
        <p class="detail-tag">${esc(p.tag)}</p>
        <dl class="facts"><div><dt>Capital</dt><dd>${esc(p.capital)}</dd></div><div><dt>Unlocked in</dt><dd>Hour ${provHour(i)}</dd></div></dl>
        <div class="story">${p.story.map((x) => `<p>${x}</p>`).join('')}</div>
        <button class="btn" type="button" data-back>All provinces</button>`;
    } else {
      const toGo = provHour(i) * HOUR - U.liveFocusMs();
      box.innerHTML = `<div class="locked-tile">${U.cardBack(`Hour ${provHour(i)}`)}</div>
        <h2>${esc(p.name)}</h2>${p.dutch !== p.name ? `<span class="dutch" lang="nl">${esc(p.dutch)}</span>` : ''}
        <p class="detail-tag">${esc(p.tag)}</p>
        <p>Still asleep. Focus for about <b>${esc(fmtDur(Math.max(MIN, toGo), true))}</b> more to wake up ${esc(p.name)}, with its story and five photos.</p>
        <p style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-main" href="#timer">Go to the timer</a><button class="btn" type="button" data-back>All provinces</button></p>`;
    }
    if (newMapFlash === id || (un && scroll)) { locate(id); if (newMapFlash === id) newMapFlash = null; }
    if (scroll) setTimeout(() => box.scrollIntoView({ behavior: U.reduceMotion() ? 'auto' : 'smooth', block: 'start' }), 30);
  }

  /* ---------------------------------------------------------------- lightbox */
  let lbList = [], lbIdx = 0;
  function openLightbox(list, i) { lbList = list; lbIdx = i; paintLightbox(); U.openDlg($('#lightbox')); }
  U.openLightbox = openLightbox;
  function paintLightbox() {
    const ph = lbList[lbIdx]; if (!ph) return;
    const box = $('#lbImg');
    box.classList.remove('zoom');
    box.innerHTML = `<img src="${ph.src}" alt="${esc(ph.caption)}" style="--zw:${Math.max(ph.w || 0, 1100)}px">`;
    $('#lbCap').textContent = ph.caption;
    const many = lbList.length > 1;
    $('#lbCount').textContent = many ? `${lbIdx + 1} / ${lbList.length}` : '';
    $('#lbPrev').hidden = $('#lbNext').hidden = !many;
  }
  function zoom(e) {
    const box = $('#lbImg'), im = $('img', box); if (!im) return;
    const r = im.getBoundingClientRect(), fx = e && e.clientX ? clamp((e.clientX - r.left) / r.width, 0, 1) : .5, fy = e && e.clientY ? clamp((e.clientY - r.top) / r.height, 0, 1) : .3;
    if (box.classList.toggle('zoom')) { box.scrollLeft = im.offsetWidth * fx - box.clientWidth / 2; box.scrollTop = im.offsetHeight * fy - box.clientHeight / 2; }
  }
  $('#lbImg').addEventListener('click', zoom);
  $('#lbZoom').addEventListener('click', () => zoom());
  $('#lbPrev').addEventListener('click', () => { lbIdx = (lbIdx - 1 + lbList.length) % lbList.length; paintLightbox(); });
  $('#lbNext').addEventListener('click', () => { lbIdx = (lbIdx + 1) % lbList.length; paintLightbox(); });
  $('#lightbox').addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') $('#lbPrev').click(); if (e.key === 'ArrowRight') $('#lbNext').click(); });

  /* ---------------------------------------------------------------- collection rooms */
  const previewNote = () => (U.preview ? '<div class="note"><svg><use href="#i-cards"/></svg><p>You are looking at all cards. Your real progress has not changed.</p><button class="btn" type="button" data-preview-off>Turn off</button></div>' : '');
  document.addEventListener('click', (e) => { if (e.target.closest('[data-preview-off]')) { U.preview = false; U.afterPreview(); } });
  const metaOf = (L, it) => (L.key === 'icons' ? it.years : L.key === 'innovations' ? it.year : L.key === 'masterpieces' ? `${it.facts[0][1]}, ${it.facts[1][1]}` : it.subtitle);
  let roomSig = '';
  function renderRoom(L) {
    const c = U.S.progress.celebrated, base = (L.n - 1) * 12, n = clamp(c - base, 0, 12);
    $('#roomBadge').textContent = `${n} of 12`;
    const wait = !U.levelUnlocked(L.n) && !U.preview;
    const note = wait ? `<div class="note"><svg><use href="#i-lock"/></svg><p>This room opens after <b>${base} hours</b> of focus. You have about <b>${esc(fmtDur(Math.max(MIN, base * HOUR - U.liveFocusMs()), true))}</b> to go.</p></div>` : previewNote();
    if ($('#roomNote').innerHTML !== note) $('#roomNote').innerHTML = note;
    const sig = `${L.key}:${n}:${U.preview}`;
    if (sig === roomSig) return;
    roomSig = sig;
    $('#roomTitle').textContent = L.title; $('#roomText').textContent = `${L.text} Hours ${base + 1} to ${base + 12}.`;
    const grid = $('#roomGrid');
    grid.className = `cards${L.wall ? ' wall' : ''}`; grid.dataset.lv = L.n;
    grid.innerHTML = L.items.map((it, i) => {
      const hr = base + i + 1, open = U.isOpen(hr), p = U.pic(it);
      const pic = `<span class="pic">${open ? `<img src="${p.thumb}" alt="" loading="lazy" width="${p.w}" height="${p.h}">` : U.cardBack(`Hour ${hr}`)}</span>`;
      return `<button class="card ${open ? 'open' : 'locked'}" type="button" data-i="${i}" style="${U.arVars(p)}" aria-label="${open ? esc(it.name) : `Face down. Turns over in hour ${hr}`}">
        ${L.gilt ? `<span class="gilt">${pic}</span>` : pic}<span class="cap">${open ? `<b>${esc(it.name)}</b><span>${esc(metaOf(L, it))}</span>` : `<span>Turns over in hour ${hr}</span>`}</span></button>`;
    }).join('');
  }
  $('#roomGrid').addEventListener('click', (e) => {
    const card = e.target.closest('.card'); if (!card) return;
    const L = LEVELS[+$('#roomGrid').dataset.lv - 1], i = +card.dataset.i;
    if (card.classList.contains('locked')) { U.toast('🔒', `This card turns over in hour ${(L.n - 1) * 12 + i + 1}. Keep going!`); return; }
    openItem(L.key, i);
  });

  let itemCtx = null;
  function openItem(key, i) {
    const L = LEVELS.find((x) => x.key === key), it = L.items[i], base = (L.n - 1) * 12;
    if (!it || !U.isOpen(base + i + 1)) return;
    const opened = L.items.map((_, k) => k).filter((k) => U.isOpen(base + k + 1)), pos = opened.indexOf(i), p = U.pic(it);
    itemCtx = { L, i, opened, pos };
    const d = $('#itemDlg');
    d.style.setProperty('--room', L.room);
    $('#itemLayout').classList.toggle('wide', p.w / p.h > 1.45);
    const pic = `<span class="pic" style="${L.gilt ? '' : 'border-radius:8px'}"><img src="${p.src}" alt="${esc(it.name)}" width="${p.w}" height="${p.h}"></span>`;
    $('#itemImg').style.cssText = U.arVars(p);
    $('#itemImg').innerHTML = L.gilt ? `<span class="gilt">${pic}</span>` : pic;
    $('#itemKicker').textContent = `${L.noun} ${i + 1} of 12, hour ${base + i + 1}`;
    $('#itemTitle').textContent = it.name;
    $('#itemNl').textContent = it.dutch && it.dutch !== it.name ? it.dutch : '';
    $('#itemSub').textContent = it.subtitle;
    const facts = it.facts || (key === 'icons' ? [['Lived', it.years], ['Known for', it.field]] : [['Year', it.year]]);
    $('#itemFacts').innerHTML = facts.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');
    $('#itemStory').innerHTML = it.story.map((x) => `<p>${x}</p>`).join('');
    $('#itemPrev').disabled = pos <= 0; $('#itemNext').disabled = pos >= opened.length - 1;
    U.openDlg(d);
    d.scrollTop = 0; $('.item-side', d).scrollTop = 0;
  }
  U.openItem = openItem;
  const stepItem = (dir) => { const k = itemCtx && itemCtx.opened[itemCtx.pos + dir]; if (k !== undefined) openItem(itemCtx.L.key, k); };
  $('#itemPrev').addEventListener('click', () => stepItem(-1));
  $('#itemNext').addEventListener('click', () => stepItem(1));
  $('#itemDlg').addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') stepItem(-1); if (e.key === 'ArrowRight') stepItem(1); });
  $('#itemImg').addEventListener('click', () => { const { L, opened, pos } = itemCtx; openLightbox(opened.map((k) => { const p = U.pic(L.items[k]); return { src: p.src, caption: L.items[k].name, w: p.w }; }), pos); });

  /* ---------------------------------------------------------------- Nederland */
  (function petals() {
    const g = $('#rosettePetals'); if (!g) return;
    let h = '';
    for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; h += `<circle cx="${(64 + Math.cos(a) * 40).toFixed(1)}" cy="${(56 + Math.sin(a) * 40).toFixed(1)}" r="10"/>`; }
    g.innerHTML = h;
  })();
  const statCard = (s) => `<div class="stat-card"><div class="sc-name">${esc(s.name)}</div><div class="sc-hint">${esc(s.hint)}</div><div class="sc-val"></div><div class="sc-bar"><div></div></div><div class="sc-range"><span>Start ${esc(s.fmtEnd(s.from))}</span><span>Goal ${esc(s.fmtEnd(s.to))}</span></div></div>`;
  const grid = (sel, set) => { $(sel).innerHTML = set.map(statCard).join(''); return $$(`${sel} .stat-card`).map((el, i) => ({ s: set[i], val: $('.sc-val', el), bar: $('.sc-bar > div', el) })); };
  const statEls = grid('#statGrid', STATS), legacyEls = grid('#legacyGrid', LEGACY);

  function renderNederland() {
    const c = U.S.progress.celebrated;
    const tile = (g, i) => (c >= i + 1
      ? `<button class="tile" type="button" data-g="${i}" aria-label="${esc(g.name)}">${U.orn}${g.emo ? `<span class="t-emo2" aria-hidden="true">${g.emo}</span>` : ''}<span class="t-name"${g.word ? ' lang="nl"' : ''}>${esc(g.name)}</span></button>`
      : `<div class="tile locked" role="img" aria-label="Opens in hour ${i + 1}">${U.orn}<span class="t-num">${i + 1}</span></div>`);
    $('#giftGrid').innerHTML = GIFTS.slice(0, S1_H).map((g, i) => tile(g, i)).join('');
    $('#wordGrid').innerHTML = GIFTS.slice(S1_H).map((g, i) => tile(g, i + S1_H)).join('');
    paintReport();
    paintNederland();
  }
  function streak() {
    const days = U.S.progress.days;
    let n = 0; const d = new Date();
    const has = (dt) => (days[U.dayKey(dt.getTime())]?.ms || 0) >= MIN;
    if (!has(d) && !(U.S.timer.mode === 'focus' && U.elapsed() >= MIN)) d.setDate(d.getDate() - 1);
    else if (!has(d)) return 1;
    while (has(d)) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function paintReport(now = Date.now()) {
    const P = U.S.progress;
    const live = U.liveFocusMs(now);
    const active = Object.values(P.days).filter((x) => x.ms >= MIN).length;
    $('#reportBoxes').innerHTML = [
      [fmtDur(live), 'focused in total'], [P.sessions, 'focus rounds finished'], [active, active === 1 ? 'day with focus' : 'days with focus'], [streak(), 'days in a row'],
    ].map(([v, l]) => `<div class="report-box"><div class="rb-val">${esc(v)}</div><div class="rb-lab">${esc(l)}</div></div>`).join('');
    const days = [];
    for (let k = 6; k >= 0; k--) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - k); days.push(d); }
    const curExtra = U.S.timer.mode === 'focus' ? U.elapsed(U.S.timer, now) : 0;
    const vals = days.map((d, k) => (P.days[U.dayKey(d.getTime())]?.ms || 0) + (k === 6 ? curExtra : 0));
    const max = Math.max(HOUR, ...vals);
    $('#weekBars').innerHTML = vals.map((v, k) => `<div class="day"><span class="bv">${v >= MIN ? fmtDur(v).replace(/^0h /, '') : ''}</span><div class="bar${k === 6 ? ' today' : ''}${v / max > .25 ? ' big' : ''}" style="height:${Math.max(1.5, (v / max) * 130)}px"></div></div>`).join('');
    $('#weekLabels').innerHTML = days.map((d, k) => `<span>${k === 6 ? 'Today' : d.toLocaleDateString('en-GB', { weekday: 'short' })}</span>`).join('');
  }
  let lastReportPaint = 0;
  function paintNederland(now = Date.now()) {
    if (currentView !== 'nederland') return;
    const h = U.liveHours(now);
    for (const m of statEls) {
      const t = m.s.fmt(U.statAt(m.s, h));
      if (m.val.textContent !== t) m.val.textContent = t;
      m.bar.style.width = `${U.curve(h) * 100}%`;
    }
    const c = U.S.progress.celebrated;
    for (const m of legacyEls) {
      const t = m.s.fmt(U.legacyAt(m.s, m.s.id === 'art' ? c : h));
      if (m.val.textContent !== t) m.val.textContent = t;
      m.bar.style.width = `${(m.s.id === 'art' ? U.legacyCurve(c) : U.legacyCurve(h)) * 100}%`;
    }
    $('#legacyGrid').classList.toggle('off', c < S1_H);
    $('#legacyText').textContent = c < S1_H ? 'Season 2 starts after hour 36. Then these three begin to grow.' : c >= GOAL_H ? 'Complete. Warm, admired and full of treasures.' : `Season 2 is running. ${fmtDur(Math.max(MIN, GOAL_H * HOUR - U.liveFocusMs(now)), true)} of focus to go.`;
    const r = U.rankAt(h);
    $('#bigRank').textContent = `#${r}`;
    $('#rankTitle').textContent = r === 1 ? 'The best country in the world to live in!' : `Best country to live in: #${r}`;
    $('#rankText').textContent = r === 1
      ? 'You did it. 36 hours of focus turned the Netherlands into number one. Gefeliciteerd!'
      : `Focus for ${fmtDur(Math.max(MIN, S1_H * HOUR - U.liveFocusMs(now)), true)} more and the Netherlands climbs to number one in the world.`;
    if (now - lastReportPaint > 15000) { lastReportPaint = now; paintReport(now); }
  }
  U.paintNederland = paintNederland;
  $('#view-nederland').addEventListener('click', (e) => {
    const t = e.target.closest('.tile[data-g]'); if (!t) return;
    const g = GIFTS[+t.dataset.g];
    $('#giftEmo').textContent = g.emo || ''; $('#giftEmo').hidden = !g.emo; $('#giftTitle').textContent = g.name; $('#giftText').textContent = g.word ? `Say “${g.say}”. ${g.text}` : g.text;
    $('#giftHour').textContent = `From hour ${+t.dataset.g + 1}`;
    U.openDlg($('#giftDlg'));
  });

  /* ---------------------------------------------------------------- lifecycle */
  function resync() {
    U.tick();
    if (U.Store.kind === 'cloud') {
      U.Store.get(U.slot()).then((raw) => {
        const other = U.parse(raw);
        if (other) { U.S = U.merge(U.S, other); afterStateChange(); }
      });
    }
  }
  function afterStateChange() {
    U.keepAwake(U.S.timer.running); U.heartbeat();
    roomSig = '';
    U.render();
  }
  U.afterStateChange = afterStateChange;
  U.afterReset = () => { selectedProv = null; roomSig = ''; afterStateChange(); if (currentView === 'map') renderProvIntro(); };

  U.afterPreview = () => { roomSig = ''; $('#provDetail').dataset.state = ''; U.render(); };

  document.addEventListener('visibilitychange', () => { if (!document.hidden) resync(); else U.flush(); });
  window.addEventListener('focus', resync);
  window.addEventListener('pageshow', resync);
  window.addEventListener('pagehide', () => U.flushSync());
  document.addEventListener('freeze', () => U.flushSync());
  document.addEventListener('resume', resync);
  window.addEventListener('storage', (e) => {
    if (e.key !== U.slot() || !e.newValue) return;
    const other = U.parse(e.newValue);
    if (!other) return;
    U.S = U.merge(U.S, other);
    afterStateChange();
  });
  // unlock audio on the first interaction (needed for the alarm in background tabs)
  ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => U.primeAudio(), { once: true, capture: true }));

  async function init() {
    buildMap();
    try {
      const saved = U.parse(await U.Store.get(U.slot()));
      if (saved) U.S = saved;
    } catch (e) { /* start fresh */ }
    // a round that ended while the page was closed
    const t = U.S.timer;
    if (t.running && t.elapsedBefore + (Date.now() - t.startedAt) >= t.durationMs) {
      U.complete(t.startedAt + (t.durationMs - t.elapsedBefore));
    }
    if (U.S.timer.running) { U.keepAwake(true); U.heartbeat(); }
    route();
    U.render();
    U.checkUnlocks();
    U.save();
    if (!location.hash) history.replaceState(null, '', location.pathname + location.search + '#timer');
    window.dispatchEvent(new CustomEvent('uu-ready'));
  }
  init();
})();
