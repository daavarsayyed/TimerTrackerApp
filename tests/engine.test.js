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
assert.equal(E.gintiAt(S, ds), d.maghrib - 600000); assert.equal(E.gintiAt(Sh, ds), h.maghrib - 600000);
const old1 = Object.assign({}, S, { ginti: Object.assign({}, S.ginti) }); delete old1.ginti.p; assert.equal(E.gintiAt(old1, ds), d.maghrib - 600000); // pehle version ka data
S.ginti.p = 'asr'; assert.equal(E.gintiAt(S, ds), d.asr - 600000);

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
S.ginti.anchor = 'jamaat'; assert.equal(c(E.gintiAt(S, ds)), '5:05'); assert.equal(c(E.gintiAt(S, '2026-12-28')), '4:50'); S.ginti.anchor = 'start';

// agenda: har din ek hi ginti, har jamaat ka ek hi alarm
const now = w(300), ag = E.agenda(S, now, 91), by = {};
ag.forEach((e) => { assert(e.at > now); if (e.type !== 'note') { const k = E.dateOf(e.at, I) + e.type + (e.p || ''); assert(!by[k], 'do baar ' + k); by[k] = 1; } });
assert.equal(ag.filter((e) => e.type === 'ginti').length, 90); console.log('agenda', ag.length, 'KB', Math.round(JSON.stringify(ag).length / 1024));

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
