// node tests/engine.test.js
const E = require('../app/src/main/assets/www/engine.js'), assert = require('assert');
const I = 'Asia/Kolkata', S = E.defaults();
S.loc = { name: 'Mumbai', lat: 19.076, lon: 72.8777, tz: I };
const ds = '2026-12-27', c = (t, tz) => E.clock(t, tz || I);
const d = E.day(S, ds);
const show = {}; Object.keys(d).forEach((k) => { if (typeof d[k] === 'number') show[k] = c(d[k]); });
console.log('Mumbai', show);
const seq = [d.lastthird, d.fajr, d.sunrise, d.quarter, d.noon, d.asrShafai, d.asrHanafi, d.maghrib, d.isha, d.nextFajr];
for (let i = 1; i < seq.length; i++) assert(seq[i] > seq[i - 1], 'tarteeb ' + i);

// Hanafi aor Shafai: sirf Asr badalta hai
const Sh = Object.assign({}, S, { madhhab: 'shafai' }), h = E.day(Sh, ds);
assert.equal(h.asr, d.asrShafai); assert.equal(d.asr, d.asrHanafi); assert.equal(h.maghrib, d.maghrib);

// ginti: Maghrib ke shuru waqt se 10 minute pehle
assert.equal(E.gintiAt(S, ds, 'fajr'), null); // naye install mein feature band
S.ginti.show = Sh.ginti.show = true;
assert.equal(E.gintiAt(S, ds, 'maghrib'), d.maghrib - 600000); assert.equal(E.gintiAt(Sh, ds, 'fajr'), h.fajr - 600000); assert.equal(E.gintiAt(S, ds, 'asr'), null);
const old1 = E.adopt({ v: 1, ginti: { on: true, p: 'maghrib', min: 7, count: 27 } }); // 1.0.3 ka data
assert(old1.ginti.show && old1.ginti.min === 7 && old1.ginti.ps.join() === 'fajr,maghrib' && !old1.tahajjud.on);
assert.equal(E.adopt({ ginti: { show: false } }).ginti.show, false);

// tahajjud: teeno tareeqe
const T = (o) => E.tahajjudAt(Object.assign({}, S, { tahajjud: Object.assign({}, S.tahajjud, o) }), ds);
assert.equal(T({ kind: 'fajr', n: 60 }), d.fajr - 3600000); assert.equal(T({ kind: 'third' }), d.lastthird); assert.equal(c(T({ kind: 'fixed', min: 240 })), '4:00'); assert.equal(E.dateOf(T({ kind: 'fixed', min: 1410 }), I), '2026-12-26');

// jamaat: sirf aaj, phir hamesha, phir Jumu'ah
const w = (m) => E.wall(ds, m, I);
E.setRule(S, 'asr', { type: 'fixed', min: 1020 }, 'always', ds);
assert.equal(E.jamaat(S, ds, 'asr'), w(1020)); assert.equal(E.jamaat(S, '2026-12-26', 'asr'), null);
E.setRule(S, 'asr', { type: 'fixed', min: 1035 }, 'date', ds);
assert.equal(E.jamaat(S, ds, 'asr'), w(1035)); assert.equal(c(E.jamaat(S, '2026-12-28', 'asr')), '5:00');
E.setRule(S, 'asr', { type: 'fixed', min: 1030 }, 'always', '2027-01-05');
assert.equal(c(E.jamaat(S, '2027-01-04', 'asr')), '5:00'); assert.equal(c(E.jamaat(S, '2027-01-05', 'asr')), '5:10');
E.setRule(S, 'zuhar', { type: 'fixed', min: 810 }, 'always', ds); E.setRule(S, 'zuhar', { type: 'fixed', min: 800 }, 'jumuah');
assert.equal(c(E.jamaat(S, '2027-01-01', 'zuhar')), '1:20'); assert.equal(c(E.jamaat(S, '2027-01-02', 'zuhar')), '1:30');
E.setRule(S, 'maghrib', { type: 'offset', n: 4 }, 'always', ds); assert.equal(E.jamaat(S, ds, 'maghrib'), d.maghrib + 240000);

// ginti jamaat se: 17:00 -> 16:50, 17:15 -> 17:05
S.ginti.anchor = 'jamaat'; S.ginti.ps = ['asr']; assert.equal(c(E.gintiAt(S, ds, 'asr')), '5:05'); assert.equal(c(E.gintiAt(S, '2026-12-28', 'asr')), '4:50'); S.ginti.ps = ['fajr', 'maghrib']; S.ginti.anchor = 'start';

// agenda: har din ek hi ginti, har jamaat ka ek hi alarm
S.tahajjud.on = true; const now = w(240), ag = E.agenda(S, now, 91), by = {};
ag.forEach((e) => { assert(e.at > now); if (e.type !== 'note') { const k = E.dateOf(e.at, I) + e.type + (e.p || '') + (e.type === 'ginti' ? E.minOf(e.at, I) < 720 : ''); assert(!by[k], 'do baar ' + k); by[k] = 1; } });
assert.equal(ag.filter((e) => e.type === 'ginti').length, 180); assert.equal(ag.filter((e) => e.type === 'tahajjud').length, 90); { const g = ag.find((e) => e.type === 'ginti'); assert.equal(g.onset - g.at, 19000); assert.equal(g.remind, 18); }
{ const o = E.adopt({ nafil: [{ id: 'ishraq', name: 'Ishraq', note: 'Tuloo ke 20 minute baad' }], tpl: { fajr: [{ name: '2 Sunnat' }, { name: 'Mera apna naam' }], zuhar: [], asr: [], maghrib: [], ishaa: [] } }); assert.equal(o.nafil[0].note, '20 minutes after sunrise'); assert.equal(o.tpl.fajr[0].name + o.tpl.fajr[1].name, '2 SunnahMera apna naam'); }
console.log('agenda', ag.length, 'KB', Math.round(JSON.stringify(ag).length / 1024));

// purana record nahi badalta
const sec = E.section(S, ds, 'fajr', true); sec.c[sec.items[0].id] = 27; const old = JSON.stringify(S.days[ds]);
E.editItems(S, '2026-12-28', 'fajr', true, (l) => { l[0].target = 33; }); assert.equal(JSON.stringify(S.days[ds]), old);
assert.equal(E.section(S, '2026-12-29', 'fajr').items[0].target, 33);
E.editItems(S, '2026-12-28', 'fajr', false, (l) => { l[0].target = 40; }); assert.equal(E.section(S, '2026-12-29', 'fajr').items[0].target, 33);

// alag sheher, saara saal, hisaab kabhi toote nahi
[['Madinah', 24.4672, 39.6111, 'Asia/Riyadh'], ['London', 51.5074, -0.1278, 'Europe/London'], ['New York', 40.7128, -74.006, 'America/New_York'], ['Jakarta', -6.2088, 106.8456, 'Asia/Jakarta']].forEach(([n, lat, lon, tz]) => {
  const T = E.defaults(); T.loc = { lat, lon, tz };
  for (let i = 0; i < 366; i++) {
    const D = E.addDays('2026-01-01', i), x = E.day(T, D), q = [x.lastthird, x.fajr, x.sunrise, x.noon, x.asrShafai, x.asrHanafi, x.maghrib, x.isha];
    q.forEach((v, k) => { assert(!isNaN(v), n + D + k); if (k) assert(v > q[k - 1], n + ' ' + D + ' ' + k); });
    if (E.dateOf(x.noon, tz) !== D) throw new Error('tareekh ' + n + D);
  }
  const x = E.day(T, ds); console.log(n, E.autoMethod(tz), ['fajr', 'sunrise', 'noon', 'asrShafai', 'asrHanafi', 'maghrib', 'isha'].map((k) => c(x[k], tz)).join(' '));
});
console.log('Qibla Mumbai', E.qibla(S.loc).toFixed(1)); console.log('SAB THEEK');
