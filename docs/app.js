'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nice = y => y.replace('-', '–');
const one = v => v.toFixed(1);
const num = v => v.toLocaleString('en-US');
const tip = $('tip');

function showTip(e, title, lines) {
  tip.innerHTML = `<b>${esc(title)}</b>${lines.map(esc).join('<br>')}`;
  tip.style.visibility = 'visible';
  const r = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, e.clientX - r.width / 2)) + 'px';
  tip.style.top = (e.clientY - r.height - 16 < 8 ? e.clientY + 22 : e.clientY - r.height - 16) + 'px';
}
const hideTip = () => { tip.style.visibility = 'hidden'; };
addEventListener('scroll', hideTip, { passive: true });

// Every chart redraws when its width changes.
const charts = new Map();
const watcher = new ResizeObserver(list => list.forEach(x => {
  const c = charts.get(x.target), w = Math.round(x.contentRect.width);
  if (c && w && c.w !== w) { c.w = w; c.draw(w); }
}));
function chart(id, draw) { const el = $(id); charts.set(el, { w: 0, draw: w => draw(el, w) }); watcher.observe(el); }
function redraw(id) { const c = charts.get($(id)); if (c && c.w) c.draw(c.w); }

/* Line chart over school years. series: {name, color, values, label?, dash?, hidden?:[bool]} */
function lines(el, w, { years, covid, series, height = 320, mark, right = 128 }) {
  const small = w < 520, L = 30, R = small ? 12 : right, T = 26, B = 30, H = height;
  const top = Math.max(1, ...series.flatMap(s => s.values.filter(v => v != null))) * 1.1;
  const step = [0.5, 1, 2, 5, 10].find(s => top / s <= 5) || 20;
  const x = i => L + i * (w - L - R) / (years.length - 1), y = v => H - B - v / top * (H - T - B);
  let o = '';
  for (let v = 0; v <= top; v += step) o += `<line x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--rule)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  const c = years.map((yr, i) => covid.includes(yr) ? i : -1).filter(i => i >= 0);
  if (c.length) {
    const a = x(c[0] - .45), b = x(c[c.length - 1] + .45);
    o += `<rect x="${a}" y="${T}" width="${b - a}" height="${H - T - B}" fill="var(--none)"/><text x="${(a + b) / 2}" y="${T + 16}" text-anchor="middle">Covid</text>`;
  }
  if (mark) { const i = years.indexOf(mark.year); o += `<line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" stroke="var(--ink)"/><text x="${x(i)}" y="${T - 10}" text-anchor="middle" class="lab">${mark.text}</text>`; }
  const every = Math.ceil(years.length / Math.max(2, Math.floor((w - L - R) / 58)));
  years.forEach((yr, i) => { if ((years.length - 1 - i) % every === 0) o += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${yr.slice(2).replace('-', '–')}</text>`; });
  for (const s of series) {
    let d = '', pen = false;
    s.values.forEach((v, i) => { if (v == null || covid.includes(years[i])) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i)} ${y(v)}`; pen = true; });
    o += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.thin ? 1.5 : 2.5}" stroke-linejoin="round"/>`;
    s.values.forEach((v, i) => {
      if (covid.includes(years[i])) return;
      if (v != null && !s.thin) o += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${s.color}" stroke="var(--bg)" stroke-width="1.5"/>`;
      if (s.hidden && s.hidden[i]) o += `<circle cx="${x(i)}" cy="${y(0)}" r="4" fill="var(--bg)" stroke="${s.color}" stroke-width="2"/>`;
    });
  }
  if (!small) {   // name each line at its right end, pushed apart so names never overlap
    const ends = series.map(s => ({ s, i: s.values.findLastIndex(v => v != null) })).filter(e => e.i >= 0).map(e => ({ ...e, y: y(e.s.values[e.i]) })).sort((a, b) => a.y - b.y);
    ends.forEach((e, k) => { if (k && e.y - ends[k - 1].y < 18) e.y = ends[k - 1].y + 18; });
    ends.forEach(e => { o += `<text x="${w - R + 10}" y="${e.y + 4}" class="lab">${esc(e.s.name)}</text>`; });
  }
  o += `<line id="${el.id}-x" y1="${T}" y2="${H - B}" stroke="var(--mute)" visibility="hidden"/><rect x="${L - 10}" y="0" width="${w - L - R + 20}" height="${H}" fill="transparent"/>`;
  el.setAttribute('viewBox', `0 0 ${w} ${H}`); el.style.height = H + 'px'; el.innerHTML = o;
  let key = el.nextElementSibling;
  if (!key || !key.classList.contains('auto')) { key = document.createElement('ul'); key.className = 'key auto'; el.after(key); }
  key.innerHTML = small ? series.map(s => `<li><i class="dot" style="background:${s.color}"></i>${esc(s.name)}</li>`).join('') : '';
  const cross = $(el.id + '-x');
  el.onpointermove = el.onpointerdown = e => {
    const i = Math.max(0, Math.min(years.length - 1, Math.round((e.clientX - el.getBoundingClientRect().left - L) / ((w - L - R) / (years.length - 1)))));
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    showTip(e, nice(years[i]), covid.includes(years[i]) ? ['Covid year, not comparable'] : series.map(s => `${s.name}: ${s.values[i] != null ? s.values[i].toFixed(1) : s.hidden && s.hidden[i] ? 'under 5 incidents' : 'no data'}`));
  };
  el.onpointerleave = () => { hideTip(); cross.setAttribute('visibility', 'hidden'); };
}

function start(D, geo) {
  const last = D.years.length - 1, compare = D.years.indexOf('2018-19'), recent = D.years.slice(D.years.indexOf('2016-17'));
  const names = Object.keys(D.districts).sort((a, b) => D.districts[a].name.localeCompare(D.districts[b].name));
  const byYear = (rows, test) => recent.map(y => { const r = rows.find(r => r.school_year === y && test(r)); return r ? +r.rate : null; });
  const S = { name: 'Waterbury School District', year: last, mode: 'rate', shops: false };

  /* ---------- Opening chart ---------- */
  const pov = g => byYear(D.poverty, r => r.poverty_group === g);
  const [hi, mid, lo] = ['Highest poverty', 'Middle', 'Lowest poverty'].map(pov);
  chart('hero', (el, w) => lines(el, w, { years: recent, covid: D.covid, height: w < 520 ? 290 : 370, series: [
    { name: 'Highest poverty', color: 'var(--hi)', values: hi }, { name: 'Middle', color: 'var(--mid)', values: mid }, { name: 'Lowest poverty', color: 'var(--lo)', values: lo }] }));
  const end = recent.length - 1, gap = D.model.poverty_gap_ratio;
  $('figs').innerHTML = `<div style="--c:var(--hi)"><b>${one(hi[end])}</b>per 100 students in the highest-poverty districts, up from ${one(hi[0])} in 2016–17</div>
    <div style="--c:var(--lo)"><b>${one(lo[end])}</b>per 100 in the lowest-poverty districts, down from ${one(lo[0])}</div>
    <div class="wide" style="--c:var(--ink)"><b>${one(gap['2025-26'][0])}×</b>the gap in 2025–26. The likely range is ${one(gap['2025-26'][1])}× to ${one(gap['2025-26'][2])}×.</div>`;
  const pr = g => D.poverty.find(r => r.poverty_group === g && r.school_year === '2025-26');
  $('heroNote').textContent = `${D.model.districts} districts split into thirds by child poverty. Highest: ${pr('Highest poverty').districts} districts, ${pr('Highest poverty').poverty_from}% to ${pr('Highest poverty').poverty_to}% of children in poverty. Lowest: ${pr('Lowest poverty').districts} districts, ${pr('Lowest poverty').poverty_from}% to ${pr('Lowest poverty').poverty_to}%.`;
  $('nBal').textContent = D.model.districts;

  /* ---------- Map ---------- */
  const R = [[0, 1, '--r0', 'Under 1'], [1, 2, '--r1', '1 to 2'], [2, 3, '--r2', '2 to 3'], [3, 5, '--r3', '3 to 5'], [5, 8, '--r4', '5 to 8'], [8, 1e9, '--r5', '8 or more']];
  const C = [[-1e9, -1.5, '--d0', 'Down 1.5 or more'], [-1.5, -.5, '--d1', 'Down 0.5 to 1.5'], [-.5, .5, '--d2', 'About the same'], [.5, 1.5, '--d3', 'Up 0.5 to 1.5'], [1.5, 1e9, '--d4', 'Up 1.5 or more']];
  const value = n => { const d = D.districts[n], v = d.rate[S.year]; if (!d.high) return null; return S.mode === 'rate' ? v : v == null || d.rate[compare] == null ? null : v - d.rate[compare]; };
  const isHidden = n => D.districts[n].high && (D.districts[n].counts[S.year] === 'h' || S.mode === 'change' && D.districts[n].counts[compare] === 'h');
  const fill = n => { const v = value(n); if (v == null) return isHidden(n) ? 'url(#hatch)' : 'var(--band)'; return `var(${(S.mode === 'rate' ? R : C).find(b => v >= b[0] && v < b[1])[2]})`; };
  const all = geo.features.flatMap(f => f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat()).flat();
  const lon = all.map(p => p[0]), lat = all.map(p => p[1]), x0 = Math.min(...lon), x1 = Math.max(...lon), y0 = Math.min(...lat), y1 = Math.max(...lat);
  const k = Math.cos((y0 + y1) / 2 * Math.PI / 180), scale = 1000 / ((x1 - x0) * k);
  const ring = r => 'M' + r.map(p => `${((p[0] - x0) * k * scale).toFixed(1)} ${((y1 - p[1]) * scale).toFixed(1)}`).join('L') + 'Z';
  const shapes = Object.fromEntries(geo.features.map(f => [f.properties.n, (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat().map(ring).join('')]));
  const map = $('map');
  map.setAttribute('viewBox', `0 0 1000 ${((y1 - y0) * scale).toFixed(0)}`);
  map.innerHTML = `<defs><pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="var(--bg)"/><rect width="3" height="9" fill="var(--mid)"/></pattern></defs>` +
    Object.keys(shapes).map(n => `<path data-n="${esc(n)}" d="${shapes[n]}"/>`).join('') + '<path class="on"/>';
  const describe = n => {
    const d = D.districts[n], v = d.rate[S.year], c = d.counts[S.year];
    if (!d.high) return ['No high school grades here'];
    if (c === 'h') return ['Under 5 incidents (hidden)'];
    if (v == null) return ['No data this year'];
    const out = [`${one(v)} per 100 students`, `${num(c)} incidents`];
    if (S.mode === 'change' && value(n) != null) out.push(`${value(n) >= 0 ? 'Up' : 'Down'} ${one(Math.abs(value(n)))} since 2018–19`);
    return out;
  };
  map.addEventListener('pointermove', e => { const n = e.target.dataset && e.target.dataset.n; n ? showTip(e, D.districts[n].name, describe(n)) : hideTip(); });
  map.addEventListener('pointerleave', hideTip);
  map.addEventListener('click', e => { const n = e.target.dataset && e.target.dataset.n; if (n) choose(n); });

  function paint() {
    map.querySelectorAll('path[data-n]').forEach(p => { p.style.fill = fill(p.dataset.n); p.classList.toggle('nd', p.style.fill === 'var(--band)'); p.classList.toggle('dim', S.shops && !D.districts[p.dataset.n].shops); });
    map.querySelector('.on').setAttribute('d', shapes[S.name] || '');
    $('yLab').textContent = nice(D.years[S.year]);
    $('year').setAttribute('aria-valuetext', nice(D.years[S.year]));
    $('mapHint').textContent = S.mode === 'rate' ? 'Tap the map or pick a name. Stronger blue means more incidents for every 100 students in grades 7–12.' : 'Tap the map or pick a name. Red means the rate is higher than in 2018–19. Blue means it is lower.';
    $('mapKey').innerHTML = (S.mode === 'rate' ? R : C).map(b => `<li><i style="background:var(${b[2]})"></i>${b[3]}</li>`).join('') +
      `<li><i style="background:repeating-linear-gradient(135deg,var(--mid) 0 2px,var(--bg) 2px 5px);outline:1px solid var(--mid)"></i>Under 5 incidents</li><li><i style="background:var(--band);outline:1px solid var(--mid)"></i>No high school grades or no data</li>`;
    $('covidNote').textContent = D.covid.includes(D.years[S.year]) ? 'Schools were remote for part of this year, so these numbers are too low to compare.' : '';
  }

  /* ---------- District panel ---------- */
  function peerRate(d, i) {
    if (!d.peers) return null;
    const p = d.peers.map(n => D.districts[n]).filter(q => q.rate[i] != null);
    if (p.length < 3) return null;
    return 100 * p.reduce((a, q) => a + q.counts[i], 0) / p.reduce((a, q) => a + q.students[i], 0);
  }
  function panel() {
    const d = D.districts[S.name], i = S.year, v = d.rate[i], c = d.counts[i];
    const head = v != null ? `<div class="big">${one(v)}</div><p>incidents per 100 students in grades 7–12, ${nice(D.years[i])}</p>` : `<p><b>${c === 'h' ? 'Under 5 incidents. The state hides counts this small.' : c == null ? 'No report for this year.' : `${num(c)} incidents. Too few students in grades 7–12 for a fair rate.`}</b> ${nice(D.years[i])}</p>`;
    const facts = [['Incidents', c === 'h' ? 'Under 5' : c == null ? 'No report' : num(c)], ['Students in grades 7–12', d.students[i] == null ? 'No report' : num(d.students[i])], ['Statewide rate', one(D.state.rate[i])]];
    if (d.poverty != null) facts.push(['Children in poverty (2024)', d.poverty + '%']);
    if (d.town) facts.push(['Cannabis shops today', d.shops]);
    if (d.trend) facts.push(['Trend since before Covid', d.trend[0].toUpperCase() + d.trend.slice(1)]);
    $('panel').innerHTML = `<h3 style="font-size:24px">${esc(d.name)}</h3>${head}<ul class="facts">${facts.map(f => `<li><span>${f[0]}</span><b>${esc(f[1])}</b></li>`).join('')}</ul><svg id="dline" role="img" aria-label="Rate by year for ${esc(d.name)}"></svg><p class="small" style="margin-top:10px">${d.peers ? 'Similar districts (closest in poverty and size): ' + d.peers.map(n => esc(D.districts[n].name)).join(', ') + '.' : 'No similar-district line, because this district has no matching town or high school grades.'}</p>`;
    chart('dline', (el, w) => lines(el, w, { years: D.years, covid: D.covid, height: 230, right: 12, series: [
      { name: 'Statewide', color: 'var(--mid)', values: D.state.rate, thin: true },
      ...(d.peers ? [{ name: 'Similar districts', color: 'var(--lo)', values: D.years.map((_, j) => peerRate(d, j)), thin: true }] : []),
      { name: d.name, color: 'var(--hi)', values: d.rate, hidden: d.counts.map(x => x === 'h') }] }, true));
  }
  function choose(n, go) { S.name = n; $('pick').value = n; paint(); panel(); if (go) $('map-section').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  $('pick').innerHTML = names.map(n => `<option value="${esc(n)}">${esc(D.districts[n].name)}</option>`).join('');
  $('pick').onchange = e => choose(e.target.value);
  $('year').value = last;
  $('year').oninput = e => { S.year = +e.target.value; paint(); panel(); };
  const mode = m => { S.mode = m; $('mRate').ariaPressed = m === 'rate'; $('mChange').ariaPressed = m === 'change'; paint(); };
  $('mRate').onclick = () => mode('rate'); $('mChange').onclick = () => mode('change');
  $('shopOnly').onclick = e => { S.shops = !S.shops; e.target.ariaPressed = S.shops; paint(); };
  choose(S.name);

  /* ---------- Cannabis shop question ---------- */
  const shop = v => byYear(D.shops, r => r.has_shop === v);
  chart('shopLine', (el, w) => lines(el, w, { years: recent, covid: D.covid, height: 320, mark: { year: '2022-23', text: 'Legal sales begin' }, right: 100, series: [
    { name: 'Shop today', color: 'var(--shop)', values: shop('true') }, { name: 'No shop', color: 'var(--mid)', values: shop('false') }] }));
  const M = D.model;
  chart('forest', (el, w) => {
    const rows = [['Before any adjustment', M.simple_after], ['After adjusting for poverty and size', M.adjusted_after]], H = 176, L = 12, Rr = 12, x = v => L + (v + 50) / 100 * (w - L - Rr);
    let o = '';
    for (const v of [-50, -25, 0, 25, 50]) o += `<line x1="${x(v)}" x2="${x(v)}" y1="8" y2="${H - 26}" stroke="${v ? 'var(--rule)' : 'var(--ink)'}"/><text x="${x(v)}" y="${H - 8}" text-anchor="${v === -50 ? 'start' : v === 50 ? 'end' : 'middle'}">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%</text>`;
    rows.forEach(([n, [m, a, b]], i) => { const y = 54 + i * 70; o += `<text x="${L}" y="${y - 20}" class="lab" style="paint-order:stroke;stroke:var(--bg);stroke-width:5px">${n}: ${m > 0 ? '+' : ''}${Math.round(m)}%</text><line x1="${x(a)}" x2="${x(b)}" y1="${y}" y2="${y}" stroke="var(--shop)" stroke-width="3"/><circle cx="${x(m)}" cy="${y}" r="7" fill="var(--shop)" stroke="var(--bg)" stroke-width="2"/>`; });
    el.setAttribute('viewBox', `0 0 ${w} ${H}`); el.style.height = H + 'px'; el.innerHTML = o;
  });
  const s = M.adjusted_after;
  $('forestText').textContent = `Once districts are compared with others of similar poverty and size, shop towns changed about ${Math.round(s[0])}% more. The range runs from ${Math.abs(Math.round(s[1]))}% less to ${Math.round(s[2])}% more, so this is not proof that shops have no effect. It means this data doesn't show one.`;

  /* ---------- Poverty scatter ---------- */
  chart('scatter', (el, w) => {
    const pts = names.map(n => ({ n, d: D.districts[n] })).filter(p => p.d.town && p.d.high && p.d.rate[last] != null && p.d.poverty != null);
    const H = w < 520 ? 360 : 440, L = 34, Rr = 14, T = 14, B = 46, mx = 36, my = Math.ceil(Math.max(...pts.map(p => p.d.rate[last])) + .5);
    const x = v => L + v / mx * (w - L - Rr), y = v => H - B - v / my * (H - T - B), r = p => Math.max(4, Math.sqrt(p.d.students[last]) / (w < 520 ? 8 : 6));
    let o = '';
    for (let v = 0; v <= my; v += 2) o += `<line x1="${L}" x2="${w - Rr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--rule)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    for (let v = 0; v <= 30; v += 10) o += `<text x="${x(v)}" y="${H - B + 20}" text-anchor="middle">${v}%</text>`;
    o += `<text x="${w - Rr}" y="${H - 6}" text-anchor="end">Children in poverty →</text><text x="${L + 4}" y="${T + 2}">Incidents per 100 students, 2025–26</text>`;
    pts.sort((a, b) => b.d.students[last] - a.d.students[last]);
    o += pts.map(p => `<circle data-n="${esc(p.n)}" cx="${x(p.d.poverty)}" cy="${y(p.d.rate[last])}" r="${r(p)}" fill="${p.d.shops ? 'var(--shop)' : 'var(--mid)'}" fill-opacity=".8" stroke="var(--band)" stroke-width="1.5" style="cursor:pointer"/>`).join('');
    const label = w < 520 ? ['Plainfield', 'Hartford', 'Waterbury', 'Bridgeport', 'Greenwich'] : ['Plainfield', 'Bloomfield', 'Hartford', 'Waterbury', 'Bridgeport', 'New Haven', 'New Britain', 'Greenwich', 'Stamford'];
    o += pts.filter(p => label.includes(p.d.name)).map(p => { const right = x(p.d.poverty) > w - 110; return `<text class="lab" pointer-events="none" text-anchor="${right ? 'end' : 'start'}" x="${x(p.d.poverty) + (right ? -1 : 1) * (r(p) + 5)}" y="${y(p.d.rate[last]) + 4}" style="paint-order:stroke;stroke:var(--band);stroke-width:4px">${p.d.name}</text>`; }).join('');
    el.setAttribute('viewBox', `0 0 ${w} ${H}`); el.style.height = H + 'px'; el.innerHTML = o;
    el.onpointermove = e => { const n = e.target.dataset && e.target.dataset.n; if (!n) return hideTip(); const d = D.districts[n]; showTip(e, d.name, [`${one(d.rate[last])} per 100 students`, `${d.poverty}% of children in poverty`, d.shops ? 'Has a cannabis shop' : 'No cannabis shop']); };
    el.onpointerleave = hideTip; el.onclick = e => { const n = e.target.dataset && e.target.dataset.n; if (n) choose(n, true); };
  });

  /* ---------- Substances ---------- */
  const sy = D.substances.map(r => r.school_year);
  $('subYears').innerHTML = sy.map(y => `<button data-y="${y}">${y.slice(2).replace('-', '–')}</button>`).join('');
  const subs = y => {
    const r = D.substances.find(q => q.school_year === y);
    const g = [['Vapes: having one', r.vape_possession, '--hi'], ['Vapes: using one', r.vape_use, '--hi'], ['Marijuana: having it', r.marijuana_possession, '--shop'], ['Marijuana: using it', r.marijuana_use, '--shop'], ['Tobacco: having it', r.tobacco_possession, '--mid'], ['Tobacco: using it', r.tobacco_use, '--mid']];
    $('subs').innerHTML = g.map(([n, v, c]) => `<div class="bar" style="--c:var(${c})"><span>${n}</span><span class="t">${v ? `<i style="width:${(+v / 2100 * 82).toFixed(1)}%"></i><b>${num(+v)}</b>` : '<span class="small">Not counted separately</span>'}</span></div>`).join('');
    $('subYears').querySelectorAll('button').forEach(b => { b.ariaPressed = b.dataset.y === y; });
  };
  $('subYears').onclick = e => { if (e.target.dataset.y) subs(e.target.dataset.y); };
  subs(sy[sy.length - 1]);

  /* ---------- Incident types ---------- */
  chart('types', (el, w) => {
    const row = 44, H = D.types.length * row + 8, mid = w * .52, u = (w - mid - 52) / 45, max = 45;
    el.setAttribute('viewBox', `0 0 ${w} ${H}`); el.style.height = H + 'px';
    el.innerHTML = D.types.map((t, i) => { const v = +t.percent_change, y = i * row + 20, len = Math.min(max, Math.abs(v)) * u, drug = t.incident_type.startsWith('Drugs');
      return `<text x="0" y="${y - 4}" ${drug ? 'class="lab"' : ''}>${esc(t.incident_type)}</text><rect x="${v >= 0 ? mid : mid - len}" y="${y + 2}" width="${len}" height="14" rx="3" fill="${drug ? 'var(--hi)' : 'var(--mid)'}"/><text x="${v >= 0 ? mid + len + 6 : mid - len - 6}" y="${y + 13}" text-anchor="${v >= 0 ? 'start' : 'end'}" class="lab">${v > 0 ? '+' : '−'}${Math.abs(Math.round(v))}%</text>`; }).join('') + `<line x1="${mid}" x2="${mid}" y1="20" y2="${H}" stroke="var(--ink)"/>`;
  });

  /* ---------- Steady rise and fall ---------- */
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  const before = d => avg([d.rate[compare - 1], d.rate[compare]]), now = d => avg(d.rate.slice(last - 2));
  let kind = 'steady rise';
  chart('dumb', (el, w) => {
    const L = w < 520 ? 118 : 190, Rr = 44, row = 28, T = 26;
    const list = names.filter(n => D.districts[n].trend === kind).map(n => { const d = D.districts[n]; return { n, d, a: before(d), b: now(d) }; }).sort((p, q) => Math.abs(q.b - q.a) - Math.abs(p.b - p.a));
    const H = T + list.length * row + 6, max = Math.max(...list.flatMap(p => [p.a, p.b])) * 1.04, x = v => L + v / max * (w - L - Rr), step = max > 8 ? 4 : 2;
    let o = '';
    for (let v = 0; v <= max; v += step) o += `<line x1="${x(v)}" x2="${x(v)}" y1="${T - 6}" y2="${H}" stroke="var(--rule)"/><text x="${x(v)}" y="12" text-anchor="middle">${v}</text>`;
    const cut = s => { s = s.replace('Regional School District', 'Region').replace('Area Cooperative Educational Services', 'ACES').replace('Capitol Region Education Council', 'CREC').replace('Norwich Free Academy District', 'Norwich Free Academy').replace('The Gilbert', 'Gilbert'); return w < 520 && s.length > 17 ? s.slice(0, 16) + '…' : s; };
    list.forEach((p, i) => { const y = T + i * row + row / 2; o += `<g data-n="${esc(p.n)}" style="cursor:pointer"><rect x="0" y="${y - row / 2}" width="${w}" height="${row}" fill="transparent"/><text x="${L - 14}" y="${y + 4}" text-anchor="end" style="fill:var(--ink)">${esc(cut(p.d.name))}</text><line x1="${x(p.a)}" x2="${x(p.b)}" y1="${y}" y2="${y}" stroke="var(--mid)" stroke-width="2"/><circle cx="${x(p.a)}" cy="${y}" r="5" fill="var(--band)" stroke="var(--mid)" stroke-width="2"/><circle cx="${x(p.b)}" cy="${y}" r="6" fill="var(--ink)"/><text x="${x(Math.max(p.a, p.b)) + 12}" y="${y + 4}" class="lab">${kind === 'steady rise' ? one(p.b) : ''}</text></g>`; });
    el.setAttribute('viewBox', `0 0 ${w} ${H}`); el.style.height = H + 'px'; el.innerHTML = o;
    const at = e => { const g = e.target.closest && e.target.closest('g[data-n]'); return g && g.dataset.n; };
    el.onpointermove = e => { const n = at(e); if (!n) return hideTip(); const d = D.districts[n]; showTip(e, d.name, [`Before: ${one(before(d))} per 100`, `Last three years: ${one(now(d))} per 100`]); };
    el.onpointerleave = hideTip; el.onclick = e => { const n = at(e); if (n) choose(n, true); };
  });
  const setKind = v => { kind = v; $('tUp').ariaPressed = v === 'steady rise'; $('tDown').ariaPressed = v !== 'steady rise'; redraw('dumb'); };
  $('tUp').onclick = () => setKind('steady rise'); $('tDown').onclick = () => setKind('steady fall');

  /* ---------- Table ---------- */
  const cols = [['District', d => d.name], ['2018–19', d => d.rate[compare]], ['2025–26', d => d.rate[last]], ['Incidents', d => d.counts[last]], ['Poverty', d => d.poverty]];
  let sort = 2, dir = -1;
  const rank = v => v === 'h' ? 2.5 : v == null ? -1 : v;
  function table() {
    const text = $('find').value.trim().toLowerCase(), list = names.filter(n => D.districts[n].name.toLowerCase().includes(text) && D.districts[n].counts[last] != null);
    list.sort((a, b) => { const p = cols[sort][1](D.districts[a]), q = cols[sort][1](D.districts[b]); return sort ? dir * (rank(p) - rank(q)) : dir * p.localeCompare(q); });
    $('heads').innerHTML = cols.map((c, i) => `<th aria-sort="${i === sort ? dir > 0 ? 'ascending' : 'descending' : 'none'}"><button data-i="${i}">${c[0]}${i === sort ? dir > 0 ? ' ▲' : ' ▼' : ''}</button></th>`).join('');
    const show = (v, c) => c === 'h' ? 'under 5' : v == null ? '–' : one(v);
    $('rows').innerHTML = list.map(n => { const d = D.districts[n]; return `<tr><td><button data-n="${esc(n)}">${esc(d.name)}</button></td><td>${show(d.rate[compare], d.counts[compare])}</td><td>${show(d.rate[last], d.counts[last])}</td><td>${d.counts[last] === 'h' ? 'under 5' : num(d.counts[last])}</td><td>${d.poverty == null ? '–' : d.poverty + '%'}</td></tr>`; }).join('');
    $('found').textContent = `${list.length} districts. Yearly columns are incidents per 100 students in grades 7–12. A dash means no fair rate or no data.`;
  }
  $('heads').onclick = e => { const i = e.target.dataset.i; if (i == null) return; if (+i === sort) dir = -dir; else { sort = +i; dir = sort ? -1 : 1; } table(); };
  $('rows').onclick = e => { if (e.target.dataset.n) choose(e.target.dataset.n, true); };
  $('find').oninput = table;
  table();
}

const load = f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
Promise.all([load('data.json'), load('districts.json')]).then(([d, g]) => start(d, g)).catch(err => {
  console.error(err);
  $('heroNote').textContent = "The data didn't load. Check your connection and reload the page.";
});
}
