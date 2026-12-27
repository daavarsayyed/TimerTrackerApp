/* Aasmaan ka manzar: waqt ke saath rang, sooraj aor chaand apni jagah badalte hain. */
window.Scene = (function () {
  const SKY = {
    night: ['#070D22', '#14214A', '#33457F', '#0A1129', '#050917'],
    fajr: ['#101C45', '#4A4A86', '#E39A84', '#1B2350', '#0B1230'],
    morning: ['#1B5588', '#4C93C4', '#CFE3E6', '#1D4C6C', '#0F3049'],
    zuhar: ['#154C84', '#3E86BE', '#B9DBE6', '#1A4A6E', '#0C2E4A'],
    asr: ['#5E2917', '#B05A27', '#F2B768', '#6B2F16', '#3B180C'],
    maghrib: ['#231847', '#852D59', '#F48C5C', '#3C1A44', '#1C0D2B']
  };
  SKY.ishaa = SKY.night;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const STARS = Array.from({ length: 70 }, () => [rnd() * 800, rnd() * 230, rnd() * 1.3 + 0.4, rnd() * 0.7 + 0.25]);
  const dome = (x, y, r) => `M${x - r} ${y}C${x - r * 1.18} ${y - r * 0.75} ${x - r * 0.42} ${y - r * 1.12} ${x} ${y - r * 1.62}C${x + r * 0.42} ${y - r * 1.12} ${x + r * 1.18} ${y - r * 0.75} ${x + r} ${y}Z`;
  const minar = (x, y, h, w) => `M${x - w} ${y}V${y - h}H${x - w * 1.7}V${y - h - 5}H${x + w * 1.7}V${y - h}H${x + w}V${y}ZM${x - w * 0.8} ${y - h - 5}V${y - h - 20}L${x} ${y - h - 38}L${x + w * 0.8} ${y - h - 20}V${y - h - 5}Z`;
  function svg(phase, frac, id) {
    const c = SKY[phase] || SKY.night, dark = phase === 'night' || phase === 'ishaa' || phase === 'fajr';
    const stars = dark || phase === 'maghrib' ? STARS.map((s) => `<circle cx="${s[0].toFixed(0)}" cy="${s[1].toFixed(0)}" r="${s[2].toFixed(1)}" opacity="${(s[3] * (phase === 'maghrib' ? 0.4 : 1)).toFixed(2)}"/>`).join('') : '';
    const f = Math.max(0, Math.min(1, frac)), x = 436 + 150 * f, y = frac > 1 ? 332 : 262 - Math.sin(Math.PI * f) * 170;
    const orb = phase === 'night' || phase === 'ishaa' || phase === 'fajr'
      ? `<g class="moon" transform="translate(548 96)"><circle r="60" fill="#fff" opacity=".05"/><path d="M8 -26A27 27 0 1 0 24 14A21 21 0 1 1 8 -26Z" fill="#FBEFD2"/></g>`
      : `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="96" fill="url(#g${id})"/><circle r="21" fill="#FFF6DC"/></g>`;
    return `<svg class="scene" viewBox="0 0 800 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="s${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>
<radialGradient id="g${id}"><stop offset="0" stop-color="#FFF3CF" stop-opacity=".75"/><stop offset="1" stop-color="#FFF3CF" stop-opacity="0"/></radialGradient></defs>
<rect width="800" height="360" fill="url(#s${id})"/><g fill="#fff">${stars}</g>${orb}
<path d="M0 300C120 262 210 290 320 276S560 250 660 272S760 268 800 258V360H0Z" fill="${c[3]}" opacity=".5"/>
<g fill="${c[3]}" transform="translate(112 66) scale(.8)"><path d="M300 330V292H500V330Z"/><path d="${dome(400, 293, 36)}"/><path d="${dome(336, 293, 19)}"/><path d="${dome(464, 293, 19)}"/><path d="${minar(282, 330, 84, 6)}"/><path d="${minar(518, 330, 84, 6)}"/><path d="M399 236V221H401V236Z"/></g>
<path d="M0 326C140 300 260 330 400 318S660 306 800 328V360H0Z" fill="${c[4]}"/></svg>`;
  }
  return { svg, SKY };
})();
