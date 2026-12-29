/* 3D manzar: teen parten (aasmaan, pahaad, masjid) jo device hilaane par alag alag raftaar se sarakti hain. */
window.Scene = (function () {
  // sky x4, far, near, stone light, stone mid, stone dark, water top, water bottom, light glow
  const K = {
    night: ['#050A1C', '#0F1B42', '#263A78', '#4A5FA3', '#24356B', '#121D44', '#8EA2DA', '#46599A', '#161F48', '#1A2959', '#060B1E', '#FFD58A'],
    fajr: ['#0E1840', '#3A3E7C', '#A4708F', '#F0B08F', '#5A5688', '#2C2D60', '#E9C3C4', '#8D7AA6', '#2C2A5C', '#6C5479', '#151A3F', '#FFD9A0'],
    morning: ['#14497C', '#3B86BC', '#8FC3DF', '#E4EFE9', '#7FAFC9', '#3F7898', '#FFFFFF', '#C4DAE6', '#5F8CA9', '#7FB4CD', '#1B4F70', '#FFF3CF'],
    zuhar: ['#0F3F74', '#2F7BB8', '#7DBADD', '#D6EAF0', '#76A9C8', '#38719A', '#FFFFFF', '#C2D8E6', '#5786A8', '#71ABCB', '#154767', '#FFF6DC'],
    asr: ['#4B1F12', '#A34E20', '#E08F42', '#FBD08A', '#B5662F', '#6E3015', '#FFE6BC', '#D9924F', '#6A2C13', '#C87A3A', '#3D170A', '#FFE9B5'],
    maghrib: ['#1B143C', '#6E2657', '#D65C57', '#FFB07A', '#7A2F5E', '#3D1842', '#FFC4A2', '#B2577A', '#3A163F', '#A04664', '#1C0C2A', '#FFD08A']
  };
  K.ishaa = K.night;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const STARS = Array.from({ length: 90 }, () => [rnd() * 800, rnd() * 240, rnd() * 1.3 + 0.35, rnd() * 0.75 + 0.25]);
  const dome = (x, y, r) => `M${x - r} ${y}C${x - r * 1.2} ${y - r * 0.78} ${x - r * 0.44} ${y - r * 1.14} ${x} ${y - r * 1.66}C${x + r * 0.44} ${y - r * 1.14} ${x + r * 1.2} ${y - r * 0.78} ${x + r} ${y}Z`;
  const arch = (x, y, w, h) => `M${x - w} ${y}V${y - h * 0.55}C${x - w} ${y - h * 0.85} ${x - w * 0.3} ${y - h * 0.92} ${x} ${y - h}C${x + w * 0.3} ${y - h * 0.92} ${x + w} ${y - h * 0.85} ${x + w} ${y - h * 0.55}V${y}Z`;

  function mosque(id, c, lit) {
    const D = (x, y, r) => `<ellipse cx="${x}" cy="${y + 3}" rx="${r * 1.02}" ry="${r * 0.2}" fill="${c[8]}"/><path d="${dome(x, y, r)}" fill="url(#d${id})"/><path d="${dome(x, y, r)}" fill="url(#e${id})"/><path d="M${x} ${y - r * 1.6}V${y - r * 1.6 - r * 0.42}" stroke="#F0C46F" stroke-width="${Math.max(1.4, r * 0.06)}"/><circle cx="${x}" cy="${y - r * 1.66 - r * 0.16}" r="${Math.max(1.6, r * 0.085)}" fill="#FFE3A3"/>`;
    const M = (x, y, h, w) => `<path d="M${x - w} ${y}L${x - w * 0.82} ${y - h}H${x + w * 0.82}L${x + w} ${y}Z" fill="url(#m${id})"/><path d="M${x - w * 0.7} ${y - h}L${x - w * 0.62} ${y - h - 22}H${x + w * 0.62}L${x + w * 0.7} ${y - h}Z" fill="url(#m${id})"/>
      <path d="M${x - w * 1.55} ${y - h - 3}Q${x} ${y - h + 5} ${x + w * 1.55} ${y - h - 3}V${y - h + 2}Q${x} ${y - h + 11} ${x - w * 1.55} ${y - h + 2}Z" fill="url(#m${id})"/><ellipse cx="${x}" cy="${y - h - 3}" rx="${w * 1.55}" ry="2.6" fill="${c[6]}" opacity=".75"/>
      <path d="M${x - w * 1.35} ${y - h * 0.52}Q${x} ${y - h * 0.52 + 7} ${x + w * 1.35} ${y - h * 0.52}V${y - h * 0.52 + 4}Q${x} ${y - h * 0.52 + 12} ${x - w * 1.35} ${y - h * 0.52 + 4}Z" fill="url(#m${id})"/>
      <path d="${dome(x, y - h - 21, w * 0.82)}" fill="url(#d${id})"/><path d="M${x} ${y - h - 21 - w * 1.3}v-9" stroke="#F0C46F" stroke-width="1.500"/>`;
    const A = (x, y, w, h) => `<path d="${arch(x, y, w + 1.6, h + 2.4)}" fill="${c[6]}" opacity=".55"/><path d="${arch(x, y, w, h)}" fill="${lit ? `url(#w${id})` : c[8]}"/>`;
    return `${M(268, 318, 120, 8)}${M(532, 318, 120, 8)}
      <path d="M306 318V270H494V318Z" fill="url(#h${id})"/><path d="M494 318V270L512 264V314Z" fill="${c[8]}"/><path d="M306 270L322 264H512L494 270Z" fill="${c[6]}"/>
      <path d="M352 270V252H448V270Z" fill="url(#h${id})"/><path d="M352 252L360 248H456L448 252Z" fill="${c[6]}"/><path d="M448 270V252L456 248V267Z" fill="${c[8]}"/>
      ${D(329, 266, 16)}${D(471, 266, 16)}${D(400, 251, 38)}
      ${A(400, 318, 14, 38)}${A(364, 318, 8, 26)}${A(436, 318, 8, 26)}${A(334, 318, 7, 23)}${A(466, 318, 7, 23)}
      ${M(238, 320, 84, 6)}${M(562, 320, 84, 6)}`;
  }

  function svg(phase, frac, id) {
    const c = K[phase] || K.night, dark = phase === 'night' || phase === 'ishaa' || phase === 'fajr', lit = dark || phase === 'maghrib';
    const f = Math.max(0, Math.min(1, frac)), x = 436 + 150 * f, y = frac > 1 ? 340 : 262 - Math.sin(Math.PI * f) * 170;
    const box = (d, z) => `<svg class="ly" data-d="${d}" viewBox="0 0 800 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style="position:absolute;left:-16px;top:-16px;width:calc(100% + 32px);height:calc(100% + 32px);transform:translate3d(calc(var(--px,0)*${d}px),calc(var(--py,0)*${d * 0.6}px),0);will-change:transform;overflow:visible">${z}</svg>`;
    const lg = (n, a, v) => `<linearGradient id="${n}${id}" ${v ? 'x1="0" y1="0" x2="0" y2="1"' : ''}>${a.map((s) => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] !== undefined ? ` stop-opacity="${s[2]}"` : ''}/>`).join('')}</linearGradient>`;
    const rg = (n, at, a) => `<radialGradient id="${n}${id}" ${at}>${a.map((s) => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] !== undefined ? ` stop-opacity="${s[2]}"` : ''}/>`).join('')}</radialGradient>`;
    const stars = lit ? `<g fill="#fff">${STARS.map((s) => `<circle cx="${s[0].toFixed(0)}" cy="${s[1].toFixed(0)}" r="${s[2].toFixed(1)}" opacity="${(s[3] * (phase === 'maghrib' ? 0.35 : 1)).toFixed(2)}"/>`).join('')}</g>` : '';
    const orb = dark
      ? `<g class="moon" transform="translate(556 92)"><circle r="92" fill="url(#g${id})" opacity=".55"/><circle r="25" fill="url(#o${id})"/><g fill="#C9B98C" opacity=".38"><circle cx="-7" cy="-6" r="5"/><circle cx="8" cy="4" r="6.500"/><circle cx="-5" cy="11" r="3.500"/><circle cx="6" cy="-12" r="3"/></g><circle r="25" fill="url(#q${id})"/></g>`
      : `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="120" fill="url(#g${id})"/><circle r="24" fill="url(#o${id})"/></g>`;
    const cloud = (cx, cy, s, o) => `<g transform="translate(${cx} ${cy}) scale(${s})" opacity="${o}"><ellipse cx="0" cy="0" rx="70" ry="13" fill="url(#c${id})"/><ellipse cx="-22" cy="-9" rx="34" ry="17" fill="url(#c${id})"/><ellipse cx="18" cy="-13" rx="40" ry="22" fill="url(#c${id})"/></g>`;
    const co = dark ? 0.16 : 0.5, L = c[11];
    return `<div class="scene" aria-hidden="true">
    ${box(5, `<defs>${lg('s', [[0, c[0]], [0.4, c[1]], [0.75, c[2]], [1, c[3]]], 1)}${rg('g', '', [[0, L, 0.8], [0.3, L, 0.28], [1, L, 0]])}${rg('o', 'cx=".36" cy=".32" r=".75"', dark ? [[0, '#FFFDF3'], [0.6, '#F3E4BC'], [1, '#B79F6B']] : [[0, '#FFFFFF'], [0.55, '#FFF0C2'], [1, '#FFC861']])}${rg('q', 'cx=".3" cy=".3" r=".85"', [[0.5, '#0A1130', 0], [1, '#0A1130', 0.62]])}${rg('c', '', [[0, '#FFFFFF', 0.9], [0.6, '#FFFFFF', 0.4], [1, '#FFFFFF', 0]])}</defs><rect width="800" height="360" fill="url(#s${id})"/>${stars}${orb}${cloud(300, 128, 1.1, co)}${cloud(640, 168, 0.8, co * 0.8)}${cloud(200, 196, 0.7, co * 0.7)}`)}
    ${box(10, `<defs>${lg('a', [[0, c[3], 0.9], [0.5, c[4]], [1, c[4]]], 1)}${lg('b', [[0, c[4]], [0.6, c[5]], [1, c[5]]], 1)}</defs><path d="M0 296L70 254L128 276L214 226L282 268L350 240L430 272L520 218L600 262L668 236L740 268L800 246V360H0Z" fill="url(#a${id})" opacity=".55"/><path d="M0 312C90 276 170 296 250 288S400 296 480 288S650 272 800 300V360H0Z" fill="url(#b${id})" opacity=".85"/>`)}
    ${box(18, `<defs>${lg('h', [[0, c[6]], [0.55, c[7]], [1, c[8]]])}${lg('m', [[0, c[7]], [0.3, c[6]], [0.65, c[7]], [1, c[8]]])}${rg('d', 'cx=".34" cy=".36" r=".78"', [[0, c[6]], [0.5, c[7]], [1, c[8]]])}${rg('e', 'cx=".32" cy=".34" r=".26"', [[0, '#FFFFFF', 0.75], [1, '#FFFFFF', 0]])}${lg('w', [[0, '#FFF1C4'], [0.6, '#FFC765'], [1, '#E8923A']], 1)}${lg('p', [[0, c[9]], [1, c[10]]], 1)}${lg('r', [[0, c[10], 0], [1, c[10], 0.96]], 1)}</defs>
      <rect x="-900" y="318" width="2600" height="46" fill="url(#p${id})"/><g transform="translate(0 ${318 * 1.5 + 0.5}) scale(1 -.5)" opacity=".42">${mosque(id, c, lit)}</g><rect x="-900" y="318" width="2600" height="46" fill="url(#r${id})"/>
      <ellipse cx="400" cy="321" rx="196" ry="5" fill="${c[10]}" opacity=".7"/>${lit ? `<ellipse cx="400" cy="300" rx="170" ry="52" fill="url(#g${id})" opacity=".4"/>` : ''}${mosque(id, c, lit)}
      <g stroke="#fff" stroke-linecap="round" opacity=".22"><path d="M300 336H372M430 342H520M250 349H330M388 352H452"/></g>`).replace("class=\"ly\"", 'class="ly" ').replace('<defs>', `<defs>${rg('g', '', [[0, L, 0.8], [0.3, L, 0.28], [1, L, 0]]).replace(`id="g${id}"`, `id="gg${id}"`)}`).replace(`fill="url(#g${id})" opacity=".4"`, `fill="url(#gg${id})" opacity=".4"`)}
    </div>`;
  }

  // device hilaane ya ungli chalaane par gehraai
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let tx = 0, ty = 0, x = 0, y = 0, on = false, b0 = null;
    const st = document.documentElement.style;
    const go = () => { x += (tx - x) * 0.12; y += (ty - y) * 0.12; st.setProperty('--px', x.toFixed(3)); st.setProperty('--py', y.toFixed(3)); if (Math.abs(tx - x) + Math.abs(ty - y) > 0.004) requestAnimationFrame(go); else on = false; };
    const set = (a, b) => { tx = Math.max(-1, Math.min(1, a)); ty = Math.max(-1, Math.min(1, b)); if (!on && !document.hidden) { on = true; requestAnimationFrame(go); } };
    window.onTilt = (a, b) => { if (b0 === null) b0 = b; b0 += (b - b0) * 0.01; set(a / 22, (b - b0) / 22); };
    addEventListener('pointermove', (e) => { if (!window.TILT) set((e.clientX / innerWidth - 0.5) * -1.4, (e.clientY / innerHeight - 0.5) * -1.4); }, { passive: true });
  }
  return { svg, K };
})();
