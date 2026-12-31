/* ==========================================================================
   Oranje Uurwerk: accounts. The site works without one; nothing loads from
   Firebase until somebody signs in here or in The Magic of America.
   uurwerk/{uid}            settings, tasks, progress and the running timer
   uurwerk/{uid}/log/{id}   one document for every focus round
   ========================================================================== */
(() => {
  'use strict';
  const U = window.__UU, cfg = window.FIREBASE_CONFIG || {};
  const ready = !!(cfg.apiKey && cfg.projectId && cfg.appId) && location.protocol !== 'file:' && U.Store.kind === 'local';
  const AM_ACCT = 'magic-of-america-2027-account';
  const say = (k, d) => window.dispatchEvent(new CustomEvent(k, { detail: d }));
  const ls = (k) => { try { return window.localStorage.getItem(k); } catch (e) { return null; } };
  let F = null, auth = null, fs = null, user = null, stops = [], timer = 0, busy = false, again = false, leaving = false, known = '';
  const C = window.UCloud = { ready, state: U.acct ? 'loading' : 'out', err: '', am: null };
  const set = (state, err = '') => { if (C.state === state && C.err === err) return; C.state = state; C.err = err; say('uu-cloud'); };

  const HELP = {
    'auth/invalid-credential': 'The email or the password is not right.', 'auth/wrong-password': 'The email or the password is not right.', 'auth/user-not-found': 'The email or the password is not right.',
    'auth/invalid-email': 'That is not a complete email address.', 'auth/missing-email': 'Write your email address first.', 'auth/missing-password': 'Write a password.',
    'auth/email-already-in-use': 'That email already has an account. Sign in the way you did the first time.', 'auth/account-exists-with-different-credential': 'That email already has an account. Sign in the way you did the first time.',
    'auth/weak-password': 'Use at least six characters for the password.', 'auth/popup-blocked': 'The browser blocked the Google window. Allow pop-ups for this site, or use email and password.',
    'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.', 'auth/user-disabled': 'This account has been switched off.',
    'auth/network-request-failed': 'There is no connection. Check the internet and try again.', 'auth/unauthorized-domain': `Firebase does not know this address yet. Add ${location.hostname} in Authentication, Settings, Authorized domains.`,
    'permission-denied': 'The account is open, but the timer may not save to it yet. The owner of this site has to publish the newest firestore.rules in the Firebase console. Your hours are safe on this device.',
    'resource-exhausted': 'The free daily limit is used up. Your hours are safe on this device and go out tomorrow.',
  };
  const code = (e) => String((e && e.code) || '').replace(/^firestore\//, '');
  C.text = (e) => HELP[code(e)] || `Something went wrong (${code(e) || (e && e.message) || 'unknown'}).`;

  async function sdk() {
    if (F) return F;
    if (!ready) throw { code: 'auth/network-request-failed' };
    const m = await import(new URL('firebase-sdk.js', C.base).href).catch(() => { throw { code: 'auth/network-request-failed' }; });
    if (F) return F;
    const app = m.initializeApp(cfg, 'magic-of-america'); // the same name as there, so one sign-in counts for both
    auth = m.getAuth(app); fs = m.getFirestore(app); auth.useDeviceLanguage();
    F = m; m.onAuthStateChanged(auth, changed); await auth.authStateReady();
    return F;
  }
  C.base = document.currentScript.src;
  const root = () => F.doc(fs, 'uurwerk', user.uid), log = () => F.collection(root(), 'log');

  async function changed(u) {
    if (leaving) return;
    const left = U.acct && user ? pending() : Object.keys(U.S.out).length;
    user = u;
    if (!u) {
      stop();
      if (U.acct) { const key = U.slot(); U.openSlot(null); if (!left) { try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ } } say('uu-account'); }
      set('out'); return;
    }
    if (!U.acct || U.acct.uid !== u.uid) {
      /* First make sure that the account can be reached. Until then the hours of this browser stay on screen. */
      set('loading');
      try { await F.runTransaction(fs, (tx) => tx.get(root())); } catch (e) {
        if (user !== u) return;
        if (!navigator.onLine || ['unavailable', 'deadline-exceeded', 'internal', 'unknown'].includes(code(e))) { set('offline'); clearTimeout(timer); timer = setTimeout(() => { if (user === u && !stops.length) changed(u); }, 20000); } else set('error', C.text(e));
        return;
      }
      if (user !== u) return;
      U.openSlot({ uid: u.uid, email: u.email || u.displayName || 'your account' }); say('uu-account');
    }
    start();
  }

  /* What goes into the main document */
  const plain = (v) => JSON.parse(JSON.stringify(v));
  function body(S) {
    const { base, epoch, cycle, celebrated, finaleShown, finale2Shown, doneAt, seen } = S.progress;
    return plain({ v: 2, settings: S.settings, settingsAt: S.settingsAt, progress: { epoch, base, cycle, celebrated, finaleShown, finale2Shown, doneAt, seen }, timer: S.timer, tasks: S.tasks, activeTaskId: S.activeTaskId, tasksAt: S.tasksAt, link: S.link, linkAt: S.linkAt });
  }
  const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
  const same = (S) => JSON.stringify(sorted(body(S)));
  const pending = () => Object.keys(U.S.out).length + (user && known && known !== same(U.S) ? 1 : 0);
  const take = (raw) => { const o = U.sanitize(raw); o.out = {}; return o; };
  function absorb(o) {
    const before = JSON.stringify([same(U.S), U.S.log]);
    U.S = U.merge(U.S, o);
    if (JSON.stringify([same(U.S), U.S.log]) === before) return;
    U.Store.setSync(U.slot(), JSON.stringify(U.S));
    U.afterStateChange(); U.checkUnlocks();
  }

  function start() {
    stop(); if (!user) return;
    set('syncing');
    const uid = user.uid, mine = () => user && user.uid === uid && U.acct && U.acct.uid === uid;
    const fail = (e) => { stop(true); set('error', C.text(e)); };
    let need = 2, had = false;
    const first = () => { need -= 1; if (need === 0) greet(had); };
    const once = (f) => { let done = false; return (s) => { if (!mine()) return; f(s); if (!done && !s.metadata.fromCache) { done = true; first(); } }; };
    const live = { includeMetadataChanges: true };
    stops = [
      F.onSnapshot(root(), live, once((s) => { if (!s.exists() || s.metadata.hasPendingWrites) return; had = true; const o = take(s.data()); known = same(o); absorb(o); }), fail),
      F.onSnapshot(F.query(log(), F.where('t0', '>', F.Timestamp.fromMillis(Math.max(0, U.S.last - 12e4)))), live, once((s) => {
        const l = {}; let last = U.S.last;
        s.docChanges().forEach((c) => { if (c.type === 'removed' || c.doc.metadata.hasPendingWrites) return; const d = c.doc.data(); l[c.doc.id] = { ...d, id: c.doc.id }; last = Math.max(last, d.t0 && d.t0.toMillis ? d.t0.toMillis() : 0); });
        if (!Object.keys(l).length) return;
        had = true;
        const o = U.freshState(); o.progress.epoch = -1; o.timer.at = 0; Object.assign(o, U.sanitize({ log: l })); o.progress.epoch = -1; o.timer.at = 0; o.last = last; absorb(o);
      }), fail),
    ];
    watchAmerica();
  }
  function stop(keep) { stops.forEach((f) => f()); stops = []; clearTimeout(timer); known = ''; if (!keep) { amStops.forEach((f) => f()); amStops = []; C.am = null; } }

  /* Today's list from The Magic of America, for a device on which that site was never opened */
  let amStops = [], amDay = '';
  function watchAmerica() {
    amStops.forEach((f) => f()); amStops = []; if (!user) return;
    amDay = U.dayKey(); C.am = { day: amDay, t: null, cats: [], subs: [] };
    const r = F.doc(fs, 'magicOfAmerica', user.uid), quiet = () => {}, am = C.am;
    amStops = [
      F.onSnapshot(r, (s) => { if (s.exists()) { const d = s.data(); am.cats = d.cats || []; am.subs = d.subs || []; am.on = true; say('uu-america'); } }, quiet),
      F.onSnapshot(F.doc(F.collection(r, 'days'), amDay), (s) => { am.t = s.exists() ? (s.data().t || []) : []; am.del = s.exists() ? (s.data().del || {}) : {}; say('uu-america'); }, quiet),
    ];
  }
  setInterval(() => { if (user && amStops.length && amDay !== U.dayKey()) watchAmerica(); }, 30000);

  /* The first time an account opens on a device that already has hours of its own */
  async function greet(had) {
    const g = U.parse(U.Store.getSync(U.KEY)), hours = g ? g.progress.focusMs : 0;
    const some = g && (hours > 0 || g.tasks.length || g.timer.running || Object.keys(g.log).length);
    if (some && !U.acct.apart) {
      let add = true;
      if (had && hours > 0) add = await U.confirmBox('Add your hours to this account?', `This browser has ${U.fmtDur(hours, true)} of focus from before you signed in.`, 'Add them', 'Keep apart');
      if (!U.acct) return;
      if (add) adopt(g, had); else { U.acct.apart = true; try { window.localStorage.setItem(U.ACCT, JSON.stringify(U.acct)); } catch (e) { /* ignore */ } }
    }
    push();
  }
  function adopt(g, had) {
    const S = U.S;
    if (g.progress.epoch === S.progress.epoch) { U.S = U.merge(S, g); } else if (!had && S.progress.focusMs === 0) { const last = S.last; g.last = last; U.S = g; } else {
      const P = S.progress;
      P.base.ms += g.progress.focusMs; P.base.n += g.progress.sessions; P.base.u = Math.max(Date.now(), P.base.u + 1);
      for (const [k, v] of Object.entries(g.progress.days)) { const d = P.base.days[k] || (P.base.days[k] = { ms: 0, n: 0 }); d.ms += v.ms; d.n += v.n; }
      for (const e of Object.values(g.log)) if (!S.log[e.id]) S.log[e.id] = e;
      const ids = new Set(S.tasks.map((t) => t.id)); const more = g.tasks.filter((t) => !ids.has(t.id)); if (more.length) { S.tasks.push(...more); U.touchTasks(); }
      if (g.timer.running && !S.timer.running) { S.timer = g.timer; U.touchTimer(); }
      U.recount(S);
    }
    for (const id of Object.keys(g.log)) U.S.out[id] = 1;
    U.Store.setSync(U.slot(), JSON.stringify(U.S));
    try { window.localStorage.removeItem(U.KEY); } catch (e) { /* ignore */ }
    U.afterStateChange(); U.checkUnlocks();
    U.toast('✅', 'Your hours are in your account now.');
  }

  const later = (ms = 1500) => { clearTimeout(timer); timer = setTimeout(push, ms); };
  async function push() {
    if (!user || !stops.length) return;
    if (busy) { again = true; return; }
    if (!navigator.onLine) { set('offline'); return; }
    busy = true; const uid = user.uid, ours = () => user && user.uid === uid && U.acct && U.acct.uid === uid;
    try {
      if (known !== same(U.S)) {
        set('syncing');
        const o = await F.runTransaction(fs, async (tx) => {
          const s = await tx.get(root()), c = s.exists() ? take(s.data()) : null;
          const m = c ? U.merge({ ...plain(U.S), log: {}, out: {} }, c) : U.S;
          if (!c || same(m) !== same(c)) tx.set(root(), { ...body(m), t0: F.serverTimestamp() });
          return take(body(m));
        });
        if (!ours()) return;
        known = same(o); absorb(o);
      }
      let ids = Object.keys(U.S.out);
      while (ours() && ids.length) {
        set('syncing');
        const part = ids.slice(0, 40), sent = Object.fromEntries(part.map((id) => [id, plain(U.S.log[id] || null)]));
        await F.runTransaction(fs, async (tx) => {
          const L = part.filter((id) => sent[id]), refs = L.map((id) => F.doc(log(), id)), ds = await Promise.all(refs.map((r) => tx.get(r)));
          ds.forEach((d, i) => { const e = sent[L[i]]; if (!d.exists() || (+d.data().u || 0) < e.u) tx.set(refs[i], { ...e, t0: F.serverTimestamp() }); });
        });
        if (!ours()) return;
        for (const id of part) if (!U.S.log[id] || U.S.log[id].u === sent[id].u) delete U.S.out[id];
        U.Store.setSync(U.slot(), JSON.stringify(U.S));
        const next = Object.keys(U.S.out); if (next.length === ids.length) break; ids = next;
      }
      set('synced');
      if (known !== same(U.S)) again = true;
    } catch (e) {
      const k = code(e);
      if (['unavailable', 'deadline-exceeded', 'aborted', 'cancelled', 'internal', 'unknown'].includes(k) || !navigator.onLine) { set('offline'); timer = setTimeout(push, 20000); } else { set('error', C.text(e)); if (k === 'resource-exhausted') timer = setTimeout(push, 36e5); }
    } finally { busy = false; if (again) { again = false; later(300); } }
  }

  C.warm = () => { sdk().catch(() => {}); };
  C.google = async () => { await sdk(); const p = new F.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); await F.signInWithPopup(auth, p); };
  C.signIn = async (e, p) => { await sdk(); await F.signInWithEmailAndPassword(auth, e, p); };
  C.create = async (e, p) => { await sdk(); await F.createUserWithEmailAndPassword(auth, e, p); };
  C.reset = async (e) => { await sdk(); if (!e) throw { code: 'auth/missing-email' }; await F.sendPasswordResetEmail(auth, e); };
  C.retry = async () => { await sdk(); if (user) await changed(user); };
  C.signOut = async () => {
    await U.flush();
    if (user && stops.length) { await push(); }
    if (pending() && !(await U.confirmBox('Sign out now?', 'Some hours on this device have not reached your account yet. If you sign out now, they are lost.', 'Sign out anyway'))) return false;
    const key = U.slot();
    leaving = true;
    try { stop(); await sdk().catch(() => {}); if (auth) await F.signOut(auth); } finally { leaving = false; }
    user = null; U.openSlot(null); try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ }
    set('out'); say('uu-account'); return true;
  };

  window.addEventListener('uu-save', () => { if (user && stops.length) later(); });
  window.addEventListener('online', () => { if (user) { if (stops.length) push(); else changed(user); } else boot(); });
  window.addEventListener('offline', () => { if (user) set('offline'); });
  document.addEventListener('visibilitychange', () => { if (user && (document.hidden ? pending() : C.state === 'offline')) push(); });
  /* Somebody signed in on The Magic of America, in this same browser */
  window.addEventListener('storage', (e) => { if (e.key === AM_ACCT && e.newValue && !user) boot();
    if (e.key === U.ACCT) { // another tab signed in or out
      let a = null; try { a = JSON.parse(e.newValue); } catch (x) { a = null; }
      if ((a && a.uid) === (U.acct && U.acct.uid)) return;
      stop(); U.openSlot(a, true); say('uu-account'); if (a) { if (user && user.uid === a.uid) start(); else boot(); } else { user = null; set('out'); }
    }
  });
  function boot() { if (ready && (U.acct || ls(AM_ACCT))) sdk().catch((e) => set(navigator.onLine ? 'error' : 'offline', navigator.onLine ? C.text(e) : '')); }
  window.addEventListener('uu-ready', () => { if (!ready && U.acct) U.openSlot(null); boot(); });
})();
