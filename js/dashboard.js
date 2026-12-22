'use strict';
/* ==========================================================================
   WHACK-A-NICOLAS — leaderboard storage + the Power BI-style results report
   (all charts are hand-built SVG fed with the real stats of the round)
   ========================================================================== */
WAN.dash = (function () {
  const esc = WAN.esc;
  const PBI = { blue: '#118DFF', navy: '#12239E', orange: '#E66C37', yellow: '#F2C811', red: '#D64550', green: '#1AAB40', grey: '#A6A6A6' };

  /* ------------------------------ leaderboard store ------------------------------ */
  const board = {
    load() {
      const l = WAN.store.get(WAN.STORAGE.leaderboard, []);
      return Array.isArray(l) ? l : [];
    },
    add(res) {
      const entry = {
        id: res.id, name: res.name, score: res.score, hits: res.hits, accuracy: res.accuracy,
        maxStreak: res.maxStreak, bestReaction: res.bestReaction, removalRate: res.removalRate,
        title: res.title, date: res.date,
      };
      const list = board.load();
      list.push(entry);
      list.sort((a, b) => b.score - a.score || a.date - b.date);
      const trimmed = list.slice(0, 100);
      WAN.store.set(WAN.STORAGE.leaderboard, trimmed);
      return { list: trimmed, rank: trimmed.findIndex((e) => e.id === entry.id) + 1 };
    },
    clear() { WAN.store.set(WAN.STORAGE.leaderboard, []); },
  };

  const fmtMs = (v) => (v == null ? '—' : Math.round(v) + ' ms');
  const fmtPct = (v) => (Math.round(v * 10) / 10) + '%';

  /* ------------------------------ awards ------------------------------ */
  function computeAwards(res) {
    const a = [];
    const def = (icon, name, rule, earned, detail) => a.push({ icon, name, rule, earned, detail });
    const special = res.bonusPoints;
    def('🔨', 'The Nicolas Destroyer', 'Land 40+ hits', res.hits >= 40, `${res.hits} Nicolas hits`);
    def('🧙', 'The DAX Wizard', '1,500+ points from special events', special >= 1500, `${special} special-event points`);
    def('🔫', 'The Trigger Happy Analyst', '75+ clicks in one round', res.clicks >= 75, `${res.clicks} clicks`);
    def('🛡️', 'The Data Quality Guardian', '90%+ accuracy (15+ hits)', res.accuracy >= 90 && res.hits >= 15, `${fmtPct(res.accuracy)} accuracy`);
    def('🚫', 'The Tableau Avoidance Champion', 'Avoid 3+ Tableau traps, hit none', res.tableauAvoided >= 3 && res.trapHits === 0, `${res.tableauAvoided} avoided, ${res.trapHits} hit`);
    def('🚒', 'The Production Hero', '600+ net points during incidents', res.incidents > 0 && res.incidentPoints >= 600, `${res.incidentPoints} points during ${res.incidents} incident(s)`);
    def('⚡', 'The Nicolas Specialist', '15+ hit streak', res.maxStreak >= 15, `Longest streak: ${res.maxStreak}`);
    return a;
  }

  /* ------------------------------ insights ------------------------------ */
  function insights(res) {
    const out = [];
    const r = res.removalRate;
    const comment = r >= 90 ? 'Outstanding data governance.' : r >= 70 ? 'Solid stewardship. Nicolas is nervous.' : r >= 45 ? 'Acceptable. The audit committee is unconvinced.' : 'Nicolas is thriving in your environment.';
    out.push(['🎯', `Your Nicolas removal efficiency is ${Math.round(r)}%. ${comment}`]);
    out.push(['📉', res.misses === 0
      ? 'You missed 0 times. Suspiciously perfect. HR has been notified.'
      : `You missed ${res.misses} time${res.misses === 1 ? '' : 's'}. Nicolas has filed a performance review.`]);
    const dax = res.pts['DAX Nightmare'] || 0;
    if (dax > 0 && res.accuracy < 75) out.push(['🧮', 'Your DAX skills are stronger than your reflexes.']);
    else if (dax > 0) out.push(['🧮', 'Your DAX skills and your reflexes are both certified. Nicolas is concerned.']);
    else out.push(['🧮', 'You never touched a DAX Nightmare. Context transition remains undefeated.']);
    out.push(['🚫', `Tableau incidents successfully avoided: ${res.tableauAvoided}.` + (res.trapHits ? ` Tableau incidents not avoided: ${res.trapHits}. (-${res.trapHits * 200} points.)` : '')]);
    if (res.bestReaction != null) out.push(['⏱️', `Fastest whack: ${Math.round(res.bestReaction)} ms. Faster than a DAX measure on an unfiltered fact table.`]);
    if (res.maxStreak >= 5) out.push(['🔥', `Longest streak: ${res.maxStreak} in a row. Nicolas is calling it harassment.`]);
    if (res.incidents > 0) out.push(['🚨', `Production incidents survived: ${res.incidents}. Net points during incidents: ${res.incidentPoints}.`]);
    if (res.goldenHits > 0) out.push(['👑', `You met the Power BI God ${res.goldenHits} time${res.goldenHits === 1 ? '' : 's'}. And whacked him. Bold.`]);
    return out.slice(0, 7);
  }

  /* ------------------------------ charts ------------------------------ */
  function donut(res) {
    const segs = [
      { label: 'Hits', v: res.hits, c: PBI.blue },
      { label: 'Misses', v: res.misses, c: PBI.orange },
    ];
    if (res.trapHits) segs.push({ label: 'Tableau hits', v: res.trapHits, c: PBI.red });
    const total = segs.reduce((s, x) => s + x.v, 0);
    const R = 70, C = 2 * Math.PI * R;
    let off = 0, arcs = '';
    if (total === 0) arcs = `<circle cx="100" cy="100" r="${R}" fill="none" stroke="#e1dfdd" stroke-width="28"/>`;
    else segs.forEach((s) => {
      if (!s.v) return;
      const len = (s.v / total) * C;
      arcs += `<circle cx="100" cy="100" r="${R}" fill="none" stroke="${s.c}" stroke-width="28" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)"><title>${s.label}: ${s.v}</title></circle>`;
      off += len;
    });
    const legend = segs.map((s) => `<span><i style="background:${s.c}"></i>${s.label} <b>${s.v}</b>${total ? ` (${Math.round((s.v / total) * 100)}%)` : ''}</span>`).join('');
    return `<svg viewBox="0 0 200 200" class="chart donut" role="img" aria-label="Hits versus misses">${arcs}
      <text x="100" y="98" text-anchor="middle" class="donut-v">${Math.round(res.accuracy)}%</text>
      <text x="100" y="118" text-anchor="middle" class="donut-l">accuracy</text></svg>
      <div class="legend">${legend}</div>`;
  }

  const CATS = ['Nicolas hits', 'Golden Nicolas', 'Broken dataset', 'DAX Nightmare', 'Refresh rescue', 'CEO request', 'Boss battles', 'Tableau trap', 'Misses', 'Refresh timeouts'];

  function bars(res, hidden) {
    const rows = CATS.filter((c) => !hidden.has(c) && res.pts[c]).map((c) => ({ c, v: res.pts[c] }));
    if (!rows.length) return '<div class="empty">No events match the current filters.</div>';
    const max = Math.max(...rows.map((r) => Math.max(0, r.v)), 1);
    const min = Math.min(...rows.map((r) => Math.min(0, r.v)), 0);
    const L = 138, Wd = 330, rowH = 30;
    const span = max - min;
    const zero = L + ((0 - min) / span) * Wd;
    let g = '';
    rows.forEach((r, i) => {
      const y = 10 + i * rowH;
      const w = (Math.abs(r.v) / span) * Wd;
      const x = r.v >= 0 ? zero : zero - w;
      const col = r.v < 0 ? PBI.red : r.c === 'Golden Nicolas' ? PBI.yellow : r.c === 'Boss battles' ? PBI.navy : PBI.blue;
      g += `<text x="${L - 8}" y="${y + 15}" text-anchor="end" class="bl">${esc(r.c)}</text>
            <rect x="${x}" y="${y}" width="${Math.max(2, w)}" height="20" rx="2" fill="${col}"><title>${esc(r.c)}: ${r.v}</title></rect>
            <text x="${r.v >= 0 ? x + w + 6 : x - 6}" y="${y + 15}" text-anchor="${r.v >= 0 ? 'start' : 'end'}" class="bv">${r.v > 0 ? '+' : ''}${r.v}</text>`;
    });
    const h = rows.length * rowH + 20;
    return `<svg viewBox="0 0 540 ${h}" class="chart bars" role="img" aria-label="Points by event">
      <line x1="${zero}" x2="${zero}" y1="2" y2="${h - 6}" stroke="#c8c6c4"/>${g}</svg>`;
  }

  function line(res) {
    const pts = res.timeline.slice();
    const X0 = 46, X1 = 626, Y0 = 14, Y1 = 196;
    const smin = Math.min(0, ...pts.map((p) => p.score));
    let smax = Math.max(100, ...pts.map((p) => p.score));
    smax = Math.ceil(smax / 100) * 100;
    const sx = (t) => X0 + (t / 60000) * (X1 - X0);
    const sy = (s) => Y1 - ((s - smin) / (smax - smin)) * (Y1 - Y0);
    let d = '';
    pts.forEach((p, i) => { d += (i ? 'L' : 'M') + sx(p.t).toFixed(1) + ' ' + sy(p.score).toFixed(1); });
    const area = `${d} L${sx(pts[pts.length - 1].t).toFixed(1)} ${sy(0).toFixed(1)} L${sx(0)} ${sy(0).toFixed(1)}Z`;
    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const v = smin + ((smax - smin) * i) / 4;
      grid += `<line x1="${X0}" x2="${X1}" y1="${sy(v)}" y2="${sy(v)}" stroke="#edebe9"/><text x="${X0 - 6}" y="${sy(v) + 4}" text-anchor="end" class="ax">${Math.round(v)}</text>`;
    }
    for (let s = 0; s <= 60; s += 10) grid += `<text x="${sx(s * 1000)}" y="${Y1 + 16}" text-anchor="middle" class="ax">${s}s</text>`;
    const marks = res.markers.map((m, i) => `<line x1="${sx(m.t)}" x2="${sx(m.t)}" y1="${Y0}" y2="${Y1}" stroke="${m.color}" stroke-dasharray="3 3" opacity=".85"/><text x="${sx(m.t) + 3}" y="${Y0 + 9 + (i % 3) * 10}" class="mk" fill="${m.color}">${esc(m.label)}</text>`).join('');
    return `<svg viewBox="0 0 640 220" class="chart line" role="img" aria-label="Score over time">${grid}
      <path d="${area}" fill="${PBI.blue}" opacity=".13"/><path d="${d}" fill="none" stroke="${PBI.blue}" stroke-width="2.5" stroke-linejoin="round"/>${marks}</svg>`;
  }

  function gauge(res) {
    const pct = Math.max(0, Math.min(100, res.removalRate));
    const len = Math.PI * 80;
    const target = 85;
    const ang = Math.PI * (1 - target / 100);
    const tx = 100 + Math.cos(ang) * 92, ty = 100 - Math.sin(ang) * 92;
    const tx2 = 100 + Math.cos(ang) * 66, ty2 = 100 - Math.sin(ang) * 66;
    const col = pct >= target ? PBI.green : pct >= 50 ? PBI.yellow : PBI.red;
    return `<svg viewBox="0 0 200 128" class="chart gauge" role="img" aria-label="Removal efficiency">
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#e1dfdd" stroke-width="22"/>
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="${col}" stroke-width="22" stroke-dasharray="${(len * pct) / 100} ${len}"/>
      <line x1="${tx}" y1="${ty}" x2="${tx2}" y2="${ty2}" stroke="#252423" stroke-width="3"/>
      <text x="100" y="96" text-anchor="middle" class="gv">${Math.round(pct)}%</text>
      <text x="20" y="122" text-anchor="middle" class="ax">0</text><text x="180" y="122" text-anchor="middle" class="ax">100</text>
    </svg><div class="legend"><span><i style="background:#252423"></i>Target ${target}%</span><span>${res.killed} of ${res.spawned} Nicolases removed</span></div>`;
  }

  /* ------------------------------ leaderboard visuals ------------------------------ */
  function podium(list, hlId) {
    const slot = (i, cls, medal) => {
      const e = list[i];
      return `<div class="pod ${cls}${e && e.id === hlId ? ' me' : ''}">
        <div class="pod-medal">${medal}</div>
        <div class="pod-name">${e ? esc(e.name) : '—'}</div>
        <div class="pod-score">${e ? e.score.toLocaleString() : ''}</div>
        <div class="pod-title">${e ? esc(e.title) : 'Vacant position'}</div>
        <div class="pod-block"><b>${i + 1}</b></div></div>`;
    };
    return `<div class="podium">${slot(1, 'p2', '🥈')}${slot(0, 'p1', '🥇')}${slot(2, 'p3', '🥉')}</div>`;
  }

  function table(list, hlId, limit) {
    if (!list.length) return '<div class="empty">No rounds played yet. Nicolas is safe. For now.</div>';
    const rows = list.slice(0, limit || 20).map((e, i) => `<tr class="${e.id === hlId ? 'me' : ''}">
      <td>${i + 1}</td><td class="nm">${esc(e.name)}</td><td class="num sc">${e.score.toLocaleString()}</td>
      <td class="num">${e.hits}</td><td class="num">${fmtPct(e.accuracy)}</td><td class="num">${e.maxStreak}</td>
      <td class="num">${fmtMs(e.bestReaction)}</td><td class="num">${fmtPct(e.removalRate)}</td><td>${esc(e.title)}</td></tr>`).join('');
    return `<div class="tbl-wrap"><table class="lb-table"><thead><tr><th>#</th><th>Player</th><th>Score</th><th>Hits</th><th>Accuracy</th><th>Best combo</th><th>Best reaction</th><th>Removal rate</th><th>Title</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  /* ------------------------------ results report ------------------------------ */
  const LOGO = `<svg viewBox="0 0 24 24" class="pbi-logo" aria-hidden="true"><rect x="3" y="12" width="5" height="9" rx="1.2" fill="#f9d948"/><rect x="9.5" y="7" width="5" height="14" rx="1.2" fill="#f2c811"/><rect x="16" y="2" width="5" height="19" rx="1.2" fill="#e8a600"/></svg>`;

  function renderResults(root, res, ctx) {
    const state = { tab: 'overview', hidden: new Set(), scope: 'all', first: true };

    function kpi(label, value, sub, cls) {
      return `<div class="kpi ${cls || ''}"><div class="kpi-l">${label}</div><div class="kpi-v">${value}</div><div class="kpi-s">${sub || ''}</div></div>`;
    }

    function overview() {
      const list = state.scope === 'me' ? ctx.board.filter((e) => e.name === res.name) : ctx.board;
      const ins = insights(res).map(([i, t]) => `<li><span>${i}</span>${esc(t)}</li>`).join('');
      return `
      <div class="kpis">
        ${kpi('TOTAL SCORE', res.score.toLocaleString(), esc(res.title), 'kpi-main')}
        ${kpi('NICOLAS HITS', res.hits, `${res.killed} removed`)}
        ${kpi('MISSES', res.misses, `-${res.misses * 25} pts`)}
        ${kpi('ACCURACY %', fmtPct(res.accuracy), `${res.clicks} clicks`)}
        ${kpi('HIGHEST COMBO', res.maxStreak, `max ×${res.maxMult}`)}
        ${kpi('AVG REACTION TIME', res.avgReaction == null ? '—' : Math.round(res.avgReaction) + ' ms', res.bestReaction == null ? '' : 'best ' + Math.round(res.bestReaction) + ' ms')}
      </div>
      <div class="vis-err" role="alert">
        <b>⛔ Visual error — Tableau Traps</b>
        <span>ERROR 404: GOOD BI TOOL NOT FOUND. Tableau hits: ${res.trapHits} · Avoided: ${res.tableauAvoided}.
        This visual could not be loaded because it was built in the wrong tool.</span>
        <em>See technical details ▸ Switch back to Power BI</em>
      </div>
      <div class="grid">
        <div class="vis v-donut"><h4>Hits vs misses</h4>${donut(res)}</div>
        <div class="vis v-bars"><h4>Points by event type</h4>${bars(res, state.hidden)}</div>
        <div class="vis v-gauge"><h4>Nicolas removal efficiency</h4>${gauge(res)}</div>
        <div class="vis v-line"><h4>Score progression (seconds into the round)</h4>${line(res)}</div>
        <div class="vis v-lb"><h4>Top players</h4>${table(list, res.id, 5)}</div>
        <div class="vis v-ins"><h4>✨ Insights (generated from this round)</h4><ul class="ins">${ins}</ul></div>
      </div>`;
    }

    function awards() {
      const list = computeAwards(res);
      const champ = ctx.board[0];
      const isChamp = champ && champ.id === res.id;
      const earned = list.filter((a) => a.earned);
      let cards = list.map((a, i) => `<div class="award ${a.earned ? 'on' : 'off'}" style="--d:${0.6 + i * 0.45}s">
        <div class="award-i">${a.icon}</div><div><b>${a.name}</b><span>${a.earned ? esc(a.detail) : 'Locked: ' + a.rule}</span></div>${a.earned ? '<em>EARNED</em>' : ''}</div>`).join('');
      if (!earned.length) cards = `<div class="award on solo"><div class="award-i">📎</div><div><b>Participation Award: Attended The Meeting</b><span>You were there. Technically.</span></div></div>` + cards;
      const ach = res.achievements.map((a) => `<div class="award on secret"><div class="award-i">🏆</div><div><b>Secret achievement: ${esc(a)}</b><span>Unlocked this round</span></div></div>`).join('');
      const trophy = isChamp
        ? `<div class="trophy won"><div class="trophy-i">🏆</div><div class="trophy-t">EMPLOYEE OF THE MONTH –<br>NICOLAS'S WORST NIGHTMARE</div><div class="trophy-s">Awarded to <b>${esc(res.name)}</b> with ${res.score.toLocaleString()} points. Nicolas has been notified. He is not happy.</div></div>`
        : `<div class="trophy"><div class="trophy-i dim">🏆</div><div class="trophy-t">EMPLOYEE OF THE MONTH –<br>NICOLAS'S WORST NIGHTMARE</div><div class="trophy-s">Currently held by <b>${champ ? esc(champ.name) : 'nobody'}</b>${champ ? ` (${champ.score.toLocaleString()} pts)` : ''}. Beat that score to steal the trophy.</div></div>`;
      return `<div class="ceremony"><div class="drum">🥁 …and the award goes to… 🥁</div>${trophy}<div class="awards">${cards}${ach}</div></div>`;
    }

    function leaderboard() {
      return `${podium(ctx.board, res.id)}${table(ctx.board, res.id, 20)}`;
    }

    function draw() {
      const tabs = [['overview', 'Overview'], ['awards', 'Awards'], ['leaderboard', 'Leaderboard']];
      const page = state.tab === 'overview' ? overview() : state.tab === 'awards' ? awards() : leaderboard();
      const chips = CATS.map((c) => `<button class="chip ${state.hidden.has(c) ? '' : 'on'}" data-cat="${esc(c)}" ${res.pts[c] ? '' : 'disabled'}>${esc(c)}</button>`).join('');
      root.innerHTML = `<div class="pbi ${state.first ? 'enter' : ''}">
        <div class="pbi-top">${LOGO}<b>Whack-a-Nicolas</b><span class="sep">|</span><span>Round report — ${esc(res.name)}</span>
          <div class="pbi-act"><button class="pbi-btn pri" data-act="again">▶ Play again</button><button class="pbi-btn" data-act="home">⌂ Home</button></div></div>
        <div class="pbi-body">
          <div class="pbi-canvas">${page}</div>
          <aside class="pbi-filters"><h5>Filters</h5>
            <div class="slicer"><label>Player</label><div class="slicer-v">${esc(res.name)}</div></div>
            <div class="slicer"><label>Rank this round</label><div class="slicer-v">#${ctx.rank} of ${ctx.board.length}</div></div>
            <div class="slicer"><label>Leaderboard scope</label>
              <div class="seg"><button data-scope="all" class="${state.scope === 'all' ? 'on' : ''}">All players</button><button data-scope="me" class="${state.scope === 'me' ? 'on' : ''}">This player</button></div></div>
            <div class="slicer"><label>Event types (bar chart)</label><div class="chips">${chips}</div></div>
          </aside>
        </div>
        <div class="pbi-tabs">${tabs.map(([k, n]) => `<button class="${state.tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}<span class="pbi-pg">Page ${tabs.findIndex((t) => t[0] === state.tab) + 1} of 3</span></div>
      </div>`;
      state.first = false;
      root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { WAN.audio.sfx('click'); state.tab = b.dataset.tab; draw(); }));
      root.querySelectorAll('[data-scope]').forEach((b) => b.addEventListener('click', () => { state.scope = b.dataset.scope; draw(); }));
      root.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => {
        const c = b.dataset.cat;
        state.hidden.has(c) ? state.hidden.delete(c) : state.hidden.add(c);
        draw();
      }));
      root.querySelector('[data-act="again"]').addEventListener('click', ctx.onAgain);
      root.querySelector('[data-act="home"]').addEventListener('click', ctx.onHome);
    }
    draw();
  }

  /* ------------------------------ standalone leaderboard page ------------------------------ */
  function renderLeaderboardPage(root, opts) {
    function draw() {
      const list = board.load();
      root.innerHTML = `<div class="lb-page">
        <div class="lb-head"><button class="btn small" id="lb-back">← BACK</button><h2>🏆 LEADERBOARD</h2>
          <button class="btn small danger" id="lb-clear" ${list.length ? '' : 'disabled'}>CLEAR</button></div>
        ${podium(list, null)}${table(list, null, 20)}
        <p class="fine">Scores live in this browser only (localStorage). Share a screen, not a database.</p></div>`;
      root.querySelector('#lb-back').addEventListener('click', opts.onBack);
      root.querySelector('#lb-clear').addEventListener('click', () => {
        if (confirm('Clear all leaderboard results from this browser?')) { board.clear(); draw(); }
      });
    }
    draw();
  }

  return { board, computeAwards, insights, renderResults, renderLeaderboardPage, CATS };
})();
