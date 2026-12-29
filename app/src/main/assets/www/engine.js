/* TimerTracker: saara hisaab yahin hota hai. Browser aor node dono mein chalta hai. */
(function (root) {
  'use strict';
  const R = Math.PI / 180, MIN = 60000, DAY = 86400000;
  const PRAYERS = ['fajr', 'zuhar', 'asr', 'maghrib', 'ishaa'];
  const NAMES = { fajr: 'Fajr', zuhar: 'Zuhr', asr: 'Asr', maghrib: 'Maghrib', ishaa: 'Isha' };
  const METHODS = {
    karachi: { name: 'Karachi (18°, 18°)', fajr: 18, isha: 18 },
    mwl: { name: 'Muslim World League (18°, 17°)', fajr: 18, isha: 17 },
    makkah: { name: 'Umm al-Qura, Makkah (18.5°, 90 min)', fajr: 18.5, ishaMin: 90 },
    egypt: { name: 'Egypt (19.5°, 17.5°)', fajr: 19.5, isha: 17.5 },
    isna: { name: 'ISNA, North America (15°, 15°)', fajr: 15, isha: 15 }
  };
  const BASES = { fajr: 'Fajr begins', sunrise: 'Sunrise', quarter: 'Quarter of the day', noon: 'Zawal', asr: 'Asr begins', maghrib: 'Sunset', isha: 'Isha begins', lastthird: 'Last third of the night' };

  // ---- tareekh aor time zone ----
  const fmtCache = {};
  function dtf(tz) {
    if (!fmtCache[tz]) fmtCache[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    return fmtCache[tz];
  }
  function parts(ms, tz) {
    const o = {};
    dtf(tz).formatToParts(new Date(ms)).forEach((p) => { if (p.type !== 'literal') o[p.type] = +p.value; });
    return o;
  }
  const pad = (n) => String(n).padStart(2, '0');
  const dstr = (y, m, d) => y + '-' + pad(m) + '-' + pad(d);
  function dateOf(ms, tz) { const p = parts(ms, tz); return dstr(p.year, p.month, p.day); }
  function minOf(ms, tz) { const p = parts(ms, tz); return p.hour * 60 + p.minute; }
  function offset(ms, tz) { const p = parts(ms, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; }
  function utc0(ds) { const a = ds.split('-').map(Number); return Date.UTC(a[0], a[1] - 1, a[2]); }
  function addDays(ds, n) { const d = new Date(utc0(ds) + n * DAY); return dstr(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  function dow(ds) { return new Date(utc0(ds)).getUTCDay(); }
  function wall(ds, min, tz) {
    const g = utc0(ds) + min * MIN;
    let e = g - offset(g, tz);
    return g - offset(e, tz);
  }
  function clock(ms, tz) { return clockMin(minOf(ms, tz)); }
  function clockMin(m) { m = ((m % 1440) + 1440) % 1440; return (Math.floor(m / 60) % 12 || 12) + ':' + pad(m % 60); }
  const ampm = (m) => (((m % 1440) + 1440) % 1440 < 720 ? 'AM' : 'PM');

  // ---- sooraj ----
  function sun(ms) {
    const D = ms / DAY + 2440587.5 - 2451545;
    const g = (357.529 + 0.98560028 * D) * R, q = 280.459 + 0.98564736 * D;
    const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 0.00000036 * D) * R;
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / R / 15;
    let eqt = q / 15 - ra; eqt = ((eqt + 12) % 24 + 24) % 24 - 12;
    return { dec, eqt };
  }
  const HR = 3600000;
  function noonAt(day0, lon) {
    let t = day0 + (12 - lon / 15) * HR;
    for (let i = 0; i < 2; i++) t = day0 + (12 - lon / 15 - sun(t).eqt) * HR;
    return t;
  }
  // dir -1 = subah, +1 = shaam. altFn declination se oonchaai deta hai.
  function atAlt(day0, lat, lon, altFn, dir) {
    let t = noonAt(day0, lon) + dir * 5 * HR;
    for (let i = 0; i < 4; i++) {
      const s = sun(t), a = altFn(s.dec) * R, f = lat * R;
      const c = (Math.sin(a) - Math.sin(f) * Math.sin(s.dec)) / (Math.cos(f) * Math.cos(s.dec));
      if (c > 1 || c < -1) return NaN;
      t = day0 + (12 - lon / 15 - s.eqt + dir * Math.acos(c) / R / 15) * HR;
    }
    return t;
  }
  function autoMethod(tz) {
    if (/Riyadh|Bahrain|Qatar|Kuwait|Aden/.test(tz)) return 'makkah';
    if (/Cairo|Tripoli|Khartoum|Damascus|Beirut/.test(tz)) return 'egypt';
    if (/^(America|US|Canada)\//.test(tz)) return 'isna';
    if (/Kolkata|Calcutta|Karachi|Dhaka|Kabul|Kathmandu|Colombo/.test(tz)) return 'karachi';
    return 'mwl';
  }
  const ceil = (t) => Math.ceil(t / MIN) * MIN, floor = (t) => Math.floor(t / MIN) * MIN;

  function raw(S, ds) {
    const { lat, lon, tz } = S.loc, d0 = utc0(ds);
    const m = METHODS[S.method === 'auto' ? autoMethod(tz) : S.method] || METHODS.karachi;
    const A = S.adj || {}, adj = (k) => (A[k] || 0) * MIN;
    const asrAlt = (k) => (dec) => Math.atan(1 / (k + Math.tan(Math.abs(lat * R - dec)))) / R;
    const noon = noonAt(d0, lon), rise = atAlt(d0, lat, lon, () => -0.833, -1), set = atAlt(d0, lat, lon, () => -0.833, 1);
    if (isNaN(rise) || isNaN(set)) return null; // sooraj nikalta ya doobta nahi: andaaza nahi lagate
    const night = DAY - (set - rise);
    // bade shumaali ilaaqon mein raat ke hisse se
    const early = (ang) => { const t = atAlt(d0, lat, lon, () => -ang, -1), lim = rise - night * ang / 60; return isNaN(t) || t < lim && Math.abs(lat) > 48 ? lim : t; };
    const late = (ang) => { const t = atAlt(d0, lat, lon, () => -ang, 1), lim = set + night * ang / 60; return isNaN(t) || t > lim && Math.abs(lat) > 48 ? lim : t; };
    const fajr = early(m.fajr), isha = m.ishaMin ? set + m.ishaMin * MIN : late(m.isha);
    const s = atAlt(d0, lat, lon, asrAlt(1), 1), h = atAlt(d0, lat, lon, asrAlt(2), 1);
    return {
      saharEnd: floor(fajr) + adj('fajr'), fajr: ceil(fajr) + adj('fajr'), sunrise: floor(rise),
      noon: ceil(noon + MIN) + adj('zuhar'), zenith: noon, asrShafai: ceil(s) + adj('asr'), asrHanafi: ceil(h) + adj('asr'),
      maghrib: ceil(set) + adj('maghrib'), sunset: ceil(set), isha: ceil(isha) + adj('ishaa')
    };
  }
  const memo = new Map();
  function day(S, ds) {
    const key = [ds, S.loc.lat, S.loc.lon, S.loc.tz, S.method, S.madhhab, JSON.stringify(S.adj)].join('|');
    if (memo.has(key)) return memo.get(key);
    const a = raw(S, ds), y = raw(S, addDays(ds, -1)), n = raw(S, addDays(ds, 1));
    let o = null;
    if (a && y && n) {
      o = Object.assign({}, a, { date: ds });
      o.asr = S.madhhab === 'shafai' ? a.asrShafai : a.asrHanafi;
      o.zuhar = a.noon; o.ishaa = a.isha;
      o.quarter = floor(a.sunrise + (a.sunset - a.sunrise) / 4);
      o.lastthird = ceil(a.fajr - (a.fajr - y.maghrib) / 3);
      o.nextFajr = n.fajr;
    }
    if (memo.size > 800) memo.clear();
    memo.set(key, o);
    return o;
  }
  function endOf(S, ds, p) {
    const d = day(S, ds); if (!d) return null;
    return { fajr: d.sunrise, zuhar: d.asr, asr: d.maghrib, maghrib: d.isha, ishaa: d.nextFajr }[p];
  }

  // ---- jamaat ----
  function ruleFor(S, ds, p) {
    const j = S.jamaat[p]; if (!j) return null;
    if (j.dates && j.dates[ds]) return j.dates[ds];
    if (p === 'zuhar' && dow(ds) === 5 && S.jamaat.jumuah) return S.jamaat.jumuah;
    let best = null;
    (j.rules || []).forEach((r) => { if (r.from <= ds && (!best || r.from >= best.from)) best = r; });
    return best;
  }
  function ruleTime(S, ds, p, r) {
    if (!r) return null;
    if (r.type === 'offset') { const d = day(S, ds); return d ? d[p] + r.n * MIN : null; }
    // Ishaa ki jamaat aadhi raat ke baad ho to agle din mein
    const next = p === 'ishaa' && r.min < 720 ? 1440 : 0;
    return wall(ds, r.min + next, S.loc.tz);
  }
  const jamaat = (S, ds, p) => ruleTime(S, ds, p, ruleFor(S, ds, p));
  function setRule(S, p, rule, scope, ds) {
    const j = S.jamaat[p] || (S.jamaat[p] = { rules: [], dates: {} });
    if (scope === 'jumuah') { S.jamaat.jumuah = rule; return; }
    if (scope === 'date') { j.dates[ds] = rule; return; }
    delete j.dates[ds];
    j.rules = j.rules.filter((r) => r.from < ds);
    j.rules.push(Object.assign({ from: ds }, rule));
  }

  // ---- nafil ----
  function nafil(S, ds) {
    const d = day(S, ds); if (!d) return [];
    const at = (r) => d[r.b === 'maghrib' ? 'maghrib' : r.b] + r.n * MIN;
    const list = S.nafil.map((x) => ({ id: x.id, name: x.name, note: x.note, a: at(x.s), b: at(x.e), remind: x.remind }));
    list.push({ block: 1, name: 'Sunrise', note: 'No prayer at this time', a: d.sunrise, b: d.sunrise + 20 * MIN });
    list.push({ block: 1, name: 'Zawal', note: 'No prayer at this time', a: floor(d.zenith) - 10 * MIN, b: d.noon });
    list.push({ block: 1, name: 'Sunset', note: 'No nafl at this time', a: d.sunset - 20 * MIN, b: d.sunset });
    return list.sort((x, y) => x.a - y.a);
  }

  // ---- ginti ----
  const gintiFor = (S) => PRAYERS.filter((p) => S.ginti.ps.includes(p));
  function gintiAt(S, ds, p) {
    const d = day(S, ds), g = S.ginti; if (!d || !g.show || !g.on || !g.ps.includes(p)) return null;
    const a = g.anchor === 'jamaat' ? jamaat(S, ds, p) : d[p];
    return a ? a - g.min * MIN : null;
  }

  // ---- tahajjud: ds us Fajr ki tareekh hai jis se pehle uthna hai ----
  function tahajjudAt(S, ds) {
    const d = day(S, ds), t = S.tahajjud; if (!d) return null;
    if (t.kind === 'third') return d.lastthird;
    if (t.kind === 'fixed') return wall(t.min >= 720 ? addDays(ds, -1) : ds, t.min, S.loc.tz);
    return d.fajr - t.n * MIN;
  }

  // ---- wallpaper ke liye din ba din ke waqt ----
  function wallData(S, now, n) {
    const tz = S.loc.tz, first = addDays(dateOf(now, tz), -1), days = [];
    for (let i = 0; i < n; i++) {
      const ds = addDays(first, i), d = day(S, ds); if (!d) continue;
      days.push({ t: [d.saharEnd, d.sunrise, d.sunset], s: PRAYERS.map((p) => d[p]), j: PRAYERS.map((p) => jamaat(S, ds, p) || 0), n: PRAYERS.map((p) => (p === 'zuhar' && dow(ds) === 5 && S.jamaat.jumuah ? "Jumu'ah" : NAMES[p])) });
    }
    return { tz, city: S.loc.name, pos: S.wall.pos, home: S.wall.home, days };
  }

  // purane version ka data naye mein
  function adopt(o) {
    const d = defaults(), s = Object.assign(d, o, { ginti: Object.assign({}, d.ginti, o.ginti), alarms: Object.assign({}, d.alarms, o.alarms), tahajjud: Object.assign({}, d.tahajjud, o.tahajjud), wall: Object.assign({}, d.wall, o.wall) });
    if (o.ginti && o.ginti.show === undefined) s.ginti.show = true;
    delete s.ginti.p;
    // pehle ke version ke tayyar shuda naam English mein; jo naam khud likha ho woh waisa hi rehta hai
    const EN = { '2 Sunnat': '2 Sunnah', '2 Farz': '2 Fard', 'Namaaz ke baad ki duaen': 'Duas after prayer', 'Raat ka aakhri tihaayi hissa': 'Last third of the night', 'Tuloo ke 20 minute baad': '20 minutes after sunrise', 'Zawaal se pehle tak': 'Until just before zawal', 'Maghrib ke baad, Ishaa se pehle': 'After Maghrib, before Isha' };
    const fix = (l) => l.forEach((i) => { if (EN[i.name]) i.name = EN[i.name]; if (EN[i.note]) i.note = EN[i.note]; });
    fix(s.nafil); PRAYERS.forEach((p) => fix(s.tpl[p]));
    Object.keys(s.days).forEach((k) => PRAYERS.forEach((p) => { if (s.days[k][p]) fix(s.days[k][p].items); }));
    return s;
  }

  // ---- aane waale alarm: Android ko yehi list di jaati hai ----
  function agenda(S, now, days) {
    if (!S.loc) return [];
    const out = [], tz = S.loc.tz, add = (e) => { if (e.at > now) out.push(e); };
    const first = addDays(dateOf(now, tz), -1);
    for (let i = 0; i < days; i++) {
      const ds = addDays(first, i), d = day(S, ds); if (!d) continue;
      if (S.sahar > 0) add({ at: d.saharEnd - S.sahar * MIN, type: 'note', title: 'Sehri ends in ' + S.sahar + ' minutes', text: 'Ends at ' + clock(d.saharEnd, tz) });
      PRAYERS.forEach((p) => {
        if (!S.alarms[p]) return;
        const j = jamaat(S, ds, p); if (!j) return;
        const nm = p === 'zuhar' && dow(ds) === 5 && S.jamaat.jumuah ? 'Jumu\'ah' : NAMES[p];
        if (S.pre > 0) add({ at: j - S.pre * MIN, type: 'note', title: nm + ' jamaat in ' + S.pre + ' minutes', text: 'Jamaat ' + clock(j, tz) });
        add({ at: j, type: 'alarm', p, title: nm, text: clock(j, tz), mode: S.alarmMode, dur: S.alarmDur });
      });
      gintiFor(S).forEach((p) => { const g = gintiAt(S, ds, p); if (g) add({ at: g - 1000 - (S.ginti.remind ? S.ginti.rsec * 1000 : 0), onset: g, remind: S.ginti.remind ? S.ginti.rsec : 0, lang: S.ginti.rlang, type: 'ginti', count: S.ginti.count, gap: S.ginti.gap, route: S.ginti.route }); });
      const th = tahajjudAt(S, ds), T = S.tahajjud;
      if (th && T.on) add({ at: th, type: 'tahajjud', text: clock(th, tz), math: T.math, steps: T.steps, own: T.own, end: d.fajr });
      nafil(S, ds).forEach((n) => { if (n.remind) add({ at: n.a, type: 'note', title: n.name + ' time has started', text: clock(n.a, tz) + ' to ' + clock(n.b, tz) }); });
    }
    out.sort((a, b) => a.at - b.at);
    if (out.length) out.push({ at: out[out.length - 1].at + 1000, type: 'note', title: 'Open TimerTracker', text: 'Open the app once to set your next alarms.' });
    return out;
  }

  let seq = 0;
  const uid = () => Date.now().toString(36) + (seq++).toString(36);
  function defaults() {
    const it = (name, type, target) => ({ id: uid(), name, text: '', type, target });
    return {
      v: 1, ready: false, loc: null, madhhab: 'hanafi', method: 'auto', adj: {}, theme: 'auto',
      jamaat: { fajr: null, zuhar: null, asr: null, maghrib: null, ishaa: null, jumuah: null },
      alarms: { fajr: true, zuhar: true, asr: true, maghrib: true, ishaa: true }, alarmMode: 'sound', alarmDur: 40, pre: 0, sahar: 0,
      wall: { pos: 2, home: 0 },
      tahajjud: { on: false, kind: 'fajr', n: 60, min: 270, math: 5, steps: 20, own: [] },
      ginti: { show: false, on: true, ps: ['fajr', 'maghrib'], remind: true, rsec: 18, rlang: 'en', min: 10, anchor: 'start', gap: 5, count: 27, route: 'any' },
      nafil: [
        { id: 'tahajjud', name: 'Tahajjud', note: 'Last third of the night', s: { b: 'lastthird', n: 0 }, e: { b: 'fajr', n: 0 }, remind: false },
        { id: 'ishraq', name: 'Ishraq', note: '20 minutes after sunrise', s: { b: 'sunrise', n: 20 }, e: { b: 'quarter', n: 0 }, remind: false },
        { id: 'chasht', name: 'Chasht', note: 'Until just before zawal', s: { b: 'quarter', n: 0 }, e: { b: 'noon', n: -12 }, remind: false },
        { id: 'awwabeen', name: 'Awwabeen', note: 'After Maghrib, before Isha', s: { b: 'maghrib', n: 10 }, e: { b: 'isha', n: 0 }, remind: false }
      ],
      tpl: {
        fajr: [it('Astaghfar', 'count', 27), it('2 Sunnah', 'tick', 1), it('Subhanallahi wabihamdihi subhanal azeem astaghfirullah', 'count', 111), it('2 Fard', 'tick', 1), it('Duas after prayer', 'read', 1), it('Ya Azeezu Ya Allaah', 'count', 111), it('Durood Sharif', 'count', 111), it('Subhanallaahi wabihamdihi subhanalaahil azeem', 'count', 111)],
        zuhar: [], asr: [], maghrib: [], ishaa: []
      },
      days: {}
    };
  }

  // ---- sections: din ki apni copy banti hai, is liye purana record kabhi nahi badalta ----
  function section(S, ds, p, create) {
    const d = S.days[ds];
    if (d && d[p]) return d[p];
    const o = { items: JSON.parse(JSON.stringify(S.tpl[p])), c: {} };
    if (create) (S.days[ds] = d || {})[p] = o;
    return o;
  }
  function editItems(S, ds, p, always, fn) {
    fn(section(S, ds, p, true).items);
    if (always) fn(S.tpl[p]);
  }
  function progress(sec) { return { done: sec.items.filter((i) => (sec.c[i.id] || 0) >= i.target).length, all: sec.items.length }; }

  function dist(a, b) {
    const x = (b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), y = (b.lat - a.lat) * R;
    return Math.sqrt(x * x + y * y) * 6371;
  }
  function qibla(l) {
    const f = l.lat * R, k = 21.4225 * R, d = (39.8262 - l.lon) * R;
    return (Math.atan2(Math.sin(d), Math.cos(f) * Math.tan(k) - Math.sin(f) * Math.cos(d)) / R + 360) % 360;
  }

  const E = { PRAYERS, NAMES, METHODS, BASES, MIN, dateOf, minOf, addDays, dow, wall, clock, clockMin, ampm, day, endOf, ruleFor, ruleTime, jamaat, setRule, nafil, gintiFor, gintiAt, tahajjudAt, wallData, adopt, agenda, defaults, section, editItems, progress, uid, dist, qibla, autoMethod };
  root.Engine = E;
  if (typeof module !== 'undefined') module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
