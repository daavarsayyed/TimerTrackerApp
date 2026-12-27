(function () {
  'use strict';
  const E = window.Engine, N = window.Native || null, P = E.PRAYERS;
  const $ = (q) => document.querySelector(q), app = $('#app'), sheetEl = $('#sheet'), toastEl = $('#toast');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const DAYS = ['Itwaar', 'Peer', 'Mangal', 'Budh', 'Jumeraat', 'Jumu\'ah', 'Sanichar'], MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const IC = {
    home: '<path d="M4 20V11a8 8 0 0 1 16 0v9M2 20h20M9.500 20v-5a2.500 2.500 0 0 1 5 0v5"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 1.500-2M4 12l1 1 1.500-2M4 18l1 1 1.500-2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.500 1.500M16.900 16.900l1.500 1.500M5.600 18.400l1.500-1.500M16.900 7.100l1.500-1.500"/>', wave: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10.500v3"/>',
    pin: '<path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', l: '<path d="M14.500 6l-6 6 6 6"/>', r: '<path d="M9.500 6l6 6-6 6"/>', up: '<path d="M6 14l6-6 6 6"/>', dn: '<path d="M6 10l6 6 6-6"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', plus: '<path d="M12 5v14M5 12h14"/>', play: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>'
  };
  const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

  // ---- state ----
  let S = load(), view = 'aaj', sec = 'fajr', secDate = null, active = {}, arrange = false, sheet = null, today = '', G = { state: 'idle', n: 0, count: 27 }, info = {}, obStep = 0, sid = 0;
  function load() {
    let t = null;
    try { t = N ? N.getState() : localStorage.getItem('tt'); } catch (e) { /* preview */ }
    const d = E.defaults();
    if (!t) return d;
    try { return E.adopt(JSON.parse(t)); } catch (e) { return d; }
  }
  function save(sched) {
    const t = JSON.stringify(S);
    try { if (N) N.saveState(t); else localStorage.setItem('tt', t); } catch (e) { toast('Save nahi ho saka'); }
    if (sched) schedule();
  }
  function schedule() {
    if (!S.ready || !S.loc) return;
    if (N) { N.setAgenda(JSON.stringify(E.agenda(S, Date.now(), 91))); N.setWall(JSON.stringify(E.wallData(S, Date.now(), 92))); }
    refreshInfo();
  }
  function refreshInfo() { if (N) { try { info = JSON.parse(N.info()); } catch (e) { info = {}; } } }
  const now = () => Date.now() + (window.TT_SHIFT || 0);
  const tz = () => S.loc.tz;
  const ck = (ms) => E.clock(ms, tz());
  const td = () => E.dateOf(now(), tz());
  const dlabel = (ds) => DAYS[E.dow(ds)] + ', ' + (+ds.slice(8)) + ' ' + MON[+ds.slice(5, 7) - 1];
  const haptic = (ms) => { if (N) N.haptic(ms); };
  let tt;
  function toast(msg, label, fn) {
    clearTimeout(tt);
    toastEl.innerHTML = `<div><span>${esc(msg)}</span>${label ? `<button>${esc(label)}</button>` : '<i></i>'}</div>`;
    if (label) toastEl.querySelector('button').onclick = () => { toastEl.innerHTML = ''; fn(); };
    tt = setTimeout(() => { toastEl.innerHTML = ''; }, label ? 7000 : 3200);
  }

  function phase() {
    const d = E.day(S, td()), t = now(); if (!d) return ['night', 0.5];
    const f = (t - d.sunrise) / (d.sunset - d.sunrise);
    return [t < d.fajr || t >= d.isha ? 'night' : t < d.sunrise ? 'fajr' : t < d.noon ? 'morning' : t < d.asr ? 'zuhar' : t < d.maghrib ? 'asr' : 'maghrib', f];
  }
  const SPOT = { fajr: 0, zuhar: 0.5, asr: 0.8, maghrib: 0.985, ishaa: 0 };
  const scene = (p, f) => Scene.svg(p, f === undefined ? SPOT[p] : f, ++sid);
  function applyTheme() {
    let dark = S.theme === 'dark';
    if (S.theme === 'auto' && S.loc) { const d = E.day(S, td()); if (d) dark = now() < d.sunrise || now() >= d.maghrib; }
    document.documentElement.classList.toggle('dark', dark);
  }

  // agli jamaat, warna agli namaaz ka shuru waqt
  function nextUp() {
    const t = now(), c = [];
    [0, 1].forEach((k) => { const ds = E.addDays(td(), k), d = E.day(S, ds); if (d) P.forEach((p) => { const j = E.jamaat(S, ds, p); c.push(j ? { p, at: j, j: 1, ds } : { p, at: d[p], ds }); }); });
    return c.filter((x) => x.at > t).sort((a, b) => a.at - b.at)[0];
  }
  function left(ms) {
    const m = Math.max(0, Math.ceil(ms / 60000));
    const h = Math.floor(m / 60);
    return (h ? h + (h > 1 ? ' ghante ' : ' ghanta ') : '') + (m % 60 || !h ? (m % 60) + ' minute' : '');
  }
  const jname = (p, ds) => (p === 'zuhar' && E.dow(ds) === 5 && S.jamaat.jumuah ? 'Jumu\'ah' : E.NAMES[p]);

  // ---- screens ----
  function vAaj() {
    const ds = td(), d = E.day(S, ds), [ph, f] = phase();
    if (!d) return `<main><div class="ttl"><h1>Aaj</h1></div><div class="wrap"><div class="card empty"><p>Is jagah aaj sooraj ka hisaab nahi ban sakta. Settings mein sheher badlo.</p><button class="btn p" data-a="settings">Settings</button></div></div></main>`;
    const n = nextUp(), g = nextGinti(), kal = n.ds !== ds, ds2 = n.ds, d2 = E.day(S, ds2), nw = d2[n.p], nj = E.jamaat(S, ds2, n.p);
    const rows = P.map((p) => {
      const j = E.jamaat(S, ds2, p), pr = kal ? { all: 0 } : E.progress(E.section(S, ds, p)), on = S.alarms[p];
      return `<div class="prow ${n.p === p ? 'next' : ''}"><button data-a="open" data-p="${p}" style="min-height:60px"><div class="n">${jname(p, ds2)}</div>${pr.all ? `<div class="sm mute num">${pr.done}/${pr.all}</div>` : ''}</button>
      <span class="w num" aria-label="${E.NAMES[p]} ka waqt">${ck(d2[p])}</span>
      <button class="j num ${j ? '' : 'set'}" data-a="jamaat" data-p="${p}" aria-label="${E.NAMES[p]} jamaat ka waqt badlo">${j ? ck(j) : 'Set karo'}</button>
      <button class="sw" role="switch" aria-checked="${!!on}" aria-label="${E.NAMES[p]} alarm" data-a="alarm" data-p="${p}"><i></i></button></div>`;
    }).join('');
    const issues = problems();
    return `<main><section class="hero home">${scene(ph, f)}<div class="in">
      <div class="hbar"><button class="pill" data-a="city">${ic('pin')}<b>${esc(S.loc.name)}</b></button><button class="pill" data-a="settings" aria-label="Settings">${ic('gear')}</button></div>
      <h1 class="hn">${jname(n.p, ds2)}</h1>
      <div class="duo num"><div><span>Namaaz ka waqt</span><b>${ck(nw)}</b></div><button data-a="jamaat" data-p="${n.p}" aria-label="Jamaat ka waqt badlo"><span>Jamaat</span>${nj ? `<b>${ck(nj)}</b>` : '<b class="no">Set karo</b>'}</button><p class="left num" id="left">${now() < nw ? 'Waqt shuru hone mein ' + left(nw - now()) : 'Jamaat mein ' + left(nj - now())}</p></div></div></section>
      <div class="wrap two"><div class="stk">
      ${issues.length ? `<button class="warn" style="margin:0;text-align:left" data-a="settings">${esc(issues[0].t)} Theek karne ke liye dabao.</button>` : ''}
      ${g ? `<button class="gcard" data-a="tab" data-v="ginti"><div><div class="b" style="font-size:18px">${E.NAMES[g.p]} se pehle ki ginti</div><div class="gm num">${E.dateOf(g.at, tz()) === ds ? 'Aaj' : 'Kal'} ${ck(g.at)} par khud shuru, 1 se ${S.ginti.count}</div></div><span class="go">${ic('wave')}</span></button>` : ''}
      ${tahCard()}
      <div class="g2"><div class="card end"><div class="sm mute">Sahar ka aakhri waqt</div><div class="t num">${ck(d2.saharEnd)}</div></div><div class="card end"><div class="sm mute">Fajr ka aakhri waqt</div><div class="t num">${ck(d2.sunrise)}</div></div></div>
      </div><div class="stk times"><div class="card"><div class="phead" aria-hidden="true"><span></span><span>Waqt</span><span>Jamaat</span><span>Alarm</span></div>${rows}</div><p class="sm mute num" style="padding:0 6px">${kal ? 'Kal, ' : ''}${dlabel(ds2)}. Asr ${S.madhhab === 'shafai' ? 'Shafai' : 'Hanafi'} hisaab se hai. ${S.madhhab === 'shafai' ? 'Hanafi' : 'Shafai'} waqt ${ck(S.madhhab === 'shafai' ? d2.asrHanafi : d2.asrShafai)}.</p></div></div></main>`;
  }
  function nextGinti() {
    const c = [];
    [0, 1].forEach((k) => E.gintiFor(S).forEach((p) => { const at = E.gintiAt(S, E.addDays(td(), k), p); if (at && at > now()) c.push({ at, p }); }));
    return c.sort((x, y) => x.at - y.at)[0] || null;
  }
  function nextTah() {
    for (let k = 0; k < 3; k++) { const t = E.tahajjudAt(S, E.addDays(td(), k)); if (t && t > now()) return t; }
    return null;
  }
  const when = (ms) => (E.dateOf(ms, tz()) === td() ? (E.minOf(ms, tz()) < 720 ? 'Aaj' : 'Aaj raat') : 'Kal') + ' ' + ck(ms);
  const tahCard = () => { const t = nextTah(), on = S.tahajjud.on; return t ? `<div class="gcard tah"><button data-a="tah" style="flex:1;min-height:52px"><div class="b" style="font-size:18px">Tahajjud ka alarm</div><div class="gm num">${on ? when(t).replace('Aaj raat', 'Aaj') + ' par, ' + left(t - now()) + ' baaqi' : 'Band hai. Waqt chunne ke liye dabao.'}</div></button><button class="sw" role="switch" aria-checked="${on}" aria-label="Tahajjud ka alarm" data-a="tahon"><i></i></button></div>` : ''; };

  function vSec() {
    const ds = secDate || td(), isT = ds === td(), past = !isT, s = E.section(S, ds, sec), pr = E.progress(s), rec = !past || (S.days[ds] && S.days[ds][sec]);
    let a = s.items.find((i) => i.id === active[sec]); if (!a) a = s.items.find((i) => (s.c[i.id] || 0) < i.target) || s.items[0];
    const head = `<section class="hero sect">${scene(sec)}<div class="in">
      <div class="tabs" role="tablist">${P.map((p) => `<button role="tab" aria-selected="${p === sec}" data-a="sec" data-p="${p}">${E.NAMES[p]}</button>`).join('')}</div>
      <div class="sh"><div><h1>${E.NAMES[sec]}</h1></div><div class="dn"><button data-a="dprev" aria-label="Pichhla din">${ic('l')}</button><span>${isT ? 'Aaj' : (+ds.slice(8)) + ' ' + MON[+ds.slice(5, 7) - 1].slice(0, 3)}</span><button data-a="dnext" aria-label="Agla din" ${isT ? 'disabled' : ''}>${ic('r')}</button></div></div>
      <div class="bar"><i style="width:${pr.all ? pr.done / pr.all * 100 : 0}%"></i></div></div></section>`;
    if (past && !rec) return `<main>${head}<div class="wrap lift"><div class="card empty"><p class="b">Is din ka koi record nahi</p><button class="btn" data-a="dtoday">Aaj par wapas</button></div></div></main>`;
    if (!s.items.length) return `<main>${head}<div class="wrap lift"><div class="card empty"><h2>${E.NAMES[sec]} ka section abhi khaali hai</h2><p class="mute">Apni duaen, sunnat, farz aor ginti jodo.</p><button class="btn p" data-a="add">${ic('plus')}Pehli cheez jodo</button><button class="btn" data-a="copyall">Kisi aor namaaz se copy karo</button></div></div></main>`;
    const list = s.items.map((i, k) => {
      const c = s.c[i.id] || 0, f = c >= i.target;
      return arrange ? `<div class="it"><span class="m">${esc(i.name)}</span><button class="mv" data-a="mv" data-i="${i.id}" data-d="-1" aria-label="Oopar" ${k ? '' : 'disabled style="opacity:.3"'}>${ic('up')}</button><button class="mv" data-a="mv" data-i="${i.id}" data-d="1" aria-label="Neeche" ${k < s.items.length - 1 ? '' : 'disabled style="opacity:.3"'}>${ic('dn')}</button></div>`
        : `<button class="it ${i === a ? 'on' : ''}" data-a="pick" data-i="${i.id}"><span class="ck ${f ? 'done' : ''}">${f ? ic('ok') : ''}</span><span class="m">${esc(i.name)}</span><span class="num sm b mute">${i.type === 'count' || i.type === 'voice' ? (i.type === 'voice' ? i.target : c + '/' + i.target) : ''}</span></button>`;
    }).join('');
    return `<main>${head}<div class="wrap two lift"><div class="card cnt" id="cnt">${counter(a, s, past)}</div>
      <div class="stk"><div class="card">${list}</div>${past ? '' : `<div class="g2"><button class="btn" data-a="add">${ic('plus')}Nayi cheez</button><button class="btn" data-a="arr">${arrange ? 'Tarteeb ho gayi' : 'Tarteeb badlo'}</button></div>`}</div></div></main>`;
  }
  const C = 2 * Math.PI * 104;
  function counter(a, s, past) {
    const c = s.c[a.id] || 0, f = c >= a.target, cnt = a.type === 'count', voice = a.type === 'voice';
    const mid = cnt ? `<b class="num">${c}</b><span class="mute b">${a.target} mein se</span>` : `<svg class="ic" style="width:76px;height:76px;stroke-width:1.300;color:${f ? '#1F7A57' : 'var(--mute)'}" viewBox="0 0 24 24">${IC[voice && !f ? 'play' : 'ok']}</svg><span class="b ${f ? '' : 'mute'}">${f ? 'Mukammal' : voice ? 'Awaaz shuru karo' : 'Ho jaaye to dabao'}</span>`;
    return `<h2>${esc(a.name)}</h2>${a.text ? `<div class="txt" dir="auto">${esc(a.text)}</div>` : ''}
      <button class="tap" data-a="${past ? '' : voice ? 'vplay' : 'tap'}" data-i="${a.id}" aria-label="${cnt ? 'Ginti badhao, abhi ' + c : 'Mukammal karo'}" ${past ? 'disabled' : ''}><svg viewBox="0 0 230 230"><circle class="ring" cx="115" cy="115" r="104"/><circle class="arc" cx="115" cy="115" r="104" transform="rotate(-90 115 115)" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - Math.min(1, c / a.target))}" ${c ? '' : 'opacity="0"'}/></svg><span class="v">${mid}</span></button>
      ${past ? '' : `<div class="acts"><button class="btn" data-a="undo" data-i="${a.id}" ${c ? '' : 'disabled'}>${cnt ? 'Ek kam' : 'Wapas'}</button><button class="btn" data-a="edit" data-i="${a.id}">Badlo</button><button class="btn" data-a="nexti" data-i="${a.id}">Agla</button></div>`}`;
  }
  function tapItem(id, d) {
    const ds = td(), s = E.section(S, ds, sec, true), i = s.items.find((x) => x.id === id); if (!i) return;
    const o = s.c[id] || 0, n = clamp(o + d, 0, i.target); active[sec] = id;
    if (n === o) { if (d > 0) haptic(15); return; }
    s.c[id] = n; save();
    if (d > 0 && n >= i.target) {
      haptic(260);
      const nx = s.items.slice(s.items.indexOf(i) + 1).find((x) => (s.c[x.id] || 0) < x.target);
      render();
      if (nx) setTimeout(() => { if (view === 'sections' && active[sec] === id && (s.c[id] || 0) >= i.target) { active[sec] = nx.id; render(); } }, 900);
      else if (E.progress(s).done === s.items.length) toast(E.NAMES[sec] + ' ka section mukammal');
    } else { haptic(12); if (n === o + 1 && n > 1 && i.type === 'count') $('#cnt').innerHTML = counter(i, s, false); else render(); const e = document.querySelector('.it.on .num'); if (e && i.type === 'count') e.textContent = n + '/' + i.target; }
  }

  function vNafil() {
    const ds = td(), t = now(), l = E.nafil(S, ds);
    return `<main><div class="ttl"><h1>Nafil namaazen</h1></div><div class="wrap"><p class="mute" style="margin-top:-8px;padding:0 6px">${dlabel(ds)}, ${esc(S.loc.name)}</p>${tahCard()}<div class="card">${l.map((n) => {
      const on = t >= n.a && t < n.b, inner = `<span><span class="n">${esc(n.name)}</span>${on ? ' <span class="tag">abhi</span>' : ''}<br><span class="sm mute">${esc(n.note || '')}${n.remind ? (n.note ? ', ' : '') + 'yaad dihaani lagi hai' : ''}</span></span><span class="r num">${ck(n.a)} se ${ck(n.b)}</span>`;
      return n.block ? `<div class="nf blk">${inner}</div>` : `<button class="nf ${on ? 'now' : ''}" data-a="nafil" data-i="${n.id}">${inner}</button>`;
    }).join('')}</div><button class="btn" data-a="nafil">${ic('plus')}Apni nafil jodo</button><p class="sm mute" style="padding:0 6px">Kisi nafil ko daba kar uska waqt apne buzurgon ke bataaye hue tareeqe par set kar sakte ho.</p></div></main>`;
  }

  function vGinti() {
    const g = S.ginti, run = G.state !== 'idle', n = G.n || 0, tot = run ? G.count : g.count, gt = nextGinti();
    const seg = Array.from({ length: tot }, (_, i) => { const a = (i + 0.18) / tot * 2 * Math.PI, b = (i + 0.82) / tot * 2 * Math.PI, X = (q) => (150 + 140 * Math.sin(q)).toFixed(1), Y = (q) => (150 - 140 * Math.cos(q)).toFixed(1); return `<path class="seg ${i < n ? 'f' : ''}" d="M${X(a)} ${Y(a)}A140 140 0 0 1 ${X(b)} ${Y(b)}"/>`; }).join('');
    const msg = G.state === 'run' ? (n ? 'Dua padho' : 'Shuru ho rahi hai') : G.state === 'pause' ? 'Ruki hui hai' : gt ? (E.dateOf(gt.at, tz()) === td() ? 'aaj ' : 'kal ') + ck(gt.at) + ' par' : g.on && g.ps.length ? 'Pehle jamaat ka waqt set karo' : 'Khud shuru hona band hai';
    const route = N ? (info.bt ? info.btName || 'Bluetooth' : g.route === 'bt' ? 'Bluetooth juda nahi' : 'Phone ka speaker') : 'Phone ka speaker';
    return `<section class="gin ${G.state === 'run' ? 'run' : ''}">${scene('night')}<div class="in"><div class="hbar"><span class="b" style="font-size:19px;padding-left:6px">${gt ? E.NAMES[gt.p] + ' se pehle ki ginti' : 'Awaaz wali ginti'}</span><button class="pill" data-a="gset" aria-label="Ginti ki settings">${ic('gear')}</button></div>
      <div class="big"><svg viewBox="0 0 300 300" aria-hidden="true"><circle class="breath" cx="150" cy="150" r="124"/>${seg}</svg><div class="v"><b class="num">${run ? n || 1 : tot}</b><span>${msg}</span></div></div>
      <div class="info"><span>Awaaz yahan aayegi</span><b>${esc(route)}</b></div>
      ${!run ? `<button class="btn p" data-a="gstart">Abhi shuru karo</button><button class="btn" style="margin-top:10px" data-a="gtest">3 number suna kar dekho</button>`
        : G.state === 'run' ? `<button class="btn p" data-a="gctl" data-c="pause">Ruko</button><button class="btn" style="margin-top:10px" data-a="gctl" data-c="stop">Band karo</button>`
        : `<button class="btn p" data-a="gctl" data-c="resume">Aage badho</button><div class="g2" style="margin-top:10px"><button class="btn" data-a="gctl" data-c="repeat">${n || 1} dobara suno</button><button class="btn" data-a="gctl" data-c="stop">Band karo</button></div>`}
      </div></section>`;
  }

  function problems() {
    if (!N) return [];
    const o = [], i = info;
    if (i.notif === false) o.push({ k: 'notif', t: 'Notification ki ijaazat band hai, alarm nazar nahi aayega.' });
    if (i.exact === false) o.push({ k: 'exact', t: 'Theek waqt par alarm ki ijaazat band hai.' });
    if (i.voice === false && S.ginti.show) o.push({ k: 'voice', t: 'Ginti ki awaaz tayyar nahi hai.' });
    if (i.battery === false) o.push({ k: 'battery', t: 'Phone battery bachane ke liye alarm rok sakta hai.' });
    if (i.full === false) o.push({ k: 'full', t: 'Lock screen par poora alarm dikhane ki ijaazat band hai.' });
    return o;
  }
  const seg = (key, opts, val) => `<div class="seg2">${opts.map(([v, t]) => `<button aria-pressed="${String(v) === String(val)}" data-a="setv" data-k="${key}" data-x="${v}">${t}</button>`).join('')}</div>`;
  const row = (k, sub, val, act, x) => `<button class="set" data-a="${act}" ${x || ''}><span><span class="k">${k}</span>${sub ? `<br><span class="sm mute">${sub}</span>` : ''}</span><span class="val">${val}</span></button>`;
  const wseg = (k, l) => `<div class="seg2">${l.map(([v, t]) => `<button aria-pressed="${S.wall[k] === v}" data-a="wv" data-k="${k}" data-x="${v}">${t}</button>`).join('')}</div>`;
  const MINS = (a, z) => a.map((m) => [m, m ? m + ' min' : z]);
  function vSettings() {
    const pb = problems(), am = E.autoMethod(tz());
    return `<main><div class="ttl"><h1>Settings</h1><button class="x" data-a="tab" data-v="aaj" aria-label="Band karo">${ic('x')}</button></div><div class="wrap two"><div class="stk">
      ${pb.length ? `<div class="gh">Yeh theek karna zaroori hai</div><div class="card">${pb.map((p) => `<button class="set" data-a="fix" data-k="${p.k}"><span class="k">${p.t}</span><span class="val">Theek karo</span></button>`).join('')}</div>` : N ? `<div class="card end b" style="color:var(--ok)">Sab ijaazaten theek hain, alarm waqt par bajenge.</div>` : ''}
      <div class="gh">Jagah aor hisaab</div><div class="card">
      ${row('Location', S.loc.mode === 'gps' ? 'Khud pataa chalti hai, app kholne par badalti hai' : 'Tumne khud chuni hai', esc(S.loc.name), 'city')}
      <div class="set col"><span class="k">Asr ka hisaab</span>${seg('madhhab', [['hanafi', 'Hanafi'], ['shafai', 'Shafai']], S.madhhab)}<span class="sm mute">Aaj Hanafi ${ck(E.day(S, td()).asrHanafi)}, Shafai ${ck(E.day(S, td()).asrShafai)}</span></div>
      <div class="set col"><label class="k" for="meth">Fajr aor Ishaa ka hisaab</label><select id="meth" data-c="method"><option value="auto">Jagah ke mutaabiq: ${E.METHODS[am].name}</option>${Object.keys(E.METHODS).map((m) => `<option value="${m}" ${S.method === m ? 'selected' : ''}>${E.METHODS[m].name}</option>`).join('')}</select></div>
      ${row('Waqt mein farq', 'Apni masjid ke calendar se milaane ke liye', P.some((p) => S.adj[p]) ? 'Lagaya hua' : 'Koi nahi', 'adj')}
      <div class="set"><span class="k">Qibla</span><span class="val num">${Math.round(E.qibla(S.loc))}° shumaal se</span></div></div></div>
      <div class="stk"><div class="gh">Alarm</div><div class="card">
      <div class="set col first"><span class="k">Jamaat ka alarm</span>${seg('alarmMode', [['sound', 'Awaaz'], ['vibrate', 'Sirf vibration']], S.alarmMode)}</div>
      <div class="set col"><span class="k">Jamaat se pehle yaad dihaani</span>${seg('pre', MINS([0, 5, 10, 15], 'Nahi'), S.pre)}</div>
      <div class="set col"><span class="k">Sahar khatm hone se pehle</span>${seg('sahar', MINS([0, 15, 30, 60], 'Nahi'), S.sahar)}</div>
      ${row('Alarm suna kar dekho', '5 second baad bajega', 'Test', 'atest')}</div>
      <div class="gh">Lock screen wallpaper</div><div class="card">
      ${row('Pehli screen ko wallpaper banaao', 'Waqt, jamaat aor aasmaan khud badalte rahenge', 'Lagaao', 'wall').replace('class="set"', 'class="set first"')}
      <div class="set col"><span class="k">Waqt screen par kahan dikhen</span>${wseg('pos', [[0, 'Oopar'], [1, 'Beech'], [2, 'Neeche']])}<span class="sm mute">Ghadi ya notification ke neeche chhup jaayen to jagah badal lo.</span></div>
      <div class="set col"><span class="k">Home screen par</span>${wseg('home', [[0, 'Sirf aasmaan'], [1, 'Waqt bhi']])}</div></div>
      <div class="gh">App</div><div class="card"><div class="set col first"><span class="k">Rang</span>${seg('theme', [['auto', 'Waqt ke saath'], ['light', 'Din'], ['dark', 'Raat']], S.theme)}</div>
      <div class="set"><span><span class="k">Awaaz wali ginti</span><br><span class="sm mute">Namaaz se pehle 1 se 27 tak ginne wala feature</span></span><button class="sw" role="switch" aria-checked="${S.ginti.show}" aria-label="Awaaz wali ginti ka feature" data-a="gshow"><i></i></button></div>${S.ginti.show ? row('Ginti ki settings', 'Kin namaazon se pehle, gap aor awaaz', 'Kholo', 'gset') : ''}
      ${row('Doosre device par le jao', 'Sab kuchh ek file mein save hoga', 'Export', 'export')}${row('File se wapas lao', 'Is device ka data badal jaayega', 'Import', 'import')}</div></div></div></main>`;
  }

  const NAV = [['aaj', 'Aaj', 'home'], ['sections', 'Sections', 'list'], ['nafil', 'Nafil', 'sun'], ['ginti', 'Ginti', 'wave']];
  let last = '';
  function render() {
    if (!S.ready) { applyTheme(); app.className = ''; app.innerHTML = vOb(); return; }
    today = td(); applyTheme();
    const m = $('main'), y = m ? m.scrollTop : 0, k = view + sec + secDate;
    app.className = 'shell';
    app.innerHTML = ({ aaj: vAaj, sections: vSec, nafil: vNafil, ginti: vGinti, settings: vSettings })[view]() + `<nav aria-label="Safhe">${NAV.filter((x) => x[0] !== 'ginti' || S.ginti.show).map(([v, t, i]) => `<button data-a="tab" data-v="${v}" ${v === view ? 'aria-current="page"' : ''}><span>${ic(i)}</span>${t}</button>`).join('')}</nav>`;
    if (k === last && $('main')) $('main').scrollTop = y;
    last = k;
    if (N) N.bars(view === 'nafil' || view === 'settings' ? !document.documentElement.classList.contains('dark') : false, !document.documentElement.classList.contains('dark'));
  }

  // ---- pehli baar ----
  function vOb() {
    const s = obStep, dots = `<div class="dots">${[0, 1, 2, 3].map((i) => `<i class="${i <= s ? 'f' : ''}"></i>`).join('')}</div>`;
    const wrap = (ph, h, p, pan) => `<div class="ob">${scene(ph)}<div class="in">${dots}<h1>${h}</h1><p>${p}</p><div class="sp"></div><div class="pan">${pan}</div></div></div>`;
    if (s === 0) return wrap('fajr', 'Assalaamu Alaikum', 'Pehle apni jagah bataao, taake namaaz ke waqt theek nikal sakein.', `<button class="btn p" data-a="gps">${ic('pin')}Meri location dhoondo</button><button class="btn" style="margin-top:10px" data-a="city">Sheher khud chuno</button>`);
    if (s === 1) { const d = E.day(S, td()); return wrap('asr', esc(S.loc.name), 'Asr ka waqt kis hisaab se chaahiye? Baad mein bhi badal sakte ho.', `<div class="g2">${[['hanafi', 'Hanafi', d.asrHanafi], ['shafai', 'Shafai', d.asrShafai]].map(([k, t, v]) => `<button class="card end" data-a="obm" data-k="${k}"><span class="b">${t}</span><div class="t num">${ck(v)}</div></button>`).join('')}</div>`); }
    if (s === 2) return wrap('maghrib', 'Jamaat ke waqt', 'Apni masjid ke waqt daalo. Jo abhi yaad na ho, usay khaali chhod do.', `${P.map((p) => { const j = E.jamaat(S, td(), p); return `<button class="set ${p === 'fajr' ? 'first' : ''}" style="padding:8px 2px" data-a="jamaat" data-p="${p}"><span class="k">${E.NAMES[p]}<br><span class="sm mute num" style="font-weight:500">${ck(E.day(S, td())[p])} se</span></span><span class="val num" style="font-size:${j ? 24 : 15}px">${j ? ck(j) : 'Set karo'}</span></button>`; }).join('')}<button class="btn p" style="margin-top:12px" data-a="ob3">Aage</button>`);
    refreshInfo();
    const pb = problems().filter((p) => p.k !== 'voice');
    return wrap('ishaa', 'Bas aakhri baat', 'App band ho tab bhi alarm aor ginti waqt par chalein, iske liye yeh ijaazaten chaahiye.', `${pb.map((p, i) => `<button class="set ${i ? '' : 'first'}" style="padding:10px 2px" data-a="fix" data-k="${p.k}"><span class="k">${{ notif: 'Notification', exact: 'Theek waqt par alarm', battery: 'Background mein chalna', full: 'Lock screen par alarm' }[p.k]}</span><span class="val">Ijaazat do</span></button>`).join('') || '<p class="b" style="text-align:center;padding:8px 0 14px">Sab tayyar hai</p>'}<div class="set" style="padding:10px 2px"><span><span class="k">Awaaz wali ginti</span><br><span class="sm mute">Fajr aor Maghrib se 10 minute pehle 1 se 27</span></span><button class="sw" role="switch" aria-checked="${S.ginti.show}" aria-label="Awaaz wali ginti" data-a="gshow"><i></i></button></div><button class="btn p" style="margin-top:12px" data-a="obdone">App shuru karo</button>`);
  }

  // ---- sheets ----
  const head = (t) => `<div class="sh-h"><h2>${t}</h2><button class="x" data-a="close" aria-label="Band karo">${ic('x')}</button></div>`;
  function openSheet(o) { sheet = o; drawSheet(true); }
  function drawSheet(fresh) {
    if (!sheet) { sheetEl.innerHTML = ''; return; }
    const old = sheetEl.querySelector('.sh-in'), y = old ? old.scrollTop : 0;
    sheetEl.innerHTML = `<div class="sh-in" role="dialog" aria-modal="true" ${fresh ? '' : 'style="animation:none"'}>${SH[sheet.t](sheet)}</div>`;
    sheetEl.querySelector('.sh-in').scrollTop = y;
  }
  const close = () => { sheet = null; drawSheet(); };
  const sseg = (k, opts) => `<div class="seg2">${opts.map(([v, t]) => `<button aria-pressed="${sheet[k] === v}" data-a="sv" data-k="${k}" data-x="${v}">${t}</button>`).join('')}</div>`;
  const stepper = (k, lb) => `<div class="step"><button data-a="st" data-k="${k}" data-d="-1" aria-label="Kam">−</button><input type="number" inputmode="numeric" data-f="${k}" value="${sheet[k]}" aria-label="${lb}"><button data-a="st" data-k="${k}" data-d="1" aria-label="Zyada">+</button></div>`;

  function jRule(o) { return o.kind === 'offset' ? { type: 'offset', n: o.n } : { type: 'fixed', min: ((o.min % 1440) + 1440) % 1440 }; }
  function jDate(o) { if (o.scope === 'date') return o.date; if (o.scope === 'jumuah') { let d = td(); while (E.dow(d) !== 5) d = E.addDays(d, 1); return d; } return td(); }
  const SH = {
    jamaat(o) {
      const ds = jDate(o), d = E.day(S, ds), at = E.ruleTime(S, ds, o.p, jRule(o)), m = E.minOf(at, tz()), end = E.endOf(S, ds, o.p), bad = at < d[o.p] || at >= end;
      const g = S.ginti.show && S.ginti.ps.includes(o.p) && S.ginti.on && S.ginti.anchor === 'jamaat';
      const sc = [['always', 'Aaj se hamesha'], ['today', 'Sirf aaj'], ['date', 'Khaas tareekh']]; if (o.p === 'zuhar') sc.push(['jumuah', 'Jumu\'ah']);
      return head((o.scope === 'jumuah' ? 'Jumu\'ah' : E.NAMES[o.p]) + ' ki jamaat') + `<div class="jt">${scene(o.p)}<div class="htime num">${E.clockMin(m)}<small>${E.ampm(m)}</small></div><div class="q">${[-5, -1, 1, 5].map((x) => `<button data-a="jadd" data-d="${x}" aria-label="${Math.abs(x)} minute ${x < 0 ? 'kam' : 'zyada'}">${x > 0 ? '+' : '−'}${Math.abs(x)}</button>`).join('')}</div><p class="num">${E.NAMES[o.p]} ka waqt ${ck(d[o.p])} se ${ck(end)} tak</p></div>
      ${bad ? '<div class="warn">Yeh waqt is namaaz ke waqt se baahar hai. Dekh lo ke sahi hai.</div>' : ''}
      <div class="fld"><div class="lb">Waqt kaise tay ho</div>${sseg('kind', [['fixed', 'Muqarrar waqt'], ['offset', o.p === 'maghrib' ? 'Sooraj doobne ke baad' : 'Waqt shuru hone ke baad']])}</div>
      ${o.kind === 'fixed' ? `<div class="fld"><label for="jt">Seedha waqt likho</label><input id="jt" type="time" data-f="time" value="${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}"></div>` : `<div class="fld"><div class="lb">Kitne minute baad, roz khud badlega</div>${stepper('n', 'Minute')}</div>`}
      <div class="fld"><div class="lb">Kab ke liye</div>${sseg('scope', sc)}</div>
      ${o.scope === 'date' ? `<div class="fld"><label for="jd">Tareekh</label><input id="jd" type="date" data-f="date" min="${td()}" value="${o.date}"></div>` : ''}
      ${g ? `<div class="warn num">Ginti bhi ${ck(at - S.ginti.min * 60000)} par chali jaayegi.</div>` : ''}
      <button class="btn p" data-a="jsave">Save karo</button>${E.ruleFor(S, ds, o.p) && o.scope !== 'jumuah' ? '<button class="btn l" data-a="jclear">Jamaat ka waqt hatao</button>' : ''}`;
    },
    item(o) {
      const cnt = o.type === 'count' || o.type === 'voice';
      return head(o.id ? 'Cheez badlo' : 'Nayi cheez') + `<div class="fld"><label for="in">Naam</label><input id="in" type="text" data-f="name" value="${esc(o.name)}" placeholder="Maslan Durood Sharif"></div>
      <div class="fld"><label for="ix">Dua ya apna note (Roman, Urdu ya Arabic)</label><textarea id="ix" rows="3" dir="auto" data-f="text" placeholder="Poori dua yahan likh sakte ho">${esc(o.text)}</textarea></div>
      <div class="fld"><div class="lb">Kis tareh ki cheez hai</div>${sseg('type', [['count', 'Ginti'], ['tick', 'Tick'], ['read', 'Padhna']].concat(S.ginti.show || o.type === 'voice' ? [['voice', 'Awaaz']] : []))}</div>
      ${cnt ? `<div class="fld"><div class="lb">${o.type === 'voice' ? 'Awaaz kahan tak ginegi' : 'Kitni baar'}</div>${stepper('target', 'Kitni baar')}</div>` : ''}
      ${o.type === 'voice' ? `<div class="fld"><div class="lb">Har number ke baad kitne second</div>${stepper('gap', 'Second')}</div>` : ''}
      <div class="fld"><div class="lb">Yeh tabdeeli</div>${sseg('scope', [['always', 'Aaj se hamesha'], ['today', 'Sirf aaj']])}</div>
      <button class="btn p" data-a="isave">Save karo</button>${o.id ? `<div class="g2" style="margin-top:10px"><button class="btn" data-a="icopy">Doosri namaaz mein copy</button><button class="btn d" data-a="idel">Hatao</button></div>` : ''}`;
    },
    copy(o) {
      return head(o.all ? 'Kis namaaz se copy karen?' : 'Kis namaaz mein copy karen?') + `<div class="card">${P.filter((p) => p !== sec && (!o.all || S.tpl[p].length)).map((p) => row(E.NAMES[p], S.tpl[p].length + ' cheezen', '', 'cpto', `data-p="${p}"`)).join('') || '<div class="empty">Abhi koi aor section bhara hua nahi hai.</div>'}</div>`;
    },
    nafil(o) {
      const bs = (k) => `<div class="g2"><select data-f="${k}b" aria-label="Kis waqt se">${Object.keys(E.BASES).map((b) => `<option value="${b}" ${o[k + 'b'] === b ? 'selected' : ''}>${E.BASES[b]}</option>`).join('')}</select><input type="number" data-f="${k}n" value="${o[k + 'n']}" aria-label="Minute"></div>`;
      return head(o.id ? esc(o.name) : 'Nayi nafil') + `<div class="fld"><label for="nn">Naam</label><input id="nn" type="text" data-f="name" value="${esc(o.name)}"></div><div class="fld"><label for="nt">Note</label><input id="nt" type="text" data-f="note" value="${esc(o.note)}"></div>
      <div class="fld"><div class="lb">Shuru: kis waqt se, kitne minute baad</div>${bs('s')}</div><div class="fld"><div class="lb">Khatm: kis waqt se, kitne minute baad</div>${bs('e')}<span class="sm mute">Pehle karna ho to minus likho, jaise -10.</span></div>
      <div class="fld"><div class="lb">Shuru hone par yaad dihaani</div>${sseg('remind', [[false, 'Nahi'], [true, 'Haan']])}</div><button class="btn p" data-a="nsave">Save karo</button>${o.id ? '<button class="btn l d" data-a="ndel">Hatao</button>' : ''}`;
    },
    city(o) {
      const q = (o.q || '').toLowerCase(), l = CITIES.filter((c) => c.name.toLowerCase().includes(q));
      return head('Apni jagah') + `<button class="btn p" data-a="gps">${ic('pin')}${o.busy ? 'Dhoond raha hai' : 'Meri location dhoondo'}</button><div class="fld" style="margin:14px 0 12px"><label for="cq">Ya sheher chuno</label><input id="cq" type="text" data-f="q" value="${esc(o.q || '')}" placeholder="Sheher ka naam"></div><div class="card" id="cl">${cityList(l)}</div>`;
    },
    ginti() {
      const g = S.ginti, d = E.day(S, td()), sec1 = Math.round(g.count * (g.gap + 0.6));
      return head('Ginti ki settings') + `<div class="card">
      <div class="set first"><span><span class="k">Roz khud shuru ho</span><br><span class="sm mute">App band ho tab bhi</span></span><button class="sw" role="switch" aria-checked="${g.on}" aria-label="Roz khud shuru ho" data-a="gv" data-k="on" data-x="${!g.on}"><i></i></button></div>
      <div class="set col"><span class="k">Kin namaazon se pehle?</span><div class="seg2" style="grid-auto-columns:auto">${P.map((x) => `<button aria-pressed="${g.ps.includes(x)}" data-a="gp" data-p="${x}" style="font-size:14px">${E.NAMES[x]}</button>`).join('')}</div><span class="sm mute">Ek se zyada bhi chun sakte ho.</span>
      <div class="seg2">${[['start', 'Waqt shuru hone se'], ['jamaat', 'Jamaat se']].map(([v, t]) => `<button aria-pressed="${g.anchor === v}" data-a="gv" data-k="anchor" data-x="${v}">${t}</button>`).join('')}</div>
      <span class="sm b num">${E.gintiFor(S).map((x) => { const at = E.gintiAt(Object.assign({}, S, { ginti: Object.assign({}, g, { show: true, on: true }) }), td(), x); return E.NAMES[x] + ': ' + (at ? ck(at) : 'jamaat set karo'); }).join(', ') || 'Koi namaaz nahi chuni'}</span></div>
      ${[['min', 'Kitne minute pehle', 1, 60], ['count', 'Kahan tak gine', 1, 200], ['gap', 'Har number ke baad khaamoshi (second)', 1, 60]].map(([k, t, a, b]) => `<div class="set col"><span class="k">${t}</span><div class="step"><button data-a="gst" data-k="${k}" data-d="-1" data-lo="${a}" data-hi="${b}" aria-label="Kam">−</button><input class="num" type="number" value="${g[k]}" data-g="${k}" data-lo="${a}" data-hi="${b}" aria-label="${t}"><button data-a="gst" data-k="${k}" data-d="1" data-lo="${a}" data-hi="${b}" aria-label="Zyada">+</button></div></div>`).join('')}
      <div class="set col"><span class="k">Awaaz kahan aaye</span><div class="seg2">${[['any', 'Bluetooth, warna phone'], ['bt', 'Sirf Bluetooth']].map(([v, t]) => `<button aria-pressed="${g.route === v}" data-a="gv" data-k="route" data-x="${v}">${t}</button>`).join('')}</div></div></div>
      <p class="sm mute num" style="padding:12px 6px">Poori ginti taqreeban ${Math.floor(sec1 / 60)} minute ${sec1 % 60} second chalegi. Call aane ya Bluetooth tootne par ruk jaayegi.</p>`;
    },
    adj() { return head('Waqt mein farq') + `<p class="mute" style="margin-bottom:14px">Masjid ke calendar se jitna farq ho, utne minute kam ya zyada karo.</p>` + P.map((p) => `<div class="fld"><div class="lb num">${E.NAMES[p]}, ${ck(E.day(S, td())[p])}</div><div class="step"><button data-a="ad" data-p="${p}" data-d="-1" aria-label="Kam">−</button><input class="num" readonly type="text" value="${S.adj[p] > 0 ? '+' : ''}${S.adj[p] || 0} minute" aria-label="${E.NAMES[p]}"><button data-a="ad" data-p="${p}" data-d="1" aria-label="Zyada">+</button></div></div>`).join(''); }
  };
  SH.tah = (o) => {
    const T = S.tahajjud, t = nextTah(), v = (k, l) => `<div class="seg2">${l.map(([x, n]) => `<button aria-pressed="${T[k] === x}" data-a="tv" data-k="${k}" data-x="${x}">${n}</button>`).join('')}</div>`, d = E.day(S, E.dateOf(t, tz())), bad = T.on && d && t >= d.fajr && t < d.isha;
    return head('Tahajjud ka alarm') + `<div class="jt">${scene('ishaa')}<div class="htime num">${ck(t)}<small>${E.ampm(E.minOf(t, tz()))}</small></div><p class="num">${T.on ? left(t - now()) + ' baaqi' : 'Alarm abhi band hai'}</p></div>${bad ? '<div class="warn">Yeh waqt Ishaa aor Fajr ke beech nahi hai. Dekh lo.</div>' : ''}
      <div class="card"><div class="set first"><span class="k">Roz uthaaye</span><button class="sw" role="switch" aria-checked="${T.on}" aria-label="Tahajjud ka alarm" data-a="tahon"><i></i></button></div>
      <div class="set col"><span class="k">Kab</span>${v('kind', [['fajr', 'Fajr se pehle'], ['third', 'Aakhri tihaayi raat'], ['fixed', 'Khud waqt chuno']])}
      ${T.kind === 'fajr' ? `<div class="step"><button data-a="tst" data-d="-5" aria-label="Kam">−</button><input class="num" readonly type="text" value="${T.n} minute" aria-label="Kitne minute pehle"><button data-a="tst" data-d="5" aria-label="Zyada">+</button></div>` : T.kind === 'fixed' ? `<input type="time" data-t="min" aria-label="Waqt" value="${String(Math.floor(T.min / 60)).padStart(2, '0')}:${String(T.min % 60).padStart(2, '0')}">` : ''}</div>
      <div class="set col"><span class="k">Alarm band karne ke liye hisaab ke sawaal</span>${v('math', [[3, '3'], [5, '5'], [8, '8'], [12, '12']])}</div>
      <div class="set col"><span class="k">Aor itne qadam chalna</span>${v('steps', [[0, 'Nahi'], [20, '20'], [40, '40'], [80, '80']])}</div>
      <div class="set col"><label class="k" for="ow">Apne dill ke alfaaz (chaaho to)</label><textarea id="ow" rows="4" data-t="own" placeholder="Jo baat tumhen jagaa de, yahan likho">${esc(o.own)}</textarea><span class="sm mute">Do paighaamon ke beech ek khaali line chhodo. Yeh bhi alarm mein aayenge.</span></div></div>
      <button class="btn p" style="margin-top:14px" data-a="ttest">Abhi try karo</button><p class="sm mute" style="padding:12px 6px 0">Alarm dheere shuru hoga aor badhta jaayega. Sawaal aor qadam poore karne par hi band hoga, warna 20 minute tak bajega. Agar alarm ka volume kam ho to app usay khud badhaayegi, phir wapas kar degi.</p>`;
  };
  const cityList = (l) => l.slice(0, 80).map((c) => `<button class="set" data-a="pickcity" data-n="${esc(c.name)}"><span class="k">${esc(c.name)}</span></button>`).join('') || '<div class="empty mute">Yeh naam nahi mila. Location wala button istemaal karo.</div>';

  function setLoc(l) {
    S.loc = l; close();
    if (!S.ready) obStep = 1;
    save(true); render(); if (S.ready) toast('Waqt ' + l.name + ' ke hisaab se badal gaye');
  }
  function openItem(i) { openSheet(Object.assign({ t: 'item', scope: 'always', gap: 5, name: '', text: '', type: 'count', target: 111 }, i ? JSON.parse(JSON.stringify(i)) : {})); }
  function openJ(p) {
    const ds = td(), r = E.ruleFor(S, ds, p), d = E.day(S, ds), sug = Math.ceil((E.minOf(d[p], tz()) + 15) / 15) * 15;
    openSheet({ t: 'jamaat', p, scope: 'always', date: E.addDays(ds, 1), kind: r ? r.type : p === 'maghrib' ? 'offset' : 'fixed', min: r && r.type === 'fixed' ? r.min : r ? E.minOf(E.jamaat(S, ds, p), tz()) : sug, n: r && r.type === 'offset' ? r.n : p === 'maghrib' ? 4 : 15 });
  }
  const num = (v, a, b, d) => { v = parseInt(v, 10); return isNaN(v) ? d : clamp(v, a, b); };

  // ---- actions ----
  const A = {
    tab: (d) => { view = d.v; arrange = false; if (d.v === 'sections') secDate = null; if (d.v === 'ginti') refreshInfo(); render(); },
    settings: () => { view = 'settings'; refreshInfo(); render(); },
    open: (d) => { sec = d.p; secDate = null; view = 'sections'; render(); },
    sec: (d) => { sec = d.p; arrange = false; render(); },
    dprev: () => { secDate = E.addDays(secDate || td(), -1); arrange = false; render(); },
    dnext: () => { const n = E.addDays(secDate || td(), 1); secDate = n >= td() ? null : n; render(); },
    dtoday: () => { secDate = null; render(); },
    alarm: (d) => { S.alarms[d.p] = !S.alarms[d.p]; save(true); render(); if (S.alarms[d.p] && !E.jamaat(S, td(), d.p)) toast('Pehle jamaat ka waqt set karo'); },
    tap: (d) => { const s = E.section(S, td(), sec), i = s.items.find((x) => x.id === d.i); tapItem(d.i, i && i.type !== 'count' && (s.c[d.i] || 0) >= 1 ? -1 : 1); },
    undo: (d) => { const s = E.section(S, td(), sec), i = s.items.find((x) => x.id === d.i); tapItem(d.i, i.type === 'voice' ? -i.target : -1); },
    pick: (d) => { active[sec] = d.i; render(); if (innerWidth < 760) $('main').scrollTo({ top: 0, behavior: 'smooth' }); },
    nexti: (d) => { const l = E.section(S, secDate || td(), sec).items, k = l.findIndex((x) => x.id === d.i); active[sec] = l[(k + 1) % l.length].id; render(); },
    vplay: (d) => { const s = E.section(S, td(), sec, true), i = s.items.find((x) => x.id === d.i); s.c[i.id] = i.target; save(); view = 'ginti'; gstart(i.target, i.gap || 5); },
    add: () => openItem(), edit: (d) => openItem(E.section(S, td(), sec).items.find((x) => x.id === d.i)),
    arr: () => { arrange = !arrange; render(); },
    mv: (d) => { E.editItems(S, td(), sec, true, (l) => { const k = l.findIndex((x) => x.id === d.i), n = k + +d.d; if (k >= 0 && n >= 0 && n < l.length) l.splice(n, 0, l.splice(k, 1)[0]); }); save(); render(); },
    isave: () => {
      const o = sheet, name = o.name.trim(); if (!name) { toast('Naam likho'); return; }
      const cnt = o.type === 'count' || o.type === 'voice', it = { id: o.id || E.uid(), name, text: o.text.trim(), type: o.type, target: cnt ? num(o.target, 1, o.type === 'voice' ? 200 : 100000, 1) : 1, gap: num(o.gap, 1, 60, 5) };
      E.editItems(S, td(), sec, o.scope === 'always', (l) => { const k = l.findIndex((x) => x.id === it.id); if (k >= 0) l[k] = Object.assign({}, it); else if (!o.id || o.scope === 'today') l.push(Object.assign({}, it)); });
      active[sec] = it.id; save(); close(); render(); if (it.type === 'voice' && N) N.prepareVoice(it.target);
    },
    idel: () => {
      const id = sheet.id, al = sheet.scope === 'always', bk = JSON.stringify([S.tpl[sec], E.section(S, td(), sec)]), p = sec, ds = td();
      E.editItems(S, ds, sec, al, (l) => { const k = l.findIndex((x) => x.id === id); if (k >= 0) l.splice(k, 1); }); save(); close(); render();
      toast('Hata diya', 'Wapas lao', () => { const b = JSON.parse(bk); S.tpl[p] = b[0]; S.days[ds][p] = b[1]; save(); render(); });
    },
    icopy: () => openSheet({ t: 'copy', id: sheet.id }), copyall: () => openSheet({ t: 'copy', all: true }),
    cpto: (d) => {
      const cl = (i) => Object.assign({}, i, { id: E.uid() });
      if (sheet.all) { const l = S.tpl[d.p].map(cl); E.editItems(S, td(), sec, true, (x) => l.forEach((i) => x.push(Object.assign({}, i)))); }
      else { const i = cl(E.section(S, td(), sec).items.find((x) => x.id === sheet.id)); E.editItems(S, td(), d.p, true, (x) => x.push(Object.assign({}, i))); toast(E.NAMES[d.p] + ' mein copy ho gaya'); }
      save(); close(); render();
    },
    close, sv: (d) => { sheet[d.k] = d.x === 'true' ? true : d.x === 'false' ? false : d.x; if (sheet.t === 'jamaat' && d.k === 'kind' && d.x === 'fixed') sheet.min = E.minOf(E.ruleTime(S, jDate(sheet), sheet.p, { type: 'offset', n: sheet.n }), tz()); drawSheet(); },
    st: (d) => { sheet[d.k] = clamp((parseInt(sheet[d.k], 10) || 0) + +d.d, d.k === 'n' ? 0 : 1, 100000); drawSheet(); },
    jamaat: (d) => openJ(d.p), jadd: (d) => { if (sheet.kind === 'offset') sheet.n = clamp(+sheet.n + +d.d, 0, 300); else sheet.min = (sheet.min + +d.d + 1440) % 1440; drawSheet(); },
    jsave: () => { const o = sheet, ds = jDate(o), r = jRule(o); r.n !== undefined && (r.n = num(r.n, 0, 300, 0)); E.setRule(S, o.p, r, o.scope === 'today' ? 'date' : o.scope, ds); save(true); close(); render(); const t = E.ruleTime(S, ds, o.p, r); toast(t < now() && S.ready ? 'Save ho gaya. Aaj ka yeh waqt guzar chuka hai.' : 'Jamaat ' + ck(t) + ' par set ho gayi'); },
    jclear: () => { const j = S.jamaat[sheet.p], ds = td(); if (j) { delete j.dates[ds]; j.rules = []; if (!Object.keys(j.dates).length) S.jamaat[sheet.p] = null; } save(true); close(); render(); },
    nafil: (d) => { const n = S.nafil.find((x) => x.id === d.i); openSheet(n ? { t: 'nafil', id: n.id, name: n.name, note: n.note, sb: n.s.b, sn: n.s.n, eb: n.e.b, en: n.e.n, remind: !!n.remind } : { t: 'nafil', name: '', note: '', sb: 'maghrib', sn: 10, eb: 'isha', en: 0, remind: false }); },
    nsave: () => {
      const o = sheet; if (!o.name.trim()) { toast('Naam likho'); return; }
      const n = { id: o.id || E.uid(), name: o.name.trim(), note: o.note.trim(), s: { b: o.sb, n: num(o.sn, -600, 600, 0) }, e: { b: o.eb, n: num(o.en, -600, 600, 0) }, remind: o.remind }, dd = E.day(S, td());
      if (dd[n.e.b] + n.e.n * 60000 <= dd[n.s.b] + n.s.n * 60000) { toast('Khatm ka waqt shuru ke baad hona chaahiye'); return; }
      const k = S.nafil.findIndex((x) => x.id === n.id); if (k >= 0) S.nafil[k] = n; else S.nafil.push(n); save(true); close(); render();
    },
    ndel: () => { const bk = S.nafil.slice(); S.nafil = S.nafil.filter((x) => x.id !== sheet.id); save(true); close(); render(); toast('Hata diya', 'Wapas lao', () => { S.nafil = bk; save(true); render(); }); },
    city: () => openSheet({ t: 'city', q: '' }),
    pickcity: (d) => { const c = CITIES.find((x) => x.name === d.n); setLoc({ mode: 'city', name: c.name, lat: c.lat, lon: c.lon, tz: c.tz }); },
    gps: () => { toast('Location dhoond raha hai'); if (N) N.locate(true); else if (navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => onLoc({ lat: p.coords.latitude, lon: p.coords.longitude }), () => onLoc({ error: 1 })); },
    obm: (d) => { S.madhhab = d.k; obStep = 2; save(); render(); }, ob3: () => { obStep = 3; render(); if (N) N.prepareVoice(S.ginti.count); },
    obdone: () => { S.ready = true; view = 'aaj'; save(true); render(); },
    fix: (d) => { if (N) N.ask(d.k); },
    setv: (d) => { S[d.k] = d.k === 'pre' || d.k === 'sahar' ? +d.x : d.x; save(true); render(); },
    adj: () => openSheet({ t: 'adj' }), ad: (d) => { S.adj[d.p] = clamp((S.adj[d.p] || 0) + +d.d, -60, 60); save(true); drawSheet(); render(); },
    gp: (d) => { const l = S.ginti.ps, k = l.indexOf(d.p); if (k >= 0) l.splice(k, 1); else l.push(d.p); gch(); },
    gshow: () => { S.ginti.show = !S.ginti.show; save(true); if (sheet) drawSheet(); render(); if (S.ginti.show && N) N.prepareVoice(S.ginti.count); },
    tah: () => openSheet({ t: 'tah', own: S.tahajjud.own.join('\n\n') }), tahon: () => { S.tahajjud.on = !S.tahajjud.on; save(true); render(); if (sheet) drawSheet(); else if (S.tahajjud.on) { toast('Tahajjud ka alarm ' + when(nextTah()).replace('Aaj raat', 'Aaj') + ' par lag gaya'); } },
    tv: (d) => { S.tahajjud[d.k] = d.k === 'kind' ? d.x : +d.x; save(true); drawSheet(); render(); }, tst: (d) => { S.tahajjud.n = clamp(S.tahajjud.n + +d.d, 10, 300); save(true); drawSheet(); render(); },
    ttest: () => { const T = S.tahajjud; if (N) { N.testTahajjud(JSON.stringify({ type: 'tahajjud', text: ck(now()), math: T.math, steps: T.steps, own: T.own, end: now() + 3600000 })); toast('5 second mein bajega. Poora hal karne par hi band hoga.'); } else toast('Yeh sirf Android app mein chalta hai'); },
    gset: () => openSheet({ t: 'ginti' }), gv: (d) => { S.ginti[d.k] = d.k === 'on' ? d.x === 'true' : d.x; gch(); }, gst: (d) => { S.ginti[d.k] = clamp(S.ginti[d.k] + +d.d, +d.lo, +d.hi); gch(); },
    gstart: () => gstart(S.ginti.count, S.ginti.gap), gtest: () => gstart(3, S.ginti.gap), gctl: (d) => gctl(d.c),
    wall: () => { if (N) N.wallpaper(); else toast('Yeh sirf Android app mein chalta hai'); }, wv: (d) => { S.wall[d.k] = +d.x; save(true); render(); },
    atest: () => { if (N) { N.testAlarm(S.alarmMode); toast('5 second mein bajega. Phone lock karke bhi dekho.'); } },
    export: () => { if (N) N.exportData(JSON.stringify(S)); }, import: () => { if (N) N.importData(); }
  };
  function gch() { save(true); drawSheet(); render(); if (N) N.prepareVoice(S.ginti.count); }

  // ---- ginti: Android par awaaz native service se, browser mein sirf nazar aati hai ----
  let gt;
  function gstart(count, gap) {
    if (N) { N.ginti(count, gap, S.ginti.route); return; }
    G = { state: 'run', n: 0, count, gap }; const step = () => { if (G.n >= G.count) { G = { state: 'idle', n: 0 }; render(); return; } G.n++; render(); gt = setTimeout(step, G.gap * 1000 + 600); }; G.step = step; step();
  }
  function gctl(c) {
    if (N) { N.gintiCtl(c); return; }
    clearTimeout(gt); if (c === 'pause') G.state = 'pause'; else if (c === 'stop') G = { state: 'idle', n: 0 }; else { G.state = 'run'; if (c === 'repeat') G.n = Math.max(0, G.n - 1); G.step(); return; } render();
  }
  function onLoc(l) {
    if (l.error) { toast(l.error === 'off' ? 'Phone ki location band hai, usay chaalu karo' : l.error === 'deny' ? 'Location ki ijaazat nahi mili. Sheher khud chun lo.' : 'Location nahi mili. Sheher khud chun lo.'); return; }
    const z = Intl.DateTimeFormat().resolvedOptions().timeZone, near = CITIES.map((c) => [E.dist(c, l), c]).sort((a, b) => a[0] - b[0])[0];
    const name = l.name || (near[0] < 40 ? near[1].name : l.lat.toFixed(2) + ', ' + l.lon.toFixed(2)), L = { mode: 'gps', name, lat: +l.lat.toFixed(4), lon: +l.lon.toFixed(4), tz: z };
    if (l.quiet && S.loc && S.loc.tz === z && E.dist(S.loc, L) < 3) return;
    setLoc(L);
  }

  // Android yahan khabar deta hai
  window.onNative = (m) => {
    if (m.t === 'ginti') { G = { state: m.state, n: m.n, count: m.count }; if (S.ready && view === 'ginti') { refreshInfo(); render(); } if (m.msg) toast(m.msg); }
    else if (m.t === 'loc') onLoc(m);
    else if (m.t === 'insets') { document.documentElement.style.setProperty('--top', m.top + 'px'); document.documentElement.style.setProperty('--bot', m.bot + 'px'); }
    else if (m.t === 'resume') { refreshInfo(); if (S.ready) { if (S.loc.mode === 'gps' && N) N.locate(false); schedule(); } if (!sheet) render(); }
    else if (m.t === 'info') { refreshInfo(); if (!sheet) render(); }
    else if (m.t === 'go') { if (S.ready) { close(); view = m.v === 'ginti' && !S.ginti.show && G.state === 'idle' ? 'aaj' : m.v; if (m.p) { sec = m.p; secDate = null; } render(); } }
    else if (m.t === 'import') { try { const o = JSON.parse(m.data); if (o.v !== 1 || !o.loc || !o.tpl || !o.jamaat || !o.days) throw 0; const bk = S; S = E.adopt(o); save(true); render(); toast('Data aa gaya', 'Wapas purana', () => { S = bk; save(true); render(); }); } catch (e) { toast('Yeh TimerTracker ki file nahi hai'); } }
    else if (m.t === 'toast') toast(m.msg);
  };
  window.onBack = () => { if (sheet) { close(); return true; } if (S.ready && view !== 'aaj') { view = 'aaj'; render(); return true; } if (!S.ready && obStep) { obStep--; render(); return true; } return false; };

  document.addEventListener('click', (e) => {
    if (e.target === sheetEl) { close(); return; }
    const b = e.target.closest('[data-a]'); if (b && !b.disabled && A[b.dataset.a]) A[b.dataset.a](b.dataset);
  });
  document.addEventListener('input', (e) => {
    const f = e.target.dataset.f; if (sheet && e.target.dataset.t === 'own') sheet.own = e.target.value; if (!f || !sheet) return;
    if (f === 'time') { const v = e.target.value.split(':'); if (v.length === 2) { sheet.min = +v[0] * 60 + +v[1]; } }
    else if (f === 'date') { if (e.target.value) sheet.date = e.target.value; }
    else sheet[f] = e.target.value;
    if (f === 'q') $('#cl').innerHTML = cityList(CITIES.filter((c) => c.name.toLowerCase().includes(sheet.q.toLowerCase())));
  });
  document.addEventListener('change', (e) => {
    const d = e.target.dataset;
    if (d.t === 'own') { S.tahajjud.own = e.target.value.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean); save(true); }
    else if (d.t === 'min') { const v = e.target.value.split(':'); if (v.length === 2) { S.tahajjud.min = +v[0] * 60 + +v[1]; save(true); drawSheet(); render(); } }
    else if (d.c === 'method') { S.method = e.target.value; save(true); render(); }
    else if (d.g) { S.ginti[d.g] = num(e.target.value, +d.lo, +d.hi, S.ginti[d.g]); gch(); }
    else if (sheet && sheet.t === 'jamaat') { if (d.f === 'n') sheet.n = num(sheet.n, 0, 300, 0); drawSheet(); }
  });
  let lastMin = 0;
  setInterval(() => {
    if (!S.ready || document.hidden) return;
    const m = Math.floor(now() / 60000); if (m === lastMin) return; lastMin = m;
    if (td() !== today) { schedule(); }
    if (view !== 'sections' && !sheet && view !== 'ginti') render(); else applyTheme();
  }, 1000);
  refreshInfo(); if (S.ready) schedule(); render();
  if (N) { N.prepareVoice(Math.max(S.ginti.count, ...P.map((p) => Math.max(0, ...S.tpl[p].filter((i) => i.type === 'voice').map((i) => i.target))))); N.ready(); }
})();
