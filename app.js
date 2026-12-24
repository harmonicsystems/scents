/* How to smell: behaviour. Content lives in data.js, icons in icons.js. */
(function () {
  'use strict';
  const D = window.SCENT;
  const root = document.documentElement;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- small helpers ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = (n, c) => `<svg class="ic${c ? ' ' + c : ''}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  // [[id]] or [[id|label]] becomes a tappable glossary word
  const fmt = t => esc(t).replace(/\[\[([a-z]+)(?:\|([^\]]+))?\]\]/g, (m, k, l) => `<button type="button" class="term" data-term="${k}">${l || k}</button>`);
  // two reading levels: s always shows, d only in Detailed mode
  const L = o => `<span class="lv-s">${fmt(o.s)}</span>` + (o.d ? `<span class="lv-d">${fmt(o.d)}</span>` : '');
  const lvlHTML = () => `<div class="lvl" role="group" aria-label="Reading level"><button type="button" data-level="simple">${icon('bolt')}Simple</button><button type="button" data-level="deep">${icon('books')}Detailed</button></div>`;
  const SIZES = [['md', 'Regular'], ['lg', 'Large'], ['xl', 'Largest']];
  const tszHTML = cap => `<div class="tsz" role="group" aria-label="Text size">${cap ? `<span class="tsz-l" aria-hidden="true">Text size</span>` : ''}` + SIZES.map(z => `<button type="button" data-size="${z[0]}" aria-label="${z[1]} text" title="${z[1]} text">A</button>`).join('') + `</div>`;
  const ctlHTML = cap => `<div class="ctl">${lvlHTML()}${tszHTML(cap)}</div>`;   // the two reading settings travel together
  const speed = (bars, color) => `<span class="speed" style="--c:${color}">${[1, 2, 3].map(i => `<i class="${i <= bars ? 'f' : ''}"></i>`).join('')}</span>`;
  const noteCol = id => D.fams[D.notes[id].f].color;
  const chip = id => { const n = D.notes[id]; return `<button type="button" class="chip" data-note="${id}" style="--c:${noteCol(id)}">${icon(n.i)}${esc(n.n)}</button>`; };
  const tile = id => { const n = D.notes[id]; return `<button type="button" class="note" data-note="${id}" style="--c:${noteCol(id)}"><span class="note-ic">${icon(n.i)}</span><span class="note-n">${esc(n.n)}</span></button>`; };
  const go = id => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); };

  /* ---------- state ---------- */
  const ORDER = ['paradigme', 'outlaws', 'mezcal'];           // the suggested sniffing order, N°1 to N°3
  D.vials.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  const S = { level: 'simple', text: 'md', vial: 'paradigme', seg: 'amberwoods', comp: 'paradigme', p: 0, str: 'edp', step: 0, smell: 'lime', era: 'all', myths: {}, quiz: [], cat: 'all', q: '', btag: 'all', bfam: 'all', rate: {} };
  const KEY = 'how-to-smell:v1';
  function load() {
    try {
      const j = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (j && typeof j === 'object') {
        if (j.level === 'deep' || j.level === 'simple') S.level = j.level;
        if (j.text === 'lg' || j.text === 'xl') S.text = j.text;
        if (j.rate && typeof j.rate === 'object') S.rate = j.rate;
        if (j.myths && typeof j.myths === 'object') S.myths = j.myths;
        if (Array.isArray(j.quiz)) S.quiz = j.quiz;
      }
    } catch (e) { /* storage can be missing; the page works without it */ }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ level: S.level, text: S.text, rate: S.rate, myths: S.myths, quiz: S.quiz })); } catch (e) { /* fine */ } }

  /* ---------- reading level ---------- */
  function syncCtl() {
    $$('.lvl button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.level === S.level)));
    $$('.tsz button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.size === S.text)));
  }
  function setLevel(l) {
    S.level = l === 'deep' ? 'deep' : 'simple';
    root.setAttribute('data-level', S.level);
    syncCtl();
  }

  /* ---------- text size ---------- */
  // Every text size in the CSS is in rem, so one attribute on <html> scales the lot.
  function setText(t) {
    S.text = t === 'lg' || t === 'xl' ? t : 'md';
    root.setAttribute('data-text', S.text);
    syncCtl(); fit();
  }
  // How many letters fit across the reading column. Big text on a small screen behaves like a much narrower
  // screen, so the layouts that sit side by side (vial tabs, pyramid rows, quiz answers) stack when this drops.
  function fit() {
    const col = $('main .wrap'); if (!col) return;
    const w = (col.clientWidth - 36) / (parseFloat(getComputedStyle(document.body).fontSize) || 17);
    const f = w < 13 ? 'xs' : w < 16.5 ? 's' : '';
    if (f) root.setAttribute('data-fit', f); else root.removeAttribute('data-fit');
  }
  // Run a change that re-wraps the whole page, and keep the tapped control under the finger while it does.
  function reflow(t, fn) {
    const card = t.closest('.sheet-card'), pin = card ? (sheetFrom && document.contains(sheetFrom) ? sheetFrom : null) : t;   // from inside a pop-up, hold the page at whatever opened it
    const y = pin ? pin.getBoundingClientRect().top : 0, cy = card ? t.getBoundingClientRect().top : 0;
    fn();
    const dy = pin ? pin.getBoundingClientRect().top - y : 0;
    if (dy) { const sb = root.style.scrollBehavior; root.style.scrollBehavior = 'auto'; window.scrollBy(0, dy); root.style.scrollBehavior = sb; }
    if (card) card.scrollTop += t.getBoundingClientRect().top - cy;
  }

  /* ---------- 1. vials ---------- */
  function renderVials() {
    const v = D.vials.find(x => x.id === S.vial) || D.vials[0];
    S.vial = v.id;
    const seg = D.segs.find(s => s.id === v.seg);
    const r = S.rate[v.id] || {};
    const stars = (k, label) => `<div class="rate-row"><span>${label}</span><div class="stars" role="group" aria-label="${label}">` +
      [1, 2, 3, 4, 5].map(i => `<button type="button" data-star="${k}:${i}" aria-pressed="${(r[k] || 0) >= i}" aria-label="${i} out of 5">${icon('star')}</button>`).join('') + `</div></div>`;
    $('#vials-root').innerHTML =
      `<div class="vtabs" role="tablist" aria-label="Your vials">` +
      D.vials.map((x, i) => `<button type="button" class="vtab" role="tab" data-tab="${x.id}" aria-selected="${x.id === v.id}" style="--c:${x.color}"><i>${i + 1}</i>${esc(x.n)}</button>`).join('') +
      `</div>
      <article class="vcard" style="--c:${v.color}">
        <header class="vhead"><div class="tags"><span class="tag">${icon('test-pipe')}${esc(v.house)}</span><span class="tag">${esc(v.kind)}</span></div>
          <h3>${esc(v.n)}</h3><p>${L(v.one)}</p></header>
        <div class="vbody">
          <section><h4 class="label">${icon('hand-click')}Notes on the label. Tap one.</h4><div class="notes">${v.notes.map(tile).join('')}</div></section>
          <section><h4 class="label">${icon('hourglass')}What to sniff for, and when</h4><ol class="phases">` +
      v.phases.map(p => `<li><h4>${esc(p.t)}</h4><div class="chips">${p.notes.map(chip).join('')}</div><p>${L(p.x)}</p></li>`).join('') +
      `</ol></section>
          <section class="callout"><span class="callout-ic">${icon(v.sci.icon)}</span><div><b>${esc(v.sci.t)}</b><p>${L(v.sci)}</p></div></section>
          <section><h4 class="label">${icon('compass')}Where it lives on the map</h4>
            <div class="where"><span class="chip" style="--c:${D.fams[seg.fam].color}">${icon(seg.icon)}${esc(seg.n)}</span><button type="button" class="btn ghost" data-seg-go="${seg.id}">Show me${icon('arrow-right')}</button></div>
            <p class="cap">${esc(v.spot)}</p>${v.tip ? `<p class="cap">${esc(v.tip)}</p>` : ''}</section>
          <section><h4 class="label">${icon('star')}Your score</h4><div class="rate">${stars('first', 'First sniff')}${stars('later', 'After 30 minutes')}
            <input class="words-in" id="words-${v.id}" data-words="${v.id}" maxlength="60" placeholder="Three words for it" aria-label="Three words for ${esc(v.n)}" value="${esc(r.words || '')}"></div></section>
        </div>
      </article>
      <div class="rank" id="rank"></div>
      <p class="order">${icon('info-circle')}<span>${esc(D.vialOrder)}</span></p>`;
    renderRank();
  }
  function renderRank() {
    const el = $('#rank'); if (!el) return;
    const rows = D.vials.map((v, i) => { const r = S.rate[v.id] || {}; return { v, i, sc: r.later || r.first || 0, words: r.words || '' }; })
      .filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
    el.innerHTML = `<h4 class="label">${icon('trophy')}Your ranking</h4>` + (rows.length
      ? `<ol>` + rows.map(x => `<li style="--c:${x.v.color}"><i>${x.i + 1}</i><span>${esc(x.v.n)}${x.words ? ` <small style="color:var(--dim);font-weight:400">· ${esc(x.words)}</small>` : ''}</span><span>${x.sc}/5</span><span class="bar-t"><b style="width:${x.sc * 20}%"></b></span></li>`).join('') +
        `</ol><p class="cap">The 30-minute score counts most. That is the smell you would live with.</p>`
      : `<p class="cap" style="margin:0">Score a vial and your ranking shows up here.</p>`);
  }
  function goVial(id, scroll) { S.vial = id; renderVials(); if (scroll) go('vials'); }

  /* ---------- 2. scent map ---------- */
  const N = D.segs.length, STEP = 360 / N, A0 = -90 - 2 * STEP;   // Fresh sits at the top
  const pol = (r, a) => { const t = a * Math.PI / 180; return [180 + r * Math.cos(t), 180 + r * Math.sin(t)]; };
  const f1 = n => n.toFixed(1);
  function sector(r0, r1, a0, a1) {
    const [x1, y1] = pol(r1, a0), [x2, y2] = pol(r1, a1), [x3, y3] = pol(r0, a1), [x4, y4] = pol(r0, a0);
    const big = (a1 - a0) > 180 ? 1 : 0;
    return `M${f1(x1)} ${f1(y1)}A${r1} ${r1} 0 ${big} 1 ${f1(x2)} ${f1(y2)}L${f1(x3)} ${f1(y3)}A${r0} ${r0} 0 ${big} 0 ${f1(x4)} ${f1(y4)}Z`;
  }
  function buildWheel() {
    let defs = '', fams = '', segs = '', marks = '';
    // inner ring: the four families, with their names bent along the ring
    let i = 0;
    while (i < N) {
      const fam = D.segs[i].fam; let j = i; while (j < N && D.segs[j].fam === fam) j++;
      const a0 = A0 + i * STEP, a1 = A0 + j * STEP, mid = (a0 + a1) / 2, f = D.fams[fam];
      const flip = Math.sin(mid * Math.PI / 180) > 0.2, r = flip ? 75.5 : 67.5;
      const [sx, sy] = pol(r, flip ? a1 : a0), [ex, ey] = pol(r, flip ? a0 : a1);
      defs += `<path id="fa-${fam}" d="M${f1(sx)} ${f1(sy)}A${r} ${r} 0 0 ${flip ? 0 : 1} ${f1(ex)} ${f1(ey)}"/>`;
      fams += `<path class="fam-p" style="--c:${f.color}" d="${sector(57, 87, a0, a1)}"/><text class="fam-t"><textPath href="#fa-${fam}" startOffset="50%" text-anchor="middle">${f.name.toUpperCase()}</textPath></text>`;
      i = j;
    }
    // outer ring: 14 slices, each with its icon
    D.segs.forEach((s, k) => {
      const a0 = A0 + k * STEP, a1 = a0 + STEP, mid = a0 + STEP / 2, [x, y] = pol(120, mid), [dx, dy] = pol(5, mid);
      segs += `<g class="seg" data-seg="${s.id}" role="button" tabindex="0" aria-label="${esc(s.n)}, ${D.fams[s.fam].name} family" style="--c:${D.fams[s.fam].color};--dx:${f1(dx - 180)}px;--dy:${f1(dy - 180)}px"><path class="seg-p" d="${sector(90, 150, a0, a1)}"/><use href="#i-${s.icon}" x="${f1(x - 14)}" y="${f1(y - 14)}" width="28" height="28"/></g>`;
    });
    // markers: where the three vials live
    const at = {};
    D.vials.forEach((v, k) => { (at[v.seg] = at[v.seg] || []).push({ label: String(k + 1), color: v.color, attr: `data-vial="${v.id}"`, name: v.n }); });
    Object.keys(at).forEach(id => {
      const k = D.segs.findIndex(s => s.id === id), mid = A0 + k * STEP + STEP / 2, list = at[id];
      list.forEach((m, n) => {
        const a = mid + (n - (list.length - 1) / 2) * 9, [x, y] = pol(165, a);
        marks += `<g class="mk" ${m.attr} role="button" tabindex="0" aria-label="${esc(m.name)}" style="--c:${m.color}"><circle cx="${f1(x)}" cy="${f1(y)}" r="11"/>` +
          `<text x="${f1(x)}" y="${f1(y + 4)}">${m.label}</text></g>`;
      });
    });
    $('#wheel').innerHTML = `<svg viewBox="0 0 360 360" role="group" aria-label="Scent map: four families split into fourteen slices"><defs>${defs}</defs>${fams}${segs}<circle cx="180" cy="180" r="52" fill="var(--panel)"/><g id="hub"></g>${marks}</svg>`;
    $('#legend').innerHTML = D.vials.map((v, k) => `<span><i style="--c:${v.color}">${k + 1}</i>${esc(v.n)}</span>`).join('');
  }
  function renderSeg() {
    const idx = Math.max(0, D.segs.findIndex(x => x.id === S.seg)), s = D.segs[idx], f = D.fams[s.fam];
    S.seg = s.id;
    $$('#wheel .seg').forEach(g => g.classList.toggle('on', g.dataset.seg === s.id));
    const words = s.n.split(' '), two = s.n.length > 11 && words.length > 1;
    const l1 = two ? words.slice(0, -1).join(' ') : s.n, l2 = two ? words[words.length - 1] : '';
    $('#hub').innerHTML = `<use href="#i-${s.icon}" x="163" y="${two ? 132 : 138}" width="34" height="34" style="color:${f.color}"/>` +
      `<text class="hub-t" x="180" y="${two ? 184 : 191}">${esc(l1)}</text>` + (two ? `<text class="hub-t" x="180" y="199">${esc(l2)}</text>` : '') +
      `<text class="hub-s" x="180" y="${two ? 214 : 207}">${esc(f.name)}</text>`;
    const here = D.vials.filter(v => v.seg === s.id).map(v => `<button type="button" class="inbox" data-vial="${v.id}" style="--vc:${v.color}"><i>${D.vials.indexOf(v) + 1}</i><span>${esc(v.n)} lives here</span>${icon('arrow-right')}</button>`).join('');
    const prev = D.segs[(idx + N - 1) % N], next = D.segs[(idx + 1) % N];
    const onWall = D.bottles.filter(b => b.seg === s.id).map(b => bchip(b.id)).join('');
    $('#seg-panel').innerHTML = `<article class="spanel" style="--c:${f.color}">
      <header class="spanel-h"><span class="spanel-ic">${icon(s.icon)}</span><div><h3>${esc(s.n)}</h3><small>${esc(f.name)} family · ${esc(f.s)}</small></div></header>
      <div class="spanel-b">
        <p>${L(s)}</p>${here}
        <section><h4 class="label">${icon('nose')}Smells like</h4><div class="chips">${s.smells.map(chip).join('')}</div></section>
        <section><h4 class="label">${icon('mood-happy')}The vibe</h4><div class="vibes">${s.vibe.map(v => `<span>${esc(v)}</span>`).join('')}</div></section>
        <section><h4 class="label">${icon('shirt')}Good for</h4><div class="chips">${s.wear.map(w => `<span class="chip">${icon(w[0])}${esc(w[1])}</span>`).join('')}</div></section>
        <section><h4 class="label">${icon('perfume')}Famous examples</h4><ul class="exs">${s.ex.map(e => `<li>${esc(e)}</li>`).join('')}</ul></section>
        ${onWall ? `<section><h4 class="label">${icon('bottle')}On the bottle wall</h4><div class="chips">${onWall}</div></section>` : ''}
        <div class="stepper"><button type="button" class="btn ghost" data-seg-step="-1">${icon('chevron-left')}${esc(prev.n)}</button><button type="button" class="btn ghost" data-seg-step="1">${esc(next.n)}${icon('chevron-right')}</button></div>
      </div></article>`;
  }
  function goSeg(id, scroll) { S.seg = id; renderSeg(); if (scroll) { const w = $('.wheel'); if (w) w.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); } }

  /* ---------- 3. time ---------- */
  const LAYERS = ['top', 'heart', 'base'];
  const mins = p => Math.round(600 * Math.pow(p / 100, 2.4));
  const inten = t => ({ top: Math.exp(-t / 10), heart: (1 - Math.exp(-t / 6)) * Math.exp(-t / 140), base: (0.25 + 0.75 * (1 - Math.exp(-t / 30))) * Math.exp(-t / 900) });
  function clock(t) {
    if (t < 1) return 'Just sprayed';
    if (t < 60) return t + ' min';
    const h = t >= 570 ? 10 : Math.round(t / 6) / 10;
    return h + (h === 1 ? ' hour' : ' hours');
  }
  function buildPyr() {
    const big = S.text !== 'md';   // small labels inside a drawing cannot grow, so larger text lists them underneath instead
    const P = { top: 'M140 12L185.1 73L94.9 73Z', heart: 'M90.7 79L189.3 79L230.9 139L49.1 139Z', base: 'M44.9 145L235.1 145L276 204L4 204Z' };
    const NY = { top: 60, heart: 116, base: 182 }, LX = { top: 200, heart: 244, base: 288 }, LY = { top: 44, heart: 104, base: 170 }, IC = { top: 'bolt', heart: 'heart', base: 'anchor' };
    $('.pyr').classList.toggle('big', big);
    $('#pyr-key').innerHTML = big ? LAYERS.map(k => { const l = D.layers[k]; return `<li style="--c:${l.color}">${icon(IC[k])}<b>${esc(l.n)} · ${esc(l.time)}</b><small>${esc(l.speed)}</small></li>`; }).join('') : '';
    $('#pyr').innerHTML = `<svg viewBox="0 0 ${big ? 280 : 410} 212" role="img" aria-label="A pyramid in three layers. Top notes last about 15 minutes, heart notes up to about 3 hours, base notes for many hours.">` +
      LAYERS.map(k => { const l = D.layers[k]; return `<g class="tier" data-tier="${k}" style="--c:${l.color}"><path d="${P[k]}"/><text class="tier-n" x="140" y="${NY[k]}">${l.n.toUpperCase()}</text></g>` + (big ? '' : `<g>` +
        `<use href="#i-${IC[k]}" x="${LX[k]}" y="${LY[k] - 13}" width="16" height="16" style="color:${l.color}"/><text class="tier-t" x="${LX[k] + 21}" y="${LY[k]}">${esc(l.time)}</text><text class="tier-s" x="${LX[k]}" y="${LY[k] + 17}">${esc(l.speed)}</text></g>`); }).join('') + `</svg>`;
  }
  function renderComp() {
    const c = D.comps.find(x => x.id === S.comp) || D.comps[0]; S.comp = c.id;
    $('#comp-pick').innerHTML = D.comps.map(x => `<button type="button" data-comp="${x.id}" aria-pressed="${x.id === c.id}">${esc(x.n)}</button>`).join('');
    $('#rows').innerHTML = LAYERS.map(k => { const l = D.layers[k]; return `<div class="row" data-row="${k}" style="--c:${l.color}"><b>${l.n}<small>${speed(l.bars, l.color)}</small></b>` +
      (c[k].length ? `<div class="chips">${c[k].map(chip).join('')}</div>` : `<span class="none">Nothing heavy in here.</span>`) + `</div>`; }).join('');
    $('#comp-note').innerHTML = (c.note ? esc(c.note) + ' ' : '') + `The bars show how long each layer lasts. Tap a note to meet it.`;
    updateTime();
  }
  function updateTime() {
    const c = D.comps.find(x => x.id === S.comp) || D.comps[0], t = mins(S.p), I = inten(t);
    let loud = null;
    LAYERS.forEach(k => { if (c[k].length && (loud === null || I[k] > I[loud])) loud = k; });
    LAYERS.forEach(k => {
      const tier = $(`.tier[data-tier="${k}"]`), row = $(`.row[data-row="${k}"]`);
      if (tier) tier.style.opacity = (0.2 + 0.8 * I[k]).toFixed(2);
      if (row) { row.style.opacity = (0.4 + 0.6 * I[k]).toFixed(2); row.classList.toggle('loud', k === loud); }
    });
    $('#now').innerHTML = `<small>Time since spraying</small>${clock(t)}`;
    const rg = $('#time-range'); if (rg && +rg.value !== Math.round(S.p)) rg.value = Math.round(S.p);
    if (rg) rg.setAttribute('aria-valuetext', clock(t));
  }
  let playRaf = 0;
  function stopPlay() { cancelAnimationFrame(playRaf); playRaf = 0; const b = $('#play-time'); if (b) b.setAttribute('aria-label', 'Play the whole day'); }
  function playTime() {
    if (playRaf) { stopPlay(); return; }
    if (S.p >= 99) S.p = 0;
    let last = 0;
    $('#play-time').setAttribute('aria-label', 'Stop');
    const tick = now => {
      if (!last) last = now;
      S.p = Math.min(100, S.p + (now - last) * (100 / 9000)); last = now;
      updateTime();
      if (S.p >= 100) { stopPlay(); return; }
      playRaf = requestAnimationFrame(tick);
    };
    playRaf = requestAnimationFrame(tick);
  }
  function renderStr() {
    const cur = D.strengths.find(x => x.id === S.str) || D.strengths[2]; S.str = cur.id;
    $('#str').innerHTML = D.strengths.map(x => `<button type="button" class="str-row" data-str="${x.id}" aria-pressed="${x.id === cur.id}"><span><b>${esc(x.short)}</b><small>${x.lo}–${x.hi}% oil</small></span><span class="track"><i style="left:${x.lo / 40 * 100}%;width:${(x.hi - x.lo) / 40 * 100}%"></i></span></button>`).join('');
    $('#str-info').innerHTML = `<h4>${esc(cur.n)}<span class="tag">${icon('clock')}${esc(cur.lasts)}</span></h4><p>${L(cur)}</p><p class="cap">${esc(D.strengthNote.s)}</p>`;
    $('#str-note-d').innerHTML = fmt(D.strengthNote.d);
  }

  /* ---------- 5. nose ---------- */
  function renderNose() {
    const i = Math.min(D.steps.length - 1, Math.max(0, S.step | 0)), st = D.steps[i]; S.step = i;
    $('#steps').innerHTML = D.steps.map((x, k) => `<button type="button" data-step="${k}" aria-pressed="${k === i}">${icon(x.icon)}${esc(x.n)}</button>`).join('');
    $('#stepcard').innerHTML = `<h4><i>${i + 1}</i>${esc(st.n)}</h4><p>${L(st)}</p><button type="button" class="btn ghost" data-step="${(i + 1) % D.steps.length}">${i + 1 < D.steps.length ? 'Next step' + icon('arrow-right') : icon('refresh') + 'Start again'}</button>`;
    $$('#nose-svg .n-part').forEach(g => g.classList.toggle('on', +g.dataset.part === i));
    $$('#nose-svg .n-badge').forEach(g => g.classList.toggle('on', +g.dataset.badge === i));
  }
  const KEYCOL = ['var(--v1)', 'var(--v2)', 'var(--v3)', 'var(--fresh)', 'var(--floral)', 'var(--amber)'];
  function renderChord() {
    const sm = D.smells.find(x => x.id === S.smell) || D.smells[0]; S.smell = sm.id;
    $('#chord-text').innerHTML = L(D.chord);
    $('#keys').innerHTML = sm.p.map((o, k) => `<span class="key" style="--kc:${KEYCOL[k]};--o:${o}"></span>`).join('');
    const on = sm.p.map((o, k) => o > 0 ? k + 1 : 0).filter(Boolean);
    $('#keys-cap').textContent = `${sm.n} presses sensors ${on.slice(0, -1).join(', ')} and ${on[on.length - 1]}. Brighter means a stronger signal.`;
    $('#smell-pick').innerHTML = D.smells.map(x => `<button type="button" data-smell="${x.id}" aria-pressed="${x.id === sm.id}">${icon(x.icon)}${esc(x.n)}</button>`).join('');
  }
  function renderFacts() {
    const FC = ['var(--fresh)', 'var(--floral)', 'var(--amber)', 'var(--v2)', 'var(--v3)'];
    $('#facts').innerHTML = D.facts.map((f, k) => `<article class="fact" style="--fc:${FC[k % FC.length]}"><div class="fact-top"><span class="fact-big">${esc(f.big)}</span><span class="fact-unit">${icon(f.icon)}<br>${esc(f.unit)}</span></div><p>${L(f)}</p></article>`).join('');
    $('#differ').innerHTML = D.differ.map((d, k) => `<section class="callout" style="--c:${FC[(k + 1) % FC.length]}"><span class="callout-ic">${icon(d.icon)}</span><div><b>${esc(d.t)}</b><p>${L(d)}</p></div></section>`).join('');
  }

  /* ---------- 4. bottles ---------- */
  const BT = {}; D.bottles.forEach(b => { BT[b.id] = b; });
  const bseg = b => D.segs.find(s => s.id === b.seg);
  const bcol = b => D.fams[bseg(b).fam].color;
  const ball = b => (b.main || []).concat(b.top || [], b.heart || [], b.base || []);
  // "Label>noteId" opens that note's card; a bare "Label" has no card to open
  const bnote = x => { const p = x.split('>'), n = p[1] && D.notes[p[1]]; return n ? `<button type="button" class="chip" data-note="${p[1]}" style="--c:${noteCol(p[1])}">${icon(n.i)}${esc(p[0])}</button>` : `<span class="chip plain">${esc(p[0])}</span>`; };
  const bchip = id => { const b = BT[id]; return b ? `<button type="button" class="chip" data-bottle="${id}" style="--c:${bcol(b)}">${icon('perfume')}${esc(b.n)}</button>` : ''; };
  const listing = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  function renderBottles() {
    const w = D.bottleWin, wv = w && D.vials.find(v => v.id === w.vial);
    $('#bt-win').innerHTML = wv ? `<button type="button" class="inbox" data-vial="${wv.id}" style="--vc:${wv.color}"><i>${D.vials.indexOf(wv) + 1}</i><span>${esc(w.t)}</span>${icon('trophy')}</button>` : '';
    $('#bt-tags').innerHTML = D.bottleTags.map(t => `<button type="button" data-btag="${t[0]}" aria-pressed="${t[0] === S.btag}">${t[2] ? icon(t[2]) : ''}${esc(t[1])}</button>`).join('');
    $('#bt-fams').innerHTML = `<button type="button" data-bfam="all" aria-pressed="${S.bfam === 'all'}">Any family</button>` +
      Object.keys(D.fams).map(k => `<button type="button" data-bfam="${k}" aria-pressed="${k === S.bfam}" style="--c:${D.fams[k].color}"><i class="dot"></i>${esc(D.fams[k].name)}</button>`).join('');
    const tag = D.bottleTags.find(t => t[0] === S.btag) || D.bottleTags[0];
    const list = D.bottles.filter(b => (S.btag === 'all' || b.tags.indexOf(S.btag) > -1) && (S.bfam === 'all' || bseg(b).fam === S.bfam));
    $('#bt-say').innerHTML = `${fmt(tag[3])} <b>${list.length} of ${D.bottles.length} showing</b>`;
    $('#bts').innerHTML = list.length
      ? list.map(b => { const g = bseg(b); return `<li><button type="button" class="bt" data-bottle="${b.id}" style="--c:${bcol(b)}"><span class="bt-ic" title="${esc(g.n)}">${icon(g.icon)}</span><span><b>${esc(b.n)}</b><small>${esc(b.house)} · ${b.y}</small><span class="bt-l">${esc(b.q)}</span></span>${icon('chevron-right')}</button></li>`; }).join('')
      : `<li class="empty">No bottle on the wall fits both choices. Try “Any family”.</li>`;
    const max = Math.max.apply(null, D.teenBrands.map(r => r[1]));
    $('#tb').innerHTML = D.teenBrands.map(r => `<div><span class="tb-n">${esc(r[0])}</span><span class="tb-b"><b style="width:${r[1] / max * 100}%"></b></span><span class="tb-p">${r[1]}%</span></div>`).join('');
  }
  // which of the three vials is closest: shared note cards first, then the same slice of the map
  function kin(b) {
    const ids = ball(b).map(x => x.split('>')[1]).filter(Boolean);
    const nm = id => { const n = D.notes[id].n; return n === 'Ambrox' ? n : n.toLowerCase(); };
    const all = D.vials.map(v => ({ v, sh: v.notes.filter(n => ids.indexOf(n) > -1) })), top = Math.max.apply(null, all.map(x => x.sh.length));
    const hits = top ? all.filter(x => x.sh.length === top) : [], same = D.vials.find(v => v.seg === b.seg), out = [];   // a tie shows both vials
    hits.forEach(h => out.push([h.v, `Shares ${listing(h.sh.map(nm))} with your ${h.v.n} vial` + (same === h.v ? ', and sits in the same slice of the map' : '')]));
    if (same && !hits.some(h => h.v === same)) out.push([same, `Sits in the same slice of the map as your ${same.n} vial`]);
    return out.map(k => `<button type="button" class="inbox" data-vial="${k[0].id}" style="--vc:${k[0].color}"><i>${D.vials.indexOf(k[0]) + 1}</i><span>${esc(k[1])}</span></button>`).join('');
  }
  function bottleCard(id) {
    const b = BT[id]; if (!b) return '';
    const g = bseg(b), f = D.fams[g.fam], k = kin(b);
    const row = (h, a) => `<div><h4 class="label">${h}</h4><div class="chips">${a.map(bnote).join('')}</div></div>`;
    const rows = b.main ? row(icon('droplet') + 'Main notes', b.main) : LAYERS.map(l => row(speed(D.layers[l].bars, D.layers[l].color) + esc(D.layers[l].n), b[l])).join('');
    const tags = b.tags.map(x => { const t = D.bottleTags.find(y => y[0] === x); return t ? `<span class="tag">${icon(t[2])}${esc(t[1])}</span>` : ''; }).join('');
    return `<div class="card-ic" style="--c:${f.color}">${icon(g.icon)}</div><h3 id="sheet-title">${esc(b.n)}</h3>
      <p class="bt-sub">${[b.house, b.y, b.kind].filter(Boolean).map((x, i) => `<span>${i ? '· ' : ''}${esc(x)}</span>`).join(' ')}</p>
      <div class="tags"><button type="button" class="tag" data-seg-go="${g.id}" style="--c:${f.color}">${icon('compass')}${esc(g.n)} · ${esc(f.name)} family</button>${tags}</div>
      <p>${L(b.one)}</p>
      <div class="bt-rows">${rows}${ball(b).some(x => x.indexOf('>') > -1) ? `<p class="cap">Notes with an icon open a card.</p>` : ''}</div>
      <p>${L(b.why)}</p>` +
      (b.nose ? `<p class="cap">${fmt('[[nose|Nose]]')}: ${esc(b.nose)}</p>` : '') +
      (k ? `<div class="also">${k}</div>` : '') +
      (b.like && b.like.length ? `<h4 class="label" style="margin-top:20px">${icon('nose')}Sniff next</h4><div class="chips">${b.like.map(bchip).join('')}</div>` : '') +
      `<p class="cap" style="margin:16px 0 18px">Fact check: ${b.src.map(x => `<a href="${esc(x[1])}">${esc(x[0])}</a>`).join(' · ')}</p>`;
  }

  /* ---------- 6. history ---------- */
  const ERACOL = { ancient: 'var(--amber)', middle: 'var(--floral)', chem: 'var(--v2)', modern: 'var(--v3)' };
  function renderHistory() {
    $('#eras').innerHTML = D.eras.map(e => `<button type="button" data-era="${e[0]}" aria-pressed="${e[0] === S.era}">${esc(e[1])}</button>`).join('');
    $('#tl').innerHTML = D.history.filter(h => S.era === 'all' || h.era === S.era).map(h => `<li style="--ec:${ERACOL[h.era]}"><span class="tl-ic">${icon(h.icon)}</span><div><p class="tl-y">${esc(h.y)}</p><h4>${esc(h.t)}</h4><p>${L(h)}</p></div></li>`).join('');
  }

  /* ---------- 7. play ---------- */
  function renderMyths() {
    const total = D.myths.length, done = D.myths.filter((m, i) => S.myths[i]).length, right = D.myths.filter((m, i) => S.myths[i] === m.a).length;
    $('#score').innerHTML = `${icon('trophy')}<span>${right} right out of ${total}</span>` + (done === total ? `<span class="tag">${right >= 6 ? 'Sharp nose.' : 'Now you know.'}</span><button type="button" class="btn ghost" data-myth-reset>${icon('refresh')}Again</button>` : '');
    $('#myths').innerHTML = D.myths.map((m, i) => {
      const a = S.myths[i];
      return `<article class="myth"><p class="myth-q"><span class="how-ic">${icon(m.icon)}</span><span>${esc(m.q)}</span></p>` + (a
        ? `<div class="myth-a"><span class="verdict ${a === m.a ? 'ok' : 'no'}">${icon(a === m.a ? 'check' : 'x')}${a === m.a ? 'Right.' : 'Not quite.'} It is a ${m.a}.</span><p>${L(m)}</p></div>`
        : `<div class="myth-b"><button type="button" data-myth="${i}:myth">${icon('x')}Myth</button><button type="button" data-myth="${i}:fact">${icon('check')}Fact</button></div>`) + `</article>`;
    }).join('');
  }
  function renderQuiz() {
    const el = $('#quiz'), n = S.quiz.length;
    if (n < D.quiz.length) {
      const q = D.quiz[n];
      el.innerHTML = `<div class="dots" aria-label="Question ${n + 1} of ${D.quiz.length}">${D.quiz.map((_, i) => `<i class="${i < n ? 'd' : ''}"></i>`).join('')}</div><h4>${esc(q.q)}</h4><div class="ans">${q.a.map(a => `<button type="button" data-ans="${a[0]}">${icon(a[1])}${esc(a[2])}</button>`).join('')}</div>`;
      return;
    }
    const tally = { fresh: 0, floral: 0, amber: 0, woody: 0 };
    S.quiz.forEach(f => { if (tally[f] != null) tally[f]++; });
    const top = Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0], r = D.quizResults[top], f = D.fams[top];
    el.innerHTML = `<div class="res-h" style="--c:${f.color}"><span class="res-ic">${icon(f.icon)}</span><h4>${esc(r.t)}</h4></div><p>${L(r)}</p>
      <div class="bars">${Object.keys(tally).map(k => `<div style="--c:${D.fams[k].color}">${D.fams[k].name}<span><b style="width:${tally[k] / D.quiz.length * 100}%"></b></span></div>`).join('')}</div>
      <p>${esc(r.v)}</p><p class="cap">At a perfume counter, say: “I'd like to try ${esc(r.ask)}.”</p>
      <div class="btns"><button type="button" class="btn" data-seg-go="${r.segs[0]}">${icon('compass')}Show me on the map</button><button type="button" class="btn ghost" data-vial="${r.vial}">${icon('test-pipe')}Open that vial</button><button type="button" class="btn ghost" data-quiz-reset>${icon('refresh')}Again</button></div>`;
  }

  /* ---------- 8. words ---------- */
  function renderWords() {
    $('#cats').innerHTML = D.cats.map(c => `<button type="button" data-cat="${c[0]}" aria-pressed="${c[0] === S.cat}">${esc(c[1])}</button>`).join('');
    const q = S.q.trim().toLowerCase();
    const list = D.terms.filter(t => (S.cat === 'all' || t.cat === S.cat) && (!q || (t.t + ' ' + t.s + ' ' + (t.d || '')).toLowerCase().includes(q)));
    $('#gloss').innerHTML = list.length
      ? list.map(t => `<div><dt>${esc(t.t)}${t.say ? `<small>say: ${esc(t.say)}</small>` : ''}</dt><dd>${L(t)}</dd></div>`).join('')
      : `<p class="empty">No word matches “${esc(S.q)}”. Try a shorter search.</p>`;
  }
  function renderSources() { $('#sources').innerHTML = D.sources.map(s => `<li><a href="${esc(s[1])}">${esc(s[0])}</a></li>`).join(''); }

  /* ---------- pop-up cards ---------- */
  let lastFocus = null, sheetFrom = null;
  function openSheet(html, from) {
    if ($('#sheet').hidden) { lastFocus = document.activeElement; sheetFrom = from || lastFocus; }   // keep the first opener when one card links to another
    $('#sheet-body').innerHTML = html + ctlHTML();
    $('#sheet').hidden = false;
    syncCtl();
    const card = $('.sheet-card'); card.scrollTop = 0; card.focus();
  }
  function closeSheet() { const sh = $('#sheet'); if (sh.hidden) return; sh.hidden = true; if (lastFocus && document.contains(lastFocus)) lastFocus.focus(); }
  function noteCard(id) {
    const n = D.notes[id]; if (!n) return '';
    const f = D.fams[n.f], ly = D.layers[n.layer], inV = D.vials.filter(v => v.notes.indexOf(id) > -1);
    return `<div class="card-ic" style="--c:${f.color}">${icon(n.i)}</div><h3 id="sheet-title">${esc(n.n)}</h3>${n.say ? `<p class="say">say: ${esc(n.say)}</p>` : ''}
      <div class="tags"><span class="tag">${speed(ly.bars, ly.color)}${esc(ly.speed)}</span><span class="tag">${icon(f.icon)}${esc(f.name)}</span>${n.mol ? `<span class="tag">${icon('molecule')}${esc(n.mol)}</span>` : ''}</div>
      <p style="margin-bottom:16px">${L(n)}</p>` +
      (inV.length ? `<div class="also" style="margin-bottom:18px">${inV.map(v => `<button type="button" class="inbox" data-vial="${v.id}" style="--vc:${v.color}"><i>${D.vials.indexOf(v) + 1}</i><span>In your vial: ${esc(v.n)}</span></button>`).join('')}</div>` : '');
  }
  function termCard(id) {
    const t = D.terms.find(x => x.id === id); if (!t) return '';
    return `<div class="card-ic" style="--c:var(--paper)">${icon('vocabulary')}</div><h3 id="sheet-title">${esc(t.t)}</h3>${t.say ? `<p class="say">say: ${esc(t.say)}</p>` : ''}<p style="margin:12px 0 18px">${L(t)}</p>`;
  }

  /* ---------- one click handler for the whole page ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-size],[data-level],[data-note],[data-term],[data-close],[data-tab],[data-vial],[data-seg-go],[data-seg-step],[data-seg],[data-star],[data-comp],[data-str],[data-step],[data-badge],[data-smell],[data-era],[data-myth],[data-myth-reset],[data-ans],[data-quiz-reset],[data-cat],[data-bottle],[data-btag],[data-bfam],#play-time');
    if (!t) return;
    const d = t.dataset;
    if (d.size) { reflow(t, () => { setText(d.size); buildPyr(); updateTime(); }); if (vaporSize) vaporSize(); save(); return; }
    if (d.level) { reflow(t, () => setLevel(d.level)); save(); return; }
    if (t.hasAttribute('data-close')) { closeSheet(); return; }
    if (d.note) { const h = noteCard(d.note); if (h) openSheet(h, t); return; }
    if (d.term) { const h = termCard(d.term); if (h) openSheet(h, t); return; }
    if (d.tab) { goVial(d.tab, false); const nb = $(`.vtab[data-tab="${d.tab}"]`); if (nb) nb.focus(); return; }
    if (d.vial) { closeSheet(); goVial(d.vial, true); return; }
    if (d.segGo) { closeSheet(); goSeg(d.segGo, true); return; }
    if (d.segStep) { const i = D.segs.findIndex(s => s.id === S.seg); goSeg(D.segs[(i + (+d.segStep) + N) % N].id, true); return; }
    if (d.seg) { goSeg(d.seg, false); return; }
    if (d.star) {
      const [k, n] = d.star.split(':'), r = S.rate[S.vial] || (S.rate[S.vial] = {});
      r[k] = r[k] === +n ? 0 : +n;
      $$(`[data-star^="${k}:"]`).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.star.split(':')[1] <= r[k])));
      renderRank(); save(); return;
    }
    if (d.comp) { S.comp = d.comp; renderComp(); return; }
    if (d.str) { S.str = d.str; renderStr(); return; }
    if (d.step !== undefined) { S.step = +d.step; renderNose(); return; }
    if (d.badge !== undefined) { S.step = +d.badge; renderNose(); return; }
    if (d.smell) { S.smell = d.smell; renderChord(); return; }
    if (d.era) { S.era = d.era; renderHistory(); return; }
    if (d.myth) { const [i, a] = d.myth.split(':'); S.myths[i] = a; renderMyths(); save(); return; }
    if (t.hasAttribute('data-myth-reset')) { S.myths = {}; renderMyths(); save(); return; }
    if (d.ans) { S.quiz.push(d.ans); renderQuiz(); save(); return; }
    if (t.hasAttribute('data-quiz-reset')) { S.quiz = []; renderQuiz(); save(); return; }
    if (d.cat) { S.cat = d.cat; renderWords(); return; }
    if (d.bottle) { const h = bottleCard(d.bottle); if (h) openSheet(h, t); return; }
    if (d.btag || d.bfam) {   // the filter rows are redrawn, so put the focus back on the choice just made
      if (d.btag) S.btag = d.btag; else S.bfam = d.bfam;
      renderBottles();
      const nb = $(d.btag ? `[data-btag="${S.btag}"]` : `[data-bfam="${S.bfam}"]`); if (nb && e.detail === 0) nb.focus({ preventScroll: true });   // keyboard only: a tap needs no focus ring
      return;
    }
    if (t.id === 'play-time') { playTime(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeSheet(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof SVGElement && e.target.getAttribute('role') === 'button') { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'time-range') { stopPlay(); S.p = +t.value; updateTime(); }
    else if (t.id === 'gq') { S.q = t.value; renderWords(); }
    else if (t.dataset && t.dataset.words) { const r = S.rate[t.dataset.words] || (S.rate[t.dataset.words] = {}); r.words = t.value; renderRank(); save(); }
  });

  /* ---------- chapter bar follows the scroll ---------- */
  function spy() {
    const bar = $('#bar'), links = $$('a', bar);
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => {
      es.forEach(en => {
        if (!en.isIntersecting) return;
        links.forEach(a => {
          const on = a.getAttribute('href') === '#' + en.target.id;
          a.setAttribute('aria-current', String(on));
          if (on) bar.scrollTo({ left: a.offsetLeft - bar.clientWidth / 2 + a.clientWidth / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
        });
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    $$('main .ch').forEach(s => io.observe(s));
    const top = new IntersectionObserver(es => { if (es[0].isIntersecting) links.forEach(a => a.setAttribute('aria-current', 'false')); }, { rootMargin: '0px 0px -70% 0px' });
    top.observe($('#top'));
  }

  /* ---------- the vapor rising off the test strips ---------- */
  let vaporSize = null;
  function vapor() {
    const cv = $('#vapor'), box = $('#strips');
    if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d'), cols = ['#52D6A4', '#AFA1FF', '#FF7F4D'];
    let W = 0, H = 0, src = [], ps = [], raf = 0, last = 0, acc = 0, visible = true;
    function size() {
      const r = box.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      src = $$('.strip', box).map((s, i) => { const b = s.getBoundingClientRect(); return { x: b.left - r.left + b.width / 2, y: b.top - r.top + 8, c: cols[i % 3] }; });
    }
    const spawn = (s, life) => ({ x: s.x + (Math.random() - .5) * 46, y: s.y - (life || 0) * 24, r: 2 + Math.random() * 3.5, v: 12 + Math.random() * 16, ph: Math.random() * 6.3, life: life || 0, max: 2.6 + Math.random() * 2.2, c: s.c });
    function draw() {
      ctx.clearRect(0, 0, W, H);
      ps.forEach(p => { const k = p.life / p.max; ctx.globalAlpha = Math.max(0, Math.sin(Math.PI * Math.min(1, k)) * .75); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x + Math.sin(p.ph + p.life * 1.7) * 7, p.y, p.r * (1 - k * .4), 0, 6.3); ctx.fill(); });
      ctx.globalAlpha = 1;
    }
    function tick(now) {
      const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; acc += dt;
      while (acc > .09) { acc -= .09; if (src.length) ps.push(spawn(src[Math.floor(Math.random() * src.length)])); }
      ps.forEach(p => { p.life += dt; p.y -= p.v * dt; });
      ps = ps.filter(p => p.life < p.max);
      draw();
      raf = visible ? requestAnimationFrame(tick) : 0;
    }
    size();
    if (reduceMotion) {
      const still = () => { ps = []; src.forEach(s => { for (let i = 0; i < 7; i++) ps.push(spawn(s, .4 + Math.random() * 2.2)); }); draw(); };
      still(); vaporSize = () => { size(); still(); }; return;
    }
    src.forEach(s => { for (let i = 0; i < 5; i++) ps.push(spawn(s, Math.random() * 2.4)); });
    raf = requestAnimationFrame(tick);
    vaporSize = size;
    window.addEventListener('resize', size);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && !raf) { last = 0; raf = requestAnimationFrame(tick); } }).observe(box);
  }

  /* ---------- start ---------- */
  function start(d) {
    load();
    if (d && typeof d === 'object') Object.keys(S).forEach(k => { if (d[k] != null && typeof d[k] === typeof S[k] && Array.isArray(d[k]) === Array.isArray(S[k])) S[k] = d[k]; });
    $$('.lvl-slot').forEach(el => { el.innerHTML = ctlHTML(!!el.closest('.hero')); });
    setLevel(S.level); setText(S.text);
    renderVials(); buildWheel(); renderSeg(); buildPyr(); renderComp(); renderStr(); renderBottles();
    renderNose(); renderChord(); renderFacts(); renderHistory(); renderMyths(); renderQuiz(); renderWords(); renderSources();
    spy(); vapor();
    // re-check the fit when the column changes width (rotation, resize); a frame later, so the observer never re-triggers itself
    if ('ResizeObserver' in window) new ResizeObserver(() => requestAnimationFrame(fit)).observe($('main .wrap')); else window.addEventListener('resize', fit);
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => S);
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
