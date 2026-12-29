(function () {
  'use strict';
  const E = window.Engine, N = window.Native || null, P = E.PRAYERS;
  const $ = (q) => document.querySelector(q), app = $('#app'), sheetEl = $('#sheet'), toastEl = $('#toast');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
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
    try { if (N) N.saveState(t); else localStorage.setItem('tt', t); } catch (e) { toast('Could not save'); }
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
    return (h ? h + ' hr' : '') + (h && m % 60 ? ' ' : '') + (m % 60 || !h ? (m % 60) + ' min' : '');
  }
  const jname = (p, ds) => (p === 'zuhar' && E.dow(ds) === 5 && S.jamaat.jumuah ? 'Jumu\'ah' : E.NAMES[p]);

  const meridian = t => E.ampm(E.minOf(t, tz()));
  const symbols = {
    fajr: '<path d="M2 16h20M5 20h14M6 13a6 6 0 0 1 12 0M12 3v1M3 6l2 2m16-2-2 2"/>',
    zuhar: IC.sun,
    asr: '<path d="M2 18h20M4 15a8 8 0 0 1 16 0M12 2v2M3 5l2 2m16-2-2 2M8 21h8"/>',
    maghrib: '<path d="M2 16h20M5 20h14M6 13a6 6 0 0 1 12 0M12 2v5m-3-3 3 3 3-3"/>',
    ishaa: '<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11ZM17 3v6m-3-3h6"/>'
  };
  const emblem = p => `<svg class="ic emblem" viewBox="0 0 24 24" aria-hidden="true">${symbols[p]}</svg>`;
  const landscape = (ph, f) => S.landscape === 'classic' ? scene(ph, f)
    : `<div class="scene noor ${ph}" aria-hidden="true"></div>`;

  // ---- screens ----
  function vAaj() {
    const ds = td(), d = E.day(S, ds), [ph, f] = phase();
    if (!d) return `<main><div class="ttl"><h1>Today</h1></div><div class="wrap"><div class="card empty"><p>The sun does not rise and set here today, so times cannot be calculated. Choose another city in Settings.</p><button class="btn p" data-a="settings">Settings</button></div></div></main>`;
    const n = nextUp(), g = nextGinti(), kal = n.ds !== ds, ds2 = n.ds, d2 = E.day(S, ds2), nw = d2[n.p], nj = E.jamaat(S, ds2, n.p);
    const rows = P.map((p) => {
      const j = E.jamaat(S, ds2, p), pr = kal ? { all: 0 } : E.progress(E.section(S, ds, p)), on = S.alarms[p];
      return `<div class="prow ${n.p === p ? 'next' : ''}"><button data-a="open" data-p="${p}" class="prayerLink">${emblem(p)}<div><div class="n">${jname(p, ds2)}</div>${pr.all ? `<div class="sm mute num">${pr.done}/${pr.all} done</div>` : ''}</div></button>
      <span class="w num" aria-label="${E.NAMES[p]} time">${ck(d2[p])}</span>
      <button class="j num ${j ? '' : 'set'}" data-a="jamaat" data-p="${p}" aria-label="Change ${E.NAMES[p]} jamaat time">${j ? ck(j) : 'Set'}</button>
      <button class="sw" role="switch" aria-checked="${!!on}" aria-label="${E.NAMES[p]} alarm" data-a="alarm" data-p="${p}"><i></i></button></div>`;
    }).join('');
    const issues = problems();
    const inPrayer = now() >= nw && !!nj;
    const highlight = inPrayer ? nj : nw;
    return `<main><section class="hero home">${landscape(ph, f)}<div class="in">
      <div class="hbar"><button class="pill" data-a="city">${ic('pin')}<b>${esc(S.loc.name)}</b></button><button class="pill" data-a="settings" aria-label="Settings">${ic('gear')}</button></div>
      <div class="eyebrow">${kal ? 'Tomorrow' : 'Up next'} &nbsp; · &nbsp; ${inPrayer ? 'Jamaat' : 'Prayer'}</div>
      <h1 class="hn">${jname(n.p, ds2)}</h1>
      <div class="timeHero num">${ck(highlight)} <small>${meridian(highlight)}</small></div>
      <div class="heroFoot"><div id="left">${inPrayer ? 'Jamaat' : 'Starts'} in ${left(highlight - now())}</div>
      <button data-a="jamaat" data-p="${n.p}" aria-label="Change ${E.NAMES[n.p]} jamaat time">${inPrayer ? "Started " + ck(nw) + " · Edit" : "Jamaat"} &nbsp;<b>${inPrayer ? "" : nj ? ck(nj) + ' ' + meridian(nj) : 'Set time'}</b>${ic('r')}</button></div>
      </div></section>
      <div class="wrap two"><div class="stk">
      ${issues.length ? `<button class="warn" style="margin:0;text-align:left" data-a="settings">${esc(issues[0].t)} Tap to fix.</button>` : ''}
      ${g ? `<button class="gcard" data-a="tab" data-v="ginti"><div><div class="b" style="font-size:18px">Counter before ${E.NAMES[g.p]}</div><div class="gm num">${when(g.at)}, starts by itself, 1 to ${S.ginti.count}</div></div><span class="go">${ic('wave')}</span></button>` : ''}
      ${tahCard()}
      </div><div class="stk times">
      <div class="dayLine"><h2>${kal ? 'Tomorrow' : 'Today'}</h2><span>${dlabel(ds2)}</span></div>
      <div class="limits card">${[[d2.saharEnd,'Sehri ends','ishaa'],[d2.sunrise,'Fajr ends','fajr']].map(([at,label,k]) => `<div>${emblem(k)}<span>${label}<b class="num">${ck(at)} <small>${meridian(at)}</small></b></span></div>`).join('')}</div>
      <div class="card schedule"><div class="phead" aria-hidden="true"><span>Prayer</span><span>Time</span><span>Jamaat</span><span>Alarm</span></div>${rows}</div><p class="sm mute num" style="padding:0 6px">Asr is ${S.madhhab === 'shafai' ? 'Shafi\'i' : 'Hanafi'}. The ${S.madhhab === 'shafai' ? 'Hanafi' : 'Shafi\'i'} time is ${ck(S.madhhab === 'shafai' ? d2.asrHanafi : d2.asrShafai)}.</p></div></div></main>`;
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
  const when = (ms) => (E.dateOf(ms, tz()) === td() ? 'Today ' : 'Tomorrow ') + ck(ms) + " " + E.ampm(E.minOf(ms, tz()));
  const tahCard = () => { const t = nextTah(), on = S.tahajjud.on; return t ? `<div class="gcard tah"><button data-a="tah" style="flex:1;min-height:52px"><div class="b" style="font-size:18px">Tahajjud alarm</div><div class="gm num">${on ? when(t) + ', in ' + left(t - now()) : 'Off. Tap to choose a time.'}</div></button><button class="sw" role="switch" aria-checked="${on}" aria-label="Tahajjud alarm" data-a="tahon"><i></i></button></div>` : ''; };

  function vSec() {
    const ds = secDate || td(), isT = ds === td(), past = !isT, s = E.section(S, ds, sec), pr = E.progress(s), rec = !past || (S.days[ds] && S.days[ds][sec]);
    let a = s.items.find((i) => i.id === active[sec]); if (!a) a = s.items.find((i) => (s.c[i.id] || 0) < i.target) || s.items[0];
    const head = `<section class="hero sect">${landscape(sec)}<div class="in">
      <div class="tabs" role="tablist">${P.map((p) => `<button role="tab" aria-selected="${p === sec}" data-a="sec" data-p="${p}">${E.NAMES[p]}</button>`).join('')}</div>
      <div class="sh"><div><div class="eyebrow">${pr.done} / ${pr.all} complete</div><h1>${E.NAMES[sec]}</h1></div><div class="dn"><button data-a="dprev" aria-label="Previous day">${ic('l')}</button><span>${isT ? 'Today' : (+ds.slice(8)) + ' ' + MON[+ds.slice(5, 7) - 1].slice(0, 3)}</span><button data-a="dnext" aria-label="Next day" ${isT ? 'disabled' : ''}>${ic('r')}</button></div></div>
      <div class="bar"><i style="width:${pr.all ? pr.done / pr.all * 100 : 0}%"></i></div></div></section>`;
    if (past && !rec) return `<main>${head}<div class="wrap lift"><div class="card empty"><p class="b">No record for this day</p><button class="btn" data-a="dtoday">Back to today</button></div></div></main>`;
    if (!s.items.length) return `<main>${head}<div class="wrap lift"><div class="card empty"><h2>Your ${E.NAMES[sec]} section is empty</h2><p class="mute">Add your duas, sunnah, fard and counts.</p><button class="btn p" data-a="add">${ic('plus')}Add the first item</button><button class="btn" data-a="copyall">Copy from another prayer</button></div></div></main>`;
    const list = s.items.map((i, k) => {
      const c = s.c[i.id] || 0, f = c >= i.target;
      return arrange ? `<div class="it"><span class="m">${esc(i.name)}</span><button class="mv" data-a="mv" data-i="${i.id}" data-d="-1" aria-label="Move up" ${k ? '' : 'disabled style="opacity:.3"'}>${ic('up')}</button><button class="mv" data-a="mv" data-i="${i.id}" data-d="1" aria-label="Move down" ${k < s.items.length - 1 ? '' : 'disabled style="opacity:.3"'}>${ic('dn')}</button></div>`
        : `<button class="it ${i === a ? 'on' : ''}" data-a="pick" data-i="${i.id}"><span class="ck ${f ? 'done' : ''}">${f ? ic('ok') : ''}</span><span class="m">${esc(i.name)}</span><span class="num sm b mute">${i.type === 'count' || i.type === 'voice' ? (i.type === 'voice' ? i.target : c + '/' + i.target) : ''}</span></button>`;
    }).join('');
    return `<main>${head}<div class="wrap two lift"><div class="card cnt" id="cnt">${counter(a, s, past)}</div>
      <div class="stk"><div class="card">${list}</div>${past ? '' : `<div class="g2"><button class="btn" data-a="add">${ic('plus')}Add item</button><button class="btn" data-a="arr">${arrange ? 'Done' : 'Reorder'}</button></div>`}</div></div></main>`;
  }
  const C = 2 * Math.PI * 104;
  function counter(a, s, past) {
    const c = s.c[a.id] || 0, f = c >= a.target, cnt = a.type === 'count', voice = a.type === 'voice';
    const mid = cnt ? `<b class="num">${c}</b><span class="mute b">of ${a.target}</span>` : `<svg class="ic" style="width:76px;height:76px;stroke-width:1.300;color:${f ? '#1F7A57' : 'var(--mute)'}" viewBox="0 0 24 24">${IC[voice && !f ? 'play' : 'ok']}</svg><span class="b ${f ? '' : 'mute'}">${f ? 'Completed' : voice ? 'Start voice' : 'Tap when done'}</span>`;
    return `<h2>${esc(a.name)}</h2>${a.text ? `<div class="txt" dir="auto">${esc(a.text)}</div>` : ''}
      <button class="tap" data-a="${past ? '' : voice ? 'vplay' : 'tap'}" data-i="${a.id}" aria-label="${cnt ? 'Count, now ' + c : 'Mark as done'}" ${past ? 'disabled' : ''}><svg viewBox="0 0 230 230"><defs><linearGradient id="au" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE9B0"/><stop offset=".5" stop-color="#D9A24A"/><stop offset="1" stop-color="#8F5B14"/></linearGradient></defs><circle class="ring" cx="115" cy="115" r="104"/><circle class="arc" cx="115" cy="115" r="104" transform="rotate(-90 115 115)" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - Math.min(1, c / a.target))}" ${c ? '' : 'opacity="0"'}/></svg><span class="v">${mid}</span></button>
      ${past ? '' : `<div class="acts"><button class="btn" data-a="undo" data-i="${a.id}" ${c ? '' : 'disabled'}>${cnt ? 'Minus 1' : 'Undo'}</button><button class="btn" data-a="edit" data-i="${a.id}">Edit</button><button class="btn" data-a="nexti" data-i="${a.id}">Next</button></div>`}`;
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
      else if (E.progress(s).done === s.items.length) toast(E.NAMES[sec] + ' section completed');
    } else { haptic(12); if (n === o + 1 && n > 1 && i.type === 'count') $('#cnt').innerHTML = counter(i, s, false); else render(); const e = document.querySelector('.it.on .num'); if (e && i.type === 'count') e.textContent = n + '/' + i.target; }
  }

  function vNafil() {
    const ds = td(), t = now(), l = E.nafil(S, ds);
    return `<main><div class="ttl"><h1>Nafl prayers</h1></div><div class="wrap"><p class="mute" style="margin-top:-8px;padding:0 6px">${dlabel(ds)}, ${esc(S.loc.name)}</p>${tahCard()}<div class="card">${l.map((n) => {
      const on = t >= n.a && t < n.b, inner = `<span><span class="n">${esc(n.name)}</span>${on ? ' <span class="tag">now</span>' : ''}<br><span class="sm mute">${esc(n.note || '')}${n.remind ? (n.note ? ', ' : '') + 'reminder on' : ''}</span></span><span class="r num">${ck(n.a)} to ${ck(n.b)}</span>`;
      return n.block ? `<div class="nf blk">${inner}</div>` : `<button class="nf ${on ? 'now' : ''}" data-a="nafil" data-i="${n.id}">${inner}</button>`;
    }).join('')}</div><button class="btn" data-a="nafil">${ic('plus')}Add your own nafl</button><p class="sm mute" style="padding:0 6px">Tap any nafl to set its time the way your elders taught you.</p></div></main>`;
  }

  function vGinti() {
    const g = S.ginti, run = G.state !== 'idle', n = G.n || 0, tot = run ? G.count : g.count, gt = nextGinti();
    const br = Math.min(14, Math.PI * 126 / tot * 0.93);
    const seg = Array.from({ length: tot }, (_, i) => { const a = (i + 0.5) / tot * 2 * Math.PI, cx = (150 + 126 * Math.sin(a)).toFixed(1), cy = (150 - 126 * Math.cos(a)).toFixed(1), k = i === n - 1 ? 1.22 : 1, q = (br * k).toFixed(1); return `<ellipse cx="${cx}" cy="${(+cy + br * 0.75).toFixed(1)}" rx="${q}" ry="${(br * 0.7).toFixed(1)}" fill="#02040D" opacity=".45"/><circle cx="${cx}" cy="${cy}" r="${q}" fill="url(#${i < n ? 'bOn' : 'bOff'})"/><circle cx="${(+cx - br * 0.32).toFixed(1)}" cy="${(+cy - br * 0.38).toFixed(1)}" r="${(br * 0.24).toFixed(1)}" fill="#fff" opacity="${i < n ? 0.9 : 0.4}"/>`; }).join('');
    const msg = G.state === 'run' ? (n ? 'Recite your dua' : G.remind ? 'Recite Durood Sharif' : 'Starting') : G.state === 'pause' ? 'Paused' : gt ? when(gt.at) : g.on && g.ps.length ? 'Set the jamaat time first' : 'Automatic start is off';
    const route = N ? (info.bt ? info.btName || 'Bluetooth' : g.route === 'bt' ? 'No Bluetooth connected' : 'Phone speaker') : 'Phone speaker';
    return `<section class="gin ${G.state === 'run' ? 'run' : ''}">${landscape('night')}<div class="in"><div class="hbar"><span class="voiceTitle">${gt ? 'Counter before ' + E.NAMES[gt.p] : 'Voice counter'}</span><button class="pill" data-a="gset" aria-label="Counter settings">${ic('gear')}</button></div>
      <div class="big"><svg viewBox="0 0 300 300" aria-hidden="true"><defs><radialGradient id="bOn" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFF3CC"/><stop offset=".45" stop-color="#EDB957"/><stop offset="1" stop-color="#7A4A0E"/></radialGradient><radialGradient id="bOff" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#a2d2c7"/><stop offset=".5" stop-color="#286863"/><stop offset="1" stop-color="#062b2c"/></radialGradient><radialGradient id="bGl"><stop offset="0" stop-color="#F1C983" stop-opacity=".34"/><stop offset="1" stop-color="#F1C983" stop-opacity="0"/></radialGradient></defs><circle class="breath" cx="150" cy="150" r="112" fill="url(#bGl)"/><circle cx="150" cy="150" r="126" fill="none" stroke="#C99A4A" stroke-width="1.600" opacity=".7"/>${seg}</svg><div class="v"><b class="num">${run ? n : tot}</b><span>${msg}</span></div></div>
      ${!run ? `<div class="cadence">${ic('wave')} ${tot} counts &nbsp; · &nbsp; ${g.gap}s interval</div>` : ''}<div class="info"><span>Audio output</span><b>${esc(route)}</b></div>
      ${!run ? `<button class="btn p" data-a="gstart">Start now</button><button class="btn" style="margin-top:10px" data-a="gtest">Hear 3 numbers</button>`
        : G.state === 'run' ? `<button class="btn p" data-a="gctl" data-c="pause">Pause</button><button class="btn" style="margin-top:10px" data-a="gctl" data-c="stop">Stop</button>`
        : `<button class="btn p" data-a="gctl" data-c="resume">Continue</button><div class="g2" style="margin-top:10px"><button class="btn" data-a="gctl" data-c="repeat">Repeat ${n || 1}</button><button class="btn" data-a="gctl" data-c="stop">Stop</button></div>`}
      </div></section>`;
  }

  function problems() {
    if (!N) return [];
    const o = [], i = info;
    if (i.notif === false) o.push({ k: 'notif', t: 'Notifications are off, so alarms will not show.' });
    if (i.exact === false) o.push({ k: 'exact', t: 'Exact alarms are not allowed.' });
    if (i.voice === false && S.ginti.show) o.push({ k: 'voice', t: 'The counter voice is not ready.' });
    if (i.battery === false) o.push({ k: 'battery', t: 'Battery saving may stop your alarms.' });
    if (i.full === false) o.push({ k: 'full', t: 'Full-screen alarms on the lock screen are not allowed.' });
    return o;
  }
  const seg = (key, opts, val) => `<div class="seg2">${opts.map(([v, t]) => `<button aria-pressed="${String(v) === String(val)}" data-a="setv" data-k="${key}" data-x="${v}">${t}</button>`).join('')}</div>`;
  const row = (k, sub, val, act, x) => `<button class="set" data-a="${act}" ${x || ''}><span><span class="k">${k}</span>${sub ? `<br><span class="sm mute">${sub}</span>` : ''}</span><span class="val">${val}</span></button>`;
  const wseg = (k, l) => `<div class="seg2">${l.map(([v, t]) => `<button aria-pressed="${S.wall[k] === v}" data-a="wv" data-k="${k}" data-x="${v}">${t}</button>`).join('')}</div>`;
  const MINS = (a, z) => a.map((m) => [m, m ? m + ' min' : z]);
  function vSettings() {
    const pb = problems(), am = E.autoMethod(tz());
    return `<main><div class="ttl"><h1>Settings</h1><button class="x" data-a="tab" data-v="aaj" aria-label="Close">${ic('x')}</button></div><div class="wrap two"><div class="stk">
      ${pb.length ? `<div class="gh">Needs your attention</div><div class="card">${pb.map((p) => `<button class="set" data-a="fix" data-k="${p.k}"><span class="k">${p.t}</span><span class="val">Fix</span></button>`).join('')}</div>` : N ? `<div class="card end b" style="color:var(--ok)">All permissions are on. Your alarms will ring on time.</div>` : ''}
      <div class="gh">Location and calculation</div><div class="card">
      ${row('Location', S.loc.mode === 'gps' ? 'Found automatically, updates when you open the app' : 'Chosen by you', esc(S.loc.name), 'city')}
      <div class="set col"><span class="k">Asr calculation</span>${seg('madhhab', [['hanafi', 'Hanafi'], ['shafai', 'Shafi\'i']], S.madhhab)}<span class="sm mute">Today: Hanafi ${ck(E.day(S, td()).asrHanafi)}, Shafi'i ${ck(E.day(S, td()).asrShafai)}</span></div>
      <div class="set col"><label class="k" for="meth">Fajr and Isha calculation</label><select id="meth" data-c="method"><option value="auto">By location: ${E.METHODS[am].name}</option>${Object.keys(E.METHODS).map((m) => `<option value="${m}" ${S.method === m ? 'selected' : ''}>${E.METHODS[m].name}</option>`).join('')}</select></div>
      ${row('Time adjustments', 'To match your masjid calendar', P.some((p) => S.adj[p]) ? 'On' : 'None', 'adj')}
      <div class="set"><span class="k">Qibla</span><span class="val num">${Math.round(E.qibla(S.loc))}° from north</span></div></div></div>
      <div class="stk"><div class="gh">Alarm</div><div class="card">
      <div class="set col first"><span class="k">Jamaat alarm</span>${seg('alarmMode', [['sound', 'Sound'], ['vibrate', 'Vibration only']], S.alarmMode)}</div>
      <div class="set col"><span class="k">Reminder before jamaat</span>${seg('pre', MINS([0, 5, 10, 15], 'Off'), S.pre)}</div>
      <div class="set col"><span class="k">Reminder before sehri ends</span>${seg('sahar', MINS([0, 15, 30, 60], 'Off'), S.sahar)}</div>
      ${row('Test the alarm', 'Rings after 5 seconds', 'Test', 'atest')}</div>
      <div class="gh">Lock screen wallpaper</div><div class="card">
      ${row('Use the front page as wallpaper', 'Times, jamaat and sky update by themselves', 'Apply', 'wall').replace('class="set"', 'class="set first"')}
      <div class="set col"><span class="k">Position of the times</span>${wseg('pos', [[0, 'Top'], [1, 'Middle'], [2, 'Bottom']])}<span class="sm mute">Move it if the clock or notifications cover it.</span></div>
      <div class="set col"><span class="k">On the home screen</span>${wseg('home', [[0, 'Sky only'], [1, 'With times']])}</div></div>
      <div class="gh">App</div><div class="card"><div class="set col first"><span class="k">Theme</span>${seg('theme', [['auto', 'By time'], ['light', 'Day'], ['dark', 'Night']], S.theme)}</div><div class="set col"><span class="k">Landscape</span>${seg('landscape', [['noor', 'Noor'], ['classic', 'Classic']], S.landscape || 'noor')}</div>
      <div class="set"><span><span class="k">Voice counter</span><br><span class="sm mute">Counts 1 to 27 aloud before prayer</span></span><button class="sw" role="switch" aria-checked="${S.ginti.show}" aria-label="Voice counter" data-a="gshow"><i></i></button></div>${S.ginti.show ? row('Counter settings', 'Prayers, reminder, gap and sound', 'Open', 'gset') : ''}
      ${row('Move to another device', 'Saves everything in one file', 'Export', 'export')}${row('Restore from a file', 'Replaces the data on this device', 'Import', 'import')}</div></div></div></main>`;
  }

  const NAV = [['aaj', 'Today', 'home'], ['sections', 'Routine', 'list'], ['nafil', 'Nafl', 'sun'], ['ginti', 'Counter', 'wave']];
  let last = '';
  function render() {
    if (!S.ready) { applyTheme(); app.className = ''; app.innerHTML = vOb(); return; }
    today = td(); applyTheme();
    const m = $('main'), y = m ? m.scrollTop : 0, k = view + sec + secDate;
    app.className = 'shell';
    app.innerHTML = ({ aaj: vAaj, sections: vSec, nafil: vNafil, ginti: vGinti, settings: vSettings })[view]() + `<nav aria-label="Pages" style="--pages:${S.ginti.show ? 4 : 3}">${NAV.filter((x) => x[0] !== 'ginti' || S.ginti.show).map(([v, t, i]) => `<button data-a="tab" data-v="${v}" ${v === view ? 'aria-current="page"' : ''}><span>${ic(i)}</span>${t}</button>`).join('')}</nav>`;
    if (k === last && $('main')) $('main').scrollTop = y;
    last = k;
    if (N) N.bars(view === 'nafil' || view === 'settings' ? !document.documentElement.classList.contains('dark') : false, !document.documentElement.classList.contains('dark'));
  }

  // ---- pehli baar ----
  function vOb() {
    const s = obStep, dots = `<div class="dots">${[0, 1, 2, 3].map((i) => `<i class="${i <= s ? 'f' : ''}"></i>`).join('')}</div>`;
    const wrap = (ph, h, p, pan) => `<div class="ob">${landscape(ph)}<div class="in">${dots}<h1>${h}</h1><p>${p}</p><div class="sp"></div><div class="pan">${pan}</div></div></div>`;
    if (s === 0) return wrap('fajr', 'Assalaamu Alaikum', 'Tell us where you are, so your prayer times are right.', `<button class="btn p" data-a="gps">${ic('pin')}Find my location</button><button class="btn" style="margin-top:10px" data-a="city">Choose a city</button>`);
    if (s === 1) { const d = E.day(S, td()); return wrap('asr', esc(S.loc.name), 'Which Asr time do you follow? You can change this later.', `<div class="g2">${[['hanafi', 'Hanafi', d.asrHanafi], ['shafai', 'Shafi\'i', d.asrShafai]].map(([k, t, v]) => `<button class="card end" data-a="obm" data-k="${k}"><span class="b">${t}</span><div class="t num">${ck(v)}</div></button>`).join('')}</div>`); }
    if (s === 2) return wrap('maghrib', 'Jamaat times', 'Enter the times of your masjid. Leave blank any you do not know yet.', `${P.map((p) => { const j = E.jamaat(S, td(), p); return `<button class="set ${p === 'fajr' ? 'first' : ''}" style="padding:8px 2px" data-a="jamaat" data-p="${p}"><span class="k">${E.NAMES[p]}<br><span class="sm mute num" style="font-weight:500">from ${ck(E.day(S, td())[p])}</span></span><span class="val num" style="font-size:${j ? 24 : 15}px">${j ? ck(j) : 'Set'}</span></button>`; }).join('')}<button class="btn p" style="margin-top:12px" data-a="ob3">Next</button>`);
    refreshInfo();
    const pb = problems().filter((p) => p.k !== 'voice');
    return wrap('ishaa', 'One last thing', 'These permissions let your alarms ring on time even when the app is closed.', `${pb.map((p, i) => `<button class="set ${i ? '' : 'first'}" style="padding:10px 2px" data-a="fix" data-k="${p.k}"><span class="k">${{ notif: 'Notification', exact: 'Exact alarms', battery: 'Run in the background', full: 'Alarm on the lock screen' }[p.k]}</span><span class="val">Allow</span></button>`).join('') || '<p class="b" style="text-align:center;padding:8px 0 14px">Everything is ready</p>'}<div class="set" style="padding:10px 2px"><span><span class="k">Voice counter</span><br><span class="sm mute">1 to 27, ten minutes before Fajr and Maghrib</span></span><button class="sw" role="switch" aria-checked="${S.ginti.show}" aria-label="Voice counter" data-a="gshow"><i></i></button></div><button class="btn p" style="margin-top:12px" data-a="obdone">Start using the app</button>`);
  }

  // ---- sheets ----
  const head = (t) => `<div class="sh-h"><h2>${t}</h2><button class="x" data-a="close" aria-label="Close">${ic('x')}</button></div>`;
  function openSheet(o) { sheet = o; drawSheet(true); }
  function drawSheet(fresh) {
    if (!sheet) { sheetEl.innerHTML = ''; return; }
    const old = sheetEl.querySelector('.sh-in'), y = old ? old.scrollTop : 0;
    sheetEl.innerHTML = `<div class="sh-in" role="dialog" aria-modal="true" ${fresh ? '' : 'style="animation:none"'}>${SH[sheet.t](sheet)}</div>`;
    sheetEl.querySelector('.sh-in').scrollTop = y;
  }
  const close = () => { sheet = null; drawSheet(); };
  const sseg = (k, opts) => `<div class="seg2">${opts.map(([v, t]) => `<button aria-pressed="${sheet[k] === v}" data-a="sv" data-k="${k}" data-x="${v}">${t}</button>`).join('')}</div>`;
  const stepper = (k, lb) => `<div class="step"><button data-a="st" data-k="${k}" data-d="-1" aria-label="Less">−</button><input type="number" inputmode="numeric" data-f="${k}" value="${sheet[k]}" aria-label="${lb}"><button data-a="st" data-k="${k}" data-d="1" aria-label="More">+</button></div>`;

  function jRule(o) { return o.kind === 'offset' ? { type: 'offset', n: o.n } : { type: 'fixed', min: ((o.min % 1440) + 1440) % 1440 }; }
  function jDate(o) { if (o.scope === 'date') return o.date; if (o.scope === 'jumuah') { let d = td(); while (E.dow(d) !== 5) d = E.addDays(d, 1); return d; } return td(); }
  const SH = {
    jamaat(o) {
      const ds = jDate(o), d = E.day(S, ds), at = E.ruleTime(S, ds, o.p, jRule(o)), m = E.minOf(at, tz()), end = E.endOf(S, ds, o.p), bad = at < d[o.p] || at >= end;
      const g = S.ginti.show && S.ginti.ps.includes(o.p) && S.ginti.on && S.ginti.anchor === 'jamaat';
      const sc = [['always', 'From today on'], ['today', 'Today only'], ['date', 'One date']]; if (o.p === 'zuhar') sc.push(['jumuah', 'Jumu\'ah']);
      return head((o.scope === 'jumuah' ? 'Jumu\'ah' : E.NAMES[o.p]) + ' jamaat') + `<div class="jt">${landscape(o.p)}<div class="htime num">${E.clockMin(m)}<small>${E.ampm(m)}</small></div><div class="q">${[-5, -1, 1, 5].map((x) => `<button data-a="jadd" data-d="${x}" aria-label="${Math.abs(x)} minutes ${x < 0 ? 'earlier' : 'later'}">${x > 0 ? '+' : '−'}${Math.abs(x)}</button>`).join('')}</div><p class="num">${E.NAMES[o.p]} runs from ${ck(d[o.p])} to ${ck(end)}</p></div>
      ${bad ? '<div class="warn">This is outside the time of this prayer. Please check it.</div>' : ''}
      <div class="fld"><div class="lb">How the time is set</div>${sseg('kind', [['fixed', 'Fixed time'], ['offset', o.p === 'maghrib' ? 'After sunset' : 'After the start']])}</div>
      ${o.kind === 'fixed' ? `<div class="fld"><label for="jt">Type the time</label><input id="jt" type="time" data-f="time" value="${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}"></div>` : `<div class="fld"><div class="lb">Minutes after, updates every day</div>${stepper('n', 'Minutes')}</div>`}
      <div class="fld"><div class="lb">Applies to</div>${sseg('scope', sc)}</div>
      ${o.scope === 'date' ? `<div class="fld"><label for="jd">Date</label><input id="jd" type="date" data-f="date" min="${td()}" value="${o.date}"></div>` : ''}
      ${g ? `<div class="warn num">The counter will move to ${ck(at - S.ginti.min * 60000)} too.</div>` : ''}
      <button class="btn p" data-a="jsave">Save</button>${E.ruleFor(S, ds, o.p) && o.scope !== 'jumuah' ? '<button class="btn l" data-a="jclear">Remove jamaat time</button>' : ''}`;
    },
    item(o) {
      const cnt = o.type === 'count' || o.type === 'voice';
      return head(o.id ? 'Edit item' : 'New item') + `<div class="fld"><label for="in">Name</label><input id="in" type="text" data-f="name" value="${esc(o.name)}" placeholder="For example, Durood Sharif"></div>
      <div class="fld"><label for="ix">Dua or note (any language)</label><textarea id="ix" rows="3" dir="auto" data-f="text" placeholder="Write the full dua here">${esc(o.text)}</textarea></div>
      <div class="fld"><div class="lb">Type</div>${sseg('type', [['count', 'Count'], ['tick', 'Tick'], ['read', 'Read']].concat(S.ginti.show || o.type === 'voice' ? [['voice', 'Voice']] : []))}</div>
      ${cnt ? `<div class="fld"><div class="lb">${o.type === 'voice' ? 'Count aloud up to' : 'How many times'}</div>${stepper('target', 'How many times')}</div>` : ''}
      ${o.type === 'voice' ? `<div class="fld"><div class="lb">Seconds after each number</div>${stepper('gap', 'Seconds')}</div>` : ''}
      <div class="fld"><div class="lb">This change</div>${sseg('scope', [['always', 'From today on'], ['today', 'Today only']])}</div>
      <button class="btn p" data-a="isave">Save</button>${o.id ? `<div class="g2" style="margin-top:10px"><button class="btn" data-a="icopy">Copy to another prayer</button><button class="btn d" data-a="idel">Remove</button></div>` : ''}`;
    },
    copy(o) {
      return head(o.all ? 'Copy from which prayer?' : 'Copy to which prayer?') + `<div class="card">${P.filter((p) => p !== sec && (!o.all || S.tpl[p].length)).map((p) => row(E.NAMES[p], S.tpl[p].length + ' items', '', 'cpto', `data-p="${p}"`)).join('') || '<div class="empty">No other section has items yet.</div>'}</div>`;
    },
    nafil(o) {
      const bs = (k) => `<div class="g2"><select data-f="${k}b" aria-label="Counted from">${Object.keys(E.BASES).map((b) => `<option value="${b}" ${o[k + 'b'] === b ? 'selected' : ''}>${E.BASES[b]}</option>`).join('')}</select><input type="number" data-f="${k}n" value="${o[k + 'n']}" aria-label="Minutes"></div>`;
      return head(o.id ? esc(o.name) : 'New nafl') + `<div class="fld"><label for="nn">Name</label><input id="nn" type="text" data-f="name" value="${esc(o.name)}"></div><div class="fld"><label for="nt">Note</label><input id="nt" type="text" data-f="note" value="${esc(o.note)}"></div>
      <div class="fld"><div class="lb">Starts: minutes after</div>${bs('s')}</div><div class="fld"><div class="lb">Ends: minutes after</div>${bs('e')}<span class="sm mute">For before, use a minus, like -10.</span></div>
      <div class="fld"><div class="lb">Reminder when it starts</div>${sseg('remind', [[false, 'Off'], [true, 'On']])}</div><button class="btn p" data-a="nsave">Save</button>${o.id ? '<button class="btn l d" data-a="ndel">Remove</button>' : ''}`;
    },
    city(o) {
      const q = (o.q || '').toLowerCase(), l = CITIES.filter((c) => c.name.toLowerCase().includes(q));
      return head('Your location') + `<button class="btn p" data-a="gps">${ic('pin')}${o.busy ? 'Searching' : 'Find my location'}</button><div class="fld" style="margin:14px 0 12px"><label for="cq">Or choose a city</label><input id="cq" type="text" data-f="q" value="${esc(o.q || '')}" placeholder="City name"></div><div class="card" id="cl">${cityList(l)}</div>`;
    },
    ginti() {
      const g = S.ginti, d = E.day(S, td()), sec1 = Math.round(g.count * (g.gap + 0.6));
      return head('Counter settings') + `<div class="card">
      <div class="set first"><span><span class="k">Start by itself every day</span><br><span class="sm mute">Even when the app is closed</span></span><button class="sw" role="switch" aria-checked="${g.on}" aria-label="Start by itself every day" data-a="gv" data-k="on" data-x="${!g.on}"><i></i></button></div>
      <div class="set col"><span class="k">Before which prayers?</span><div class="seg2" style="grid-auto-columns:auto">${P.map((x) => `<button aria-pressed="${g.ps.includes(x)}" data-a="gp" data-p="${x}" style="font-size:14px">${E.NAMES[x]}</button>`).join('')}</div><span class="sm mute">You can choose more than one.</span>
      <div class="seg2">${[['start', 'Before the start'], ['jamaat', 'Before jamaat']].map(([v, t]) => `<button aria-pressed="${g.anchor === v}" data-a="gv" data-k="anchor" data-x="${v}">${t}</button>`).join('')}</div>
      <span class="sm b num">${E.gintiFor(S).map((x) => { const at = E.gintiAt(Object.assign({}, S, { ginti: Object.assign({}, g, { show: true, on: true }) }), td(), x); return E.NAMES[x] + ': ' + (at ? ck(at) : 'set jamaat'); }).join(', ') || 'No prayer chosen'}</span></div>
      ${[['min', 'Minutes before', 1, 60], ['count', 'Count up to', 1, 200], ['gap', 'Silence after each number (seconds)', 1, 60]].map(([k, t, a, b]) => `<div class="set col"><span class="k">${t}</span><div class="step"><button data-a="gst" data-k="${k}" data-d="-1" data-lo="${a}" data-hi="${b}" aria-label="Less">−</button><input class="num" type="number" value="${g[k]}" data-g="${k}" data-lo="${a}" data-hi="${b}" aria-label="${t}"><button data-a="gst" data-k="${k}" data-d="1" data-lo="${a}" data-hi="${b}" aria-label="More">+</button></div></div>`).join('')}
      <div class="set"><span><span class="k">Voice reminder first</span><br><span class="sm mute">Says the counter is about to start and to recite Durood Sharif</span></span><button class="sw" role="switch" aria-checked="${g.remind}" aria-label="Voice reminder first" data-a="gv" data-k="remind" data-x="${!g.remind}"><i></i></button></div>
      ${g.remind ? `<div class="set col"><span class="k">Seconds before the count</span><div class="step"><button data-a="gst" data-k="rsec" data-d="-1" data-lo="8" data-hi="60" aria-label="Less">−</button><input class="num" type="number" value="${g.rsec}" data-g="rsec" data-lo="8" data-hi="60" aria-label="Seconds before the count"><button data-a="gst" data-k="rsec" data-d="1" data-lo="8" data-hi="60" aria-label="More">+</button></div>
      <div class="seg2">${[['en', 'English voice'], ['ur', 'Urdu voice']].map(([v, t]) => `<button aria-pressed="${g.rlang === v}" data-a="gv" data-k="rlang" data-x="${v}">${t}</button>`).join('')}</div><button class="btn" data-a="rtest">Hear the reminder and 3 numbers</button></div>` : ''}
      <div class="set col"><span class="k">Where to play</span><div class="seg2">${[['any', 'Bluetooth or phone'], ['bt', 'Bluetooth only']].map(([v, t]) => `<button aria-pressed="${g.route === v}" data-a="gv" data-k="route" data-x="${v}">${t}</button>`).join('')}</div></div></div>
      <p class="sm mute num" style="padding:12px 6px">The full count takes about ${Math.floor(sec1 / 60)} min ${sec1 % 60} sec. It pauses for a call or if Bluetooth disconnects.</p>`;
    },
    adj() { return head('Time adjustments') + `<p class="mute" style="margin-bottom:14px">Add or take away minutes to match your masjid calendar.</p>` + P.map((p) => `<div class="fld"><div class="lb num">${E.NAMES[p]}, ${ck(E.day(S, td())[p])}</div><div class="step"><button data-a="ad" data-p="${p}" data-d="-1" aria-label="Less">−</button><input class="num" readonly type="text" value="${S.adj[p] > 0 ? '+' : ''}${S.adj[p] || 0} min" aria-label="${E.NAMES[p]}"><button data-a="ad" data-p="${p}" data-d="1" aria-label="More">+</button></div></div>`).join(''); }
  };
  SH.tah = (o) => {
    const T = S.tahajjud, t = nextTah(), v = (k, l) => `<div class="seg2">${l.map(([x, n]) => `<button aria-pressed="${T[k] === x}" data-a="tv" data-k="${k}" data-x="${x}">${n}</button>`).join('')}</div>`, d = E.day(S, E.dateOf(t, tz())), bad = T.on && d && t >= d.fajr && t < d.isha;
    return head('Tahajjud alarm') + `<div class="jt">${landscape('ishaa')}<div class="htime num">${ck(t)}<small>${E.ampm(E.minOf(t, tz()))}</small></div><p class="num">${T.on ? 'In ' + left(t - now()) : 'The alarm is off'}</p></div>${bad ? '<div class="warn">This time is not between Isha and Fajr. Please check it.</div>' : ''}
      <div class="card"><div class="set first"><span class="k">Wake me every night</span><button class="sw" role="switch" aria-checked="${T.on}" aria-label="Tahajjud alarm" data-a="tahon"><i></i></button></div>
      <div class="set col"><span class="k">When</span>${v('kind', [['fajr', 'Before Fajr'], ['third', 'Last third'], ['fixed', 'Fixed time']])}
      ${T.kind === 'fajr' ? `<div class="step"><button data-a="tst" data-d="-5" aria-label="Less">−</button><input class="num" readonly type="text" value="${T.n} minutes" aria-label="Minutes before"><button data-a="tst" data-d="5" aria-label="More">+</button></div>` : T.kind === 'fixed' ? `<input type="time" data-t="min" aria-label="Time" value="${String(Math.floor(T.min / 60)).padStart(2, '0')}:${String(T.min % 60).padStart(2, '0')}">` : ''}</div>
      <div class="set col"><span class="k">Sums to solve before it stops</span>${v('math', [[3, '3'], [5, '5'], [8, '8'], [12, '12']])}</div>
      <div class="set col"><span class="k">Steps to walk</span>${v('steps', [[0, 'None'], [20, '20'], [40, '40'], [80, '80']])}</div>
      <div class="set col"><label class="k" for="ow">Your own words (optional)</label><textarea id="ow" rows="4" data-t="own" placeholder="Write what would make you get up">${esc(o.own)}</textarea><span class="sm mute">Leave an empty line between two messages. They will appear with the alarm.</span></div></div>
      <button class="btn p" style="margin-top:14px" data-a="ttest">Try it now</button><p class="sm mute" style="padding:12px 6px 0">The alarm starts softly and grows louder. It stops only when you finish the sums and steps, or after 20 minutes. If your alarm volume is low, the app raises it and puts it back afterwards.</p>`;
  };
  const cityList = (l) => l.slice(0, 80).map((c) => `<button class="set" data-a="pickcity" data-n="${esc(c.name)}"><span class="k">${esc(c.name)}</span></button>`).join('') || '<div class="empty mute">City not found. Please use the location button.</div>';

  function setLoc(l) {
    S.loc = l; close();
    if (!S.ready) obStep = 1;
    save(true); render(); if (S.ready) toast('Times updated for ' + l.name);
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
    alarm: (d) => { S.alarms[d.p] = !S.alarms[d.p]; save(true); render(); if (S.alarms[d.p] && !E.jamaat(S, td(), d.p)) toast('Set the jamaat time first'); },
    tap: (d) => { const s = E.section(S, td(), sec), i = s.items.find((x) => x.id === d.i); tapItem(d.i, i && i.type !== 'count' && (s.c[d.i] || 0) >= 1 ? -1 : 1); },
    undo: (d) => { const s = E.section(S, td(), sec), i = s.items.find((x) => x.id === d.i); tapItem(d.i, i.type === 'voice' ? -i.target : -1); },
    pick: (d) => { active[sec] = d.i; render(); if (innerWidth < 760) $('main').scrollTo({ top: 0, behavior: 'smooth' }); },
    nexti: (d) => { const l = E.section(S, secDate || td(), sec).items, k = l.findIndex((x) => x.id === d.i); active[sec] = l[(k + 1) % l.length].id; render(); },
    vplay: (d) => { const s = E.section(S, td(), sec, true), i = s.items.find((x) => x.id === d.i); s.c[i.id] = i.target; save(); view = 'ginti'; gstart(i.target, i.gap || 5); },
    add: () => openItem(), edit: (d) => openItem(E.section(S, td(), sec).items.find((x) => x.id === d.i)),
    arr: () => { arrange = !arrange; render(); },
    mv: (d) => { E.editItems(S, td(), sec, true, (l) => { const k = l.findIndex((x) => x.id === d.i), n = k + +d.d; if (k >= 0 && n >= 0 && n < l.length) l.splice(n, 0, l.splice(k, 1)[0]); }); save(); render(); },
    isave: () => {
      const o = sheet, name = o.name.trim(); if (!name) { toast('Enter a name'); return; }
      const cnt = o.type === 'count' || o.type === 'voice', it = { id: o.id || E.uid(), name, text: o.text.trim(), type: o.type, target: cnt ? num(o.target, 1, o.type === 'voice' ? 200 : 100000, 1) : 1, gap: num(o.gap, 1, 60, 5) };
      E.editItems(S, td(), sec, o.scope === 'always', (l) => { const k = l.findIndex((x) => x.id === it.id); if (k >= 0) l[k] = Object.assign({}, it); else if (!o.id || o.scope === 'today') l.push(Object.assign({}, it)); });
      active[sec] = it.id; save(); close(); render(); if (it.type === 'voice' && N) N.prepareVoice(it.target);
    },
    idel: () => {
      const id = sheet.id, al = sheet.scope === 'always', bk = JSON.stringify([S.tpl[sec], E.section(S, td(), sec)]), p = sec, ds = td();
      E.editItems(S, ds, sec, al, (l) => { const k = l.findIndex((x) => x.id === id); if (k >= 0) l.splice(k, 1); }); save(); close(); render();
      toast('Removed', 'Undo', () => { const b = JSON.parse(bk); S.tpl[p] = b[0]; S.days[ds][p] = b[1]; save(); render(); });
    },
    icopy: () => openSheet({ t: 'copy', id: sheet.id }), copyall: () => openSheet({ t: 'copy', all: true }),
    cpto: (d) => {
      const cl = (i) => Object.assign({}, i, { id: E.uid() });
      if (sheet.all) { const l = S.tpl[d.p].map(cl); E.editItems(S, td(), sec, true, (x) => l.forEach((i) => x.push(Object.assign({}, i)))); }
      else { const i = cl(E.section(S, td(), sec).items.find((x) => x.id === sheet.id)); E.editItems(S, td(), d.p, true, (x) => x.push(Object.assign({}, i))); toast('Copied to ' + E.NAMES[d.p]); }
      save(); close(); render();
    },
    close, sv: (d) => { sheet[d.k] = d.x === 'true' ? true : d.x === 'false' ? false : d.x; if (sheet.t === 'jamaat' && d.k === 'kind' && d.x === 'fixed') sheet.min = E.minOf(E.ruleTime(S, jDate(sheet), sheet.p, { type: 'offset', n: sheet.n }), tz()); drawSheet(); },
    st: (d) => { sheet[d.k] = clamp((parseInt(sheet[d.k], 10) || 0) + +d.d, d.k === 'n' ? 0 : 1, 100000); drawSheet(); },
    jamaat: (d) => openJ(d.p), jadd: (d) => { if (sheet.kind === 'offset') sheet.n = clamp(+sheet.n + +d.d, 0, 300); else sheet.min = (sheet.min + +d.d + 1440) % 1440; drawSheet(); },
    jsave: () => { const o = sheet, ds = jDate(o), r = jRule(o); r.n !== undefined && (r.n = num(r.n, 0, 300, 0)); E.setRule(S, o.p, r, o.scope === 'today' ? 'date' : o.scope, ds); save(true); close(); render(); const t = E.ruleTime(S, ds, o.p, r); toast(t < now() && S.ready ? 'Saved. This time has already passed today.' : 'Jamaat set for ' + ck(t)); },
    jclear: () => { const j = S.jamaat[sheet.p], ds = td(); if (j) { delete j.dates[ds]; j.rules = []; if (!Object.keys(j.dates).length) S.jamaat[sheet.p] = null; } save(true); close(); render(); },
    nafil: (d) => { const n = S.nafil.find((x) => x.id === d.i); openSheet(n ? { t: 'nafil', id: n.id, name: n.name, note: n.note, sb: n.s.b, sn: n.s.n, eb: n.e.b, en: n.e.n, remind: !!n.remind } : { t: 'nafil', name: '', note: '', sb: 'maghrib', sn: 10, eb: 'isha', en: 0, remind: false }); },
    nsave: () => {
      const o = sheet; if (!o.name.trim()) { toast('Enter a name'); return; }
      const n = { id: o.id || E.uid(), name: o.name.trim(), note: o.note.trim(), s: { b: o.sb, n: num(o.sn, -600, 600, 0) }, e: { b: o.eb, n: num(o.en, -600, 600, 0) }, remind: o.remind }, dd = E.day(S, td());
      if (dd[n.e.b] + n.e.n * 60000 <= dd[n.s.b] + n.s.n * 60000) { toast('The end must be after the start'); return; }
      const k = S.nafil.findIndex((x) => x.id === n.id); if (k >= 0) S.nafil[k] = n; else S.nafil.push(n); save(true); close(); render();
    },
    ndel: () => { const bk = S.nafil.slice(); S.nafil = S.nafil.filter((x) => x.id !== sheet.id); save(true); close(); render(); toast('Removed', 'Undo', () => { S.nafil = bk; save(true); render(); }); },
    city: () => openSheet({ t: 'city', q: '' }),
    pickcity: (d) => { const c = CITIES.find((x) => x.name === d.n); setLoc({ mode: 'city', name: c.name, lat: c.lat, lon: c.lon, tz: c.tz }); },
    gps: () => { toast('Finding your location'); if (N) N.locate(true); else if (navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => onLoc({ lat: p.coords.latitude, lon: p.coords.longitude }), () => onLoc({ error: 1 })); },
    obm: (d) => { S.madhhab = d.k; obStep = 2; save(); render(); }, ob3: () => { obStep = 3; render(); if (N) N.prepareVoice(S.ginti.count); },
    obdone: () => { S.ready = true; view = 'aaj'; save(true); render(); },
    fix: (d) => { if (N) N.ask(d.k); },
    setv: (d) => { S[d.k] = d.k === 'pre' || d.k === 'sahar' ? +d.x : d.x; save(true); render(); },
    adj: () => openSheet({ t: 'adj' }), ad: (d) => { S.adj[d.p] = clamp((S.adj[d.p] || 0) + +d.d, -60, 60); save(true); drawSheet(); render(); },
    gp: (d) => { const l = S.ginti.ps, k = l.indexOf(d.p); if (k >= 0) l.splice(k, 1); else l.push(d.p); gch(); },
    gshow: () => { S.ginti.show = !S.ginti.show; save(true); if (sheet) drawSheet(); render(); if (S.ginti.show && N) N.prepareVoice(S.ginti.count); },
    tah: () => openSheet({ t: 'tah', own: S.tahajjud.own.join('\n\n') }), tahon: () => { S.tahajjud.on = !S.tahajjud.on; save(true); render(); if (sheet) drawSheet(); else if (S.tahajjud.on) { toast('Tahajjud alarm: ' + when(nextTah())); } },
    tv: (d) => { S.tahajjud[d.k] = d.k === 'kind' ? d.x : +d.x; save(true); drawSheet(); render(); }, tst: (d) => { S.tahajjud.n = clamp(S.tahajjud.n + +d.d, 10, 300); save(true); drawSheet(); render(); },
    ttest: () => { const T = S.tahajjud; if (N) { N.testTahajjud(JSON.stringify({ type: 'tahajjud', text: ck(now()), math: T.math, steps: T.steps, own: T.own, end: now() + 3600000 })); toast('Rings in 5 seconds. It stops only when you finish the tasks.'); } else toast('This works only in the Android app'); },
    gset: () => openSheet({ t: 'ginti' }), gv: (d) => { S.ginti[d.k] = d.k === 'on' || d.k === 'remind' ? d.x === 'true' : d.x; gch(); }, gst: (d) => { S.ginti[d.k] = clamp(S.ginti[d.k] + +d.d, +d.lo, +d.hi); gch(); },
    rtest: () => { const g = S.ginti; if (N) { close(); view = 'ginti'; render(); N.gintiRemind(3, g.gap, g.route, g.rsec, g.rlang); } else toast('This works only in the Android app'); },
    gstart: () => gstart(S.ginti.count, S.ginti.gap), gtest: () => gstart(3, S.ginti.gap), gctl: (d) => gctl(d.c),
    wall: () => { if (N) N.wallpaper(); else toast('This works only in the Android app'); }, wv: (d) => { S.wall[d.k] = +d.x; save(true); render(); },
    atest: () => { if (N) { N.testAlarm(S.alarmMode); toast('Rings in 5 seconds. Try it with the screen locked.'); } },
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
    if (l.error) { toast(l.error === 'off' ? 'Location is turned off on this device' : l.error === 'deny' ? 'Location is not allowed. Please choose a city.' : 'Location not found. Please choose a city.'); return; }
    const z = Intl.DateTimeFormat().resolvedOptions().timeZone, near = CITIES.map((c) => [E.dist(c, l), c]).sort((a, b) => a[0] - b[0])[0];
    const name = l.name || (near[0] < 40 ? near[1].name : l.lat.toFixed(2) + ', ' + l.lon.toFixed(2)), L = { mode: 'gps', name, lat: +l.lat.toFixed(4), lon: +l.lon.toFixed(4), tz: z };
    if (l.quiet && S.loc && S.loc.tz === z && E.dist(S.loc, L) < 3) return;
    setLoc(L);
  }

  // Android yahan khabar deta hai
  window.onNative = (m) => {
    if (m.t === 'ginti') { G = { state: m.state, n: m.n, count: m.count, remind: m.remind }; if (S.ready && view === 'ginti') { refreshInfo(); render(); } if (m.msg) toast(m.msg); }
    else if (m.t === 'loc') onLoc(m);
    else if (m.t === 'insets') { document.documentElement.style.setProperty('--top', m.top + 'px'); document.documentElement.style.setProperty('--bot', m.bot + 'px'); }
    else if (m.t === 'resume') { refreshInfo(); if (S.ready) { if (S.loc.mode === 'gps' && N) N.locate(false); schedule(); } if (!sheet) render(); }
    else if (m.t === 'info') { refreshInfo(); if (!sheet) render(); }
    else if (m.t === 'go') { if (S.ready) { close(); view = m.v === 'ginti' && !S.ginti.show && G.state === 'idle' ? 'aaj' : m.v; if (m.p) { sec = m.p; secDate = null; } render(); } }
    else if (m.t === 'import') { try { const o = JSON.parse(m.data); if (o.v !== 1 || !o.loc || !o.tpl || !o.jamaat || !o.days) throw 0; const bk = S; S = E.adopt(o); save(true); render(); toast('Data restored', 'Undo', () => { S = bk; save(true); render(); }); } catch (e) { toast('This is not a TimerTracker file'); } }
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
