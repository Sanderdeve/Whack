'use strict';
/* ==========================================================================
   WHACK-A-NICOLAS — game engine
   Time model: all gameplay runs on "game time" (gt, ms) that only advances
   while the round is actually playing, so pause / the stakeholder popup
   freeze everything cleanly.
   ========================================================================== */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rint = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = WAN.esc, audio = WAN.audio, fx = WAN.fx, chars = WAN.chars;

  const ROUND_MS = 60000;
  const FINAL_BOSS_SCORE = 2500;
  const LOW_SCORE = 800;

  /* what each thing in a hole is worth / does */
  const DEFS = {
    normal:  { nic: 1, pts: 100, mult: 1, cat: 'Nicolas hits', durMul: 1 },
    golden:  { nic: 1, pts: 500, cat: 'Golden Nicolas', durMul: 0.8 },
    broken:  { nic: 1, pts: 250, mult: 1, cat: 'Broken dataset', durMul: 1.15 },
    dax:     { nic: 1, pts: 200, mult: 1, cat: 'DAX Nightmare', durMul: 1.15 },
    refresh: { nic: 1, pts: 300, mult: 1, cat: 'Refresh rescue', durMul: 0.8 },
    ceo:     { nic: 1, pts: 250, mult: 1, cat: 'CEO request', durMul: 1.2 },
    evil:    { nic: 1, boss: 1, pts: 1000, cat: 'Boss battles', fixed: 2600, hop: 520 },
    daxboss: { nic: 1, boss: 1, hp: 3, cat: 'Boss battles', fixed: 6000, hop: 1500 },
    tableau: { trap: 1, pts: -200, cat: 'Tableau trap', durMul: 1.1 },
    blocker: { block: 1, fixed: 3200 },
    holiday: { decoy: 1, fixed: 1900 },
  };
  const DAXBOSS_PTS = [200, 300, 500];
  const DIFF_NAMES = ['ROOKIE', 'ANALYST', 'SENIOR ANALYST', 'BI LEAD', 'DATA ARCHITECT', 'NICOLAS HELL', 'NICOLAS HELL'];

  /* ---------------------------------------------------------------- state */
  let colleagues = WAN.colleagues.load();
  let playerName = WAN.store.get(WAN.STORAGE.player, '') || '';
  let chosen = WAN.MAIN_CHARACTER;
  let G = null;
  let selectTimer = null;
  let cdTimers = [];
  const holes = new Array(9).fill(null);
  const holeTok = new Array(9).fill(0);
  const tagTok = new Array(9).fill(0);
  const holeEls = [], moleEls = [], tagEls = [];

  const stage = $('#stage'), board = $('#board'), giantEl = $('#giant');
  const toasts = $('#toasts'), bannerEl = $('#banner');

  /* build the 3x3 board */
  for (let i = 0; i < 9; i++) {
    const h = document.createElement('div');
    h.className = 'hole h' + (i % 3);
    h.dataset.i = i;
    h.innerHTML = '<div class="tag"></div><div class="mole-wrap"><div class="mole"></div></div>';
    board.appendChild(h);
    holeEls.push(h);
    moleEls.push($('.mole', h));
    tagEls.push($('.tag', h));
  }

  /* ---------------------------------------------------------------- screens */
  function show(id) {
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    document.body.classList.toggle('in-game', id === 'screen-game');
    window.scrollTo(0, 0);
  }
  function openModal(id) { $('#' + id).classList.add('open'); }
  function closeModal(id) { $('#' + id).classList.remove('open'); }

  /* ---------------------------------------------------------------- round state */
  function newRound() {
    return {
      state: 'idle', gt: 0, nextSpawn: 700, nextMsg: 6000, lastMsgIdx: -1,
      fakes: [{ at: rnd(12000, 22000), kind: 'pbi', done: false }, { at: rnd(34000, 46000), kind: 'tab', done: false }],
      incidentChecks: [20000, 40000], incidentActive: false, incidentUntil: 0, boostUntil: 0,
      stakeholderAt: rnd(23000, 33000), stakeholderDone: false, frozen: false, popupLeft: 0,
      flags: { boss1: false, boss2: false, final: false }, final: null,
      angryNext: false, lastLaugh: -9999, displayScore: 0, lastMult: 1, finishing: false,
      S: {
        score: 0, hits: 0, misses: 0, clicks: 0, trapHits: 0, tableauAvoided: 0, streak: 0, maxStreak: 0, maxMult: 1,
        reactions: [], spawned: 0, killed: 0, escaped: 0, incidents: 0, incidentPoints: 0, incidentHits: 0,
        pts: {}, timeline: [{ t: 0, score: 0 }], markers: [], achievements: [], goldenHits: 0,
      },
    };
  }

  const comboMult = (streak) => Math.min(3, 1 + Math.floor(streak / 5) * 0.5);
  const level = () => Math.min(6, 1 + Math.floor(G.gt / 10000));

  function addScore(d, cat) {
    const S = G.S;
    S.score += d;
    S.pts[cat] = (S.pts[cat] || 0) + d;
    if (G.incidentActive) S.incidentPoints += d;
    S.timeline.push({ t: Math.round(G.gt), score: S.score });
  }
  function marker(label, color) { G.S.markers.push({ t: Math.round(G.gt), label, color }); }

  /* ---------------------------------------------------------------- UI helpers */
  function toast(text, kind, ms) {
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || 'info');
    t.textContent = text;
    toasts.appendChild(t);
    while (toasts.children.length > 3) toasts.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms || 3200);
  }
  let bannerTimer = 0;
  function banner(text, kind, ms) {
    bannerEl.className = 'banner';
    void bannerEl.offsetWidth;
    bannerEl.textContent = text;
    bannerEl.className = 'banner show ' + (kind || '');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { bannerEl.className = 'banner'; }, ms || 1600);
  }
  function say(i, text, ms, cls) {
    const t = tagEls[i];
    t.innerHTML = `<div class="bubble ${cls || ''}">${esc(text)}</div>`;
    const tok = ++tagTok[i];
    setTimeout(() => { if (tagTok[i] === tok) t.innerHTML = ''; }, ms);
  }
  function floatText(x, y, text, cls) {
    const f = document.createElement('div');
    f.className = 'floatpts ' + cls;
    f.textContent = text;
    f.style.left = x + 'px';
    f.style.top = y + 'px';
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 950);
  }
  function shake(level) {
    stage.classList.remove('shake1', 'shake2', 'shake3');
    void stage.offsetWidth;
    stage.classList.add('shake' + clamp(level, 1, 3));
    setTimeout(() => stage.classList.remove('shake1', 'shake2', 'shake3'), 600);
  }
  function flashRed() {
    const o = $('#flash');
    o.classList.remove('go'); void o.offsetWidth; o.classList.add('go');
  }
  function center(el) {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }

  /* ---------------------------------------------------------------- hole management */
  function freeHoles() {
    const out = [];
    for (let i = 0; i < 9; i++) if (!holes[i]) out.push(i);
    return out;
  }
  const pickFreeHole = () => { const f = freeHoles(); return f.length ? pick(f) : -1; };

  function renderMole(i, m) {
    const el = moleEls[i];
    el.className = 'mole t-' + m.type;
    if (m.boss) el.classList.add('big');
    el.style.setProperty('--t', Math.round(m.dur) + 'ms');
    el.innerHTML = chars.html(m);
    void el.offsetWidth;
    el.classList.add('up');
  }

  function upMs() {
    return Math.max(450, 1300 - G.gt * 0.013) * (G.incidentActive ? 0.8 : 1) * (G.boostUntil > G.gt ? 0.85 : 1);
  }
  function spawnInterval() {
    return Math.max(330, 950 - G.gt * 0.0095) * (G.incidentActive ? 0.55 : 1) * (G.boostUntil > G.gt ? 0.8 : 1);
  }

  function pickType() {
    const w = { normal: 60, broken: 6, dax: 6, refresh: 5, ceo: 5, tableau: 9, holiday: 2, golden: G.gt > 6000 ? 2.5 : 0 };
    const free = freeHoles().length;
    const blockerAlive = holes.some((m) => m && m.type === 'blocker');
    if (free >= 6 && !blockerAlive && G.gt > 8000) w.blocker = 3;
    if (G.incidentActive) w.normal += 25;
    let sum = 0;
    for (const k in w) sum += w[k];
    let r = Math.random() * sum;
    for (const k in w) { r -= w[k]; if (r <= 0) return k; }
    return 'normal';
  }

  function spawn(type, forcedHole) {
    const i = forcedHole != null ? forcedHole : pickFreeHole();
    if (i < 0) return null;
    const d = DEFS[type];
    const S = G.S;
    const m = { type, born: G.gt, state: 'live', hp: d.hp || 1, maxHp: d.hp || 1, hole: i, boss: !!d.boss, fake: false, prop: '' };
    let dur = d.fixed || upMs() * (d.durMul || 1);
    if (type === 'normal' && Math.random() < 0.07) { dur = 260; m.fake = true; }
    m.dur = dur;
    m.hideAt = G.gt + dur;
    if (d.hop) m.hopAt = G.gt + d.hop;
    /* look */
    if (type === 'normal' || type === 'broken' || type === 'dax' || type === 'ceo') {
      m.variant = G.incidentActive && type === 'normal' ? 'incident' : G.angryNext ? 'angry' : pick(['normal', 'normal', 'normal', 'angry', 'confused']);
      if (type === 'normal' && G.angryNext) G.angryNext = false;
      m.prop = Math.random() < 0.5 ? '☕' : '💻';
    }
    holes[i] = m;
    holeTok[i]++;
    tagEls[i].innerHTML = '';
    renderMole(i, m);
    audio.sfx('pop');
    if (d.nic) S.spawned++;

    /* arrival flavour */
    if (type === 'golden') { banner('THE POWER BI GOD HAS ARRIVED!', 'gold', 1700); audio.sfx('golden'); const [x, y] = center(holeEls[i]); fx.powerBI(x, y); }
    else if (type === 'ceo') say(i, 'Can we also add just one more KPI?', dur + 250, 'ceo');
    else if (type === 'dax') say(i, 'CALCULATE(CALCULATE(CALCULATE(NICOLAS)))', dur + 250, 'dax');
    else if (type === 'broken') say(i, 'It works on my machine!', dur, 'warn');
    else if (type === 'refresh') say(i, 'REFRESH TIMEOUT!', dur, 'err');
    else if (type === 'blocker') { banner('WARNING: UNAUTHORIZED BI TOOL DETECTED.', 'error', 1800); audio.sfx('error'); }
    else if (type === 'holiday') toast('🏝️ Nicolas is on holiday. (Probably.)', 'info', 2400);
    return m;
  }

  function hop(m, i) {
    const free = freeHoles();
    m.hopAt = G.gt + DEFS[m.type].hop;
    if (!free.length) return;
    const j = pick(free);
    holes[i] = null;
    holeTok[i]++;
    moleEls[i].classList.remove('up', 'late');
    tagEls[i].innerHTML = '';
    holes[j] = m;
    m.hole = j;
    holeTok[j]++;
    renderMole(j, m);
    audio.sfx('pop');
  }

  function removeMole(i, how) {
    const m = holes[i];
    if (m) m.state = 'dead';
    holes[i] = null;
    const tok = ++holeTok[i];
    const el = moleEls[i];
    if (how === 'hit') {
      el.classList.add('ouch');
      setTimeout(() => {
        if (holeTok[i] === tok) { el.classList.remove('up', 'ouch', 'late'); tagEls[i].innerHTML = ''; }
      }, 300);
    } else {
      el.classList.remove('up', 'late');
      tagEls[i].innerHTML = '';
    }
  }

  function expire(m, i) {
    const d = DEFS[m.type], S = G.S;
    holes[i] = null;
    m.state = 'gone';
    holeTok[i]++;
    moleEls[i].classList.remove('up', 'late');
    tagEls[i].innerHTML = '';
    if (d.trap) { S.tableauAvoided++; toast('✔ Tableau trap avoided', 'ok', 1400); return; }
    if (!d.nic) return;
    S.escaped++;
    audio.sfx('vanish');
    if (m.type === 'refresh') {
      addScore(-50, 'Refresh timeouts');
      banner('REFRESH FAILED!', 'error', 1400);
      audio.sfx('error');
      audio.voice('REFRESH FAILED!');
    } else if (m.boss) {
      toast('Nicolas escaped the boss fight. He has a meeting.', 'info', 2600);
    } else if (!m.fake && G.gt - G.lastLaugh > 2500 && Math.random() < 0.18) {
      G.lastLaugh = G.gt;
      say(i, pick(WAN.MISS_LAUGHS), 800, 'laugh');
    }
  }

  /* ---------------------------------------------------------------- clicking */
  function swing(e) {
    const h = $('#hammer');
    h.style.left = e.clientX + 'px';
    h.style.top = e.clientY + 'px';
    h.classList.remove('swing'); void h.offsetWidth; h.classList.add('swing');
  }

  board.addEventListener('pointerdown', (e) => {
    if (!G || G.state !== 'playing' || G.frozen) return;
    e.preventDefault();
    swing(e);
    if (e.target.closest('#giant')) { hitGiant(e); return; }
    const h = e.target.closest('.hole');
    if (h) {
      const i = +h.dataset.i;
      if (holes[i] && holes[i].state === 'live') { hitMole(i, e); return; }
    }
    missClick(e);
  });

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const h = $('#hammer');
    h.style.left = e.clientX + 'px';
    h.style.top = e.clientY + 'px';
  });

  function laughSomewhere() {
    if (G.gt - G.lastLaugh < 2500) return;
    const live = holes.map((m, i) => (m && m.state === 'live' && DEFS[m.type].nic && !m.boss ? i : -1)).filter((i) => i >= 0);
    G.lastLaugh = G.gt;
    if (live.length) { say(pick(live), pick(WAN.MISS_LAUGHS), 800, 'laugh'); audio.sfx('laugh'); }
    else toast('Nicolas laughs from an undisclosed location.', 'info', 1800);
  }

  function missClick(e) {
    const S = G.S;
    S.clicks++; S.misses++; S.streak = 0; G.lastMult = 1;
    addScore(-25, 'Misses');
    G.angryNext = true;
    audio.sfx('miss');
    floatText(e.clientX, e.clientY, '-25', 'neg');
    fx.burst(e.clientX, e.clientY, { n: 8, speed: 3, colors: ['#8892b0', '#5b6794'], size: 5 });
    if (Math.random() < 0.35) laughSomewhere();
  }

  function hitMole(i, e) {
    const S = G.S, m = holes[i], d = DEFS[m.type];
    const x = e.clientX, y = e.clientY;

    if (d.block) {
      moleEls[i].classList.remove('wobble'); void moleEls[i].offsetWidth; moleEls[i].classList.add('wobble');
      audio.sfx('error');
      toast('🚧 That hole is blocked by an unauthorized BI tool.', 'err', 1800);
      return;
    }
    if (d.decoy) {
      removeMole(i, 'hit');
      missClick(e);
      toast('🏝️ That was a sign, not Nicolas. He is on holiday.', 'info', 2200);
      return;
    }
    S.clicks++;
    if (d.trap) {
      S.trapHits++; S.streak = 0; G.lastMult = 1;
      addScore(d.pts, d.cat);
      removeMole(i, 'hit');
      audio.sfx('error');
      banner('ERROR 404: GOOD BI TOOL NOT FOUND.', 'error', 1900);
      toast('⛔ Tableau selected. -200 points. Please reflect.', 'err', 2600);
      floatText(x, y, '-200', 'neg big');
      shake(2); flashRed();
      fx.burst(x, y, { n: 24, speed: 7, colors: ['#ff3b4e', '#ffffff', '#8b0000'], shape: 'rect' });
      return;
    }

    /* ---- it's Nicolas ---- */
    S.reactions.push(G.gt - m.born);
    S.hits++;
    const mBefore = comboMult(S.streak);
    S.streak++;
    S.maxStreak = Math.max(S.maxStreak, S.streak);
    const mNow = comboMult(S.streak);
    S.maxMult = Math.max(S.maxMult, mNow);

    let pts, boss = false, hpLeft = 0;
    if (m.maxHp > 1) {
      pts = DAXBOSS_PTS[m.maxHp - m.hp];
      m.hp--;
      hpLeft = m.hp;
      boss = true;
    } else {
      pts = d.pts;
      if (d.mult) pts = Math.round(pts * mBefore);
    }
    addScore(pts, d.cat);
    if (G.incidentActive) S.incidentHits++;
    floatText(x, y, '+' + pts, 'pos' + (pts >= 500 ? ' big' : ''));
    audio.sfx('whack');
    if (Math.random() < 0.3) audio.voice(pick(WAN.HIT_SHOUTS));
    if (Math.random() < 0.4 && !boss) say(i, pick(WAN.HIT_SHOUTS), 600, 'ouch');

    if (boss && hpLeft > 0) {
      const step = 3 - hpLeft;
      shake(step + 1);
      fx.glyphs(x, y, ['∑', 'ƒ', 'Δ', '÷', '$', '='], '#27d3ff');
      fx.burst(x, y, { n: 12 * step + 10, speed: 6 + step * 2, colors: ['#27d3ff', '#7b4bff', '#ffffff'], shape: 'bar', size: 7 });
      banner(hpLeft === 2 ? 'DAX MONSTER: 2 HITS LEFT' : 'ONE MORE HIT!', 'boss', 900);
      audio.sfx('bonus');
      m.hideAt = G.gt + 2600;
      m.dur = 2600;
      moleEls[i].classList.add('ouch');
      setTimeout(() => moleEls[i].classList.remove('ouch'), 250);
      hop(m, i);
      comboFx(mBefore, mNow, x, y);
      return;
    }

    S.killed++;
    if (m.type === 'golden') {
      S.goldenHits++;
      audio.sfx('golden');
      fx.powerBI(x, y); fx.confetti(x, y, 40); shake(1);
      toast('👑 Power BI God defeated! +500', 'gold', 2400);
    } else if (m.type === 'broken') {
      banner('DATA QUALITY ISSUE RESOLVED!', 'good', 1500);
      audio.sfx('bonus');
      fx.burst(x, y, { n: 12, speed: 5, shape: 'text', text: ['📄', '✔', '✅'], size: 20, colors: ['#fff'] });
    } else if (m.type === 'dax') {
      audio.sfx('bonus');
      fx.glyphs(x, y, ['∑', 'ƒ', 'Δ', '÷', '$', '=', '()'], '#27d3ff');
      toast('🧮 DAX NIGHTMARE survived. Double points!', 'dax', 1800);
    } else if (m.type === 'refresh') {
      banner('SEMANTIC MODEL REFRESH SUCCESSFUL!', 'good', 1600);
      audio.sfx('bonus');
    } else if (m.type === 'ceo') {
      audio.sfx('bonus');
      toast('📋 KPI request declined. Please file a ticket. +' + pts, 'good', 2200);
    } else if (m.type === 'evil') {
      audio.sfx('victory'); shake(3); fx.confetti(x, y, 90); fx.powerBI(x, y);
      banner('EVIL NICOLAS DEFEATED! +1000', 'boss', 1900);
    } else if (m.type === 'daxboss') {
      audio.sfx('victory'); shake(3); fx.confetti(x, y, 120); fx.glyphs(x, y, ['∑', 'ƒ', 'Δ'], '#f2c811');
      banner('THE DAX MONSTER HAS BEEN CALCULATED!', 'boss', 2000);
    } else {
      fx.burst(x, y, { n: 14, speed: 5, colors: ['#f2c811', '#ff8c1a', '#fff'], size: 6 });
    }
    removeMole(i, 'hit');
    comboFx(mBefore, mNow, x, y);

    if (S.streak === 10 && !S.achievements.includes('Ten in a Row')) {
      S.achievements.push('Ten in a Row');
      toast('🏆 SECRET ACHIEVEMENT UNLOCKED: "Ten in a Row" — Nicolas Specialist', 'gold', 4200);
      fx.confetti(null, null, 70);
      audio.sfx('victory');
    }
  }

  function comboFx(before, now, x, y) {
    if (now > before) {
      audio.sfx('combo');
      floatText(x, y - 36, 'COMBO ×' + now, 'combo');
    }
  }

  /* ---------------------------------------------------------------- bosses */
  const bossAlive = () => holes.some((m) => m && m.boss && m.state === 'live');

  function checkBosses() {
    const S = G.S;
    if (G.final || G.frozen) return;
    if (!G.flags.final && G.gt >= 50000 && S.score >= FINAL_BOSS_SCORE) { startFinalBoss(); return; }
    if (bossAlive() || G.gt > 54000) return;
    if (!G.flags.boss1 && S.score >= 1000) {
      G.flags.boss1 = true;
      const m = spawn('evil', pickFreeHole());
      if (m) { banner('⚠ BOSS: EVIL NICOLAS ⚠', 'boss', 1800); audio.sfx('boss'); marker('Evil Nicolas', '#ff3b4e'); shake(2); }
    } else if (!G.flags.boss2 && G.flags.boss1 && S.score >= 2000) {
      G.flags.boss2 = true;
      const m = spawn('daxboss', pickFreeHole());
      if (m) { banner('⚠ BOSS: THE DAX MONSTER ⚠', 'boss', 1900); toast('Hit him 3 times!', 'dax', 2400); audio.sfx('boss'); marker('DAX Monster', '#7b4bff'); shake(2); }
    }
  }

  function setGiantPos(p) { giantEl.className = 'giant show pos' + p; }

  function startFinalBoss() {
    G.flags.final = true;
    G.final = { hp: 5, pos: 1 };
    G.S.spawned++;
    for (let i = 0; i < 9; i++) if (holes[i]) { const m = holes[i]; holes[i] = null; m.state = 'gone'; holeTok[i]++; moleEls[i].classList.remove('up', 'late'); tagEls[i].innerHTML = ''; }
    giantEl.innerHTML = chars.nicolas('evil giant', '💻');
    giantEl.className = 'giant show enter pos1';
    G.final.born = G.gt;
    banner('THE FINAL DATA QUALITY INCIDENT HAS ARRIVED.', 'boss', 2600);
    toast('☠ NICOLAS THE DATA DESTROYER — hit him 5 times!', 'err', 3400);
    audio.sfx('boss');
    marker('Final boss', '#ff3b4e');
    shake(3); flashRed();
    setTimeout(() => shake(3), 700);
  }

  function hitGiant(e) {
    const S = G.S, f = G.final;
    if (!f) return missClick(e);
    S.clicks++; S.hits++; S.streak++;
    S.maxStreak = Math.max(S.maxStreak, S.streak);
    S.maxMult = Math.max(S.maxMult, comboMult(S.streak));
    S.reactions.push(G.gt - f.born);
    f.hp--;
    addScore(300, 'Boss battles');
    floatText(e.clientX, e.clientY, '+300', 'pos big');
    audio.sfx('whack');
    shake(3);
    fx.burst(e.clientX, e.clientY, { n: 30, speed: 8, colors: ['#ff3b4e', '#f2c811', '#fff'], shape: 'rect', size: 8 });
    giantEl.classList.add('ouch');
    setTimeout(() => giantEl.classList.remove('ouch'), 260);
    if (f.hp <= 0) {
      S.killed++;
      addScore(2500, 'Boss battles');
      banner('NICOLAS THE DATA DESTROYER HAS BEEN RECONCILED! +2500', 'boss', 2600);
      audio.sfx('victory');
      fx.confetti(null, null, 160); fx.rain(80);
      giantEl.className = 'giant';
      G.final = null;
      S.timeline.push({ t: Math.round(G.gt), score: S.score });
    } else {
      f.pos = (f.pos + 1 + rint(0, 1)) % 3;
      setTimeout(() => { if (G && G.final) setGiantPos(f.pos); }, 200);
      banner(f.hp + ' HIT' + (f.hp === 1 ? '' : 'S') + ' LEFT', 'boss', 700);
    }
  }

  /* ---------------------------------------------------------------- incidents, requests, messages */
  function startIncident() {
    G.incidentActive = true;
    G.incidentUntil = G.gt + 8000;
    G.S.incidents++;
    marker('Incident', '#ff3b4e');
    $('#incident').classList.add('on');
    banner('PRODUCTION IS DOWN. EVERYONE PANIC!', 'alarm', 2400);
    audio.sfx('alarm');
    flashRed(); shake(2);
    toast('🚨 INCIDENT: Nicolas appears faster for 8 seconds!', 'err', 3000);
  }
  function endIncident() {
    G.incidentActive = false;
    $('#incident').classList.remove('on');
    toast('✅ Incident resolved. Root cause: Nicolas.', 'ok', 2600);
  }

  function startStakeholder() {
    G.stakeholderDone = true;
    G.frozen = true;
    G.popupLeft = 3800;
    marker('Stakeholder', '#f2c811');
    stage.classList.add('frozen');
    $('#popup-text').textContent = pick(WAN.STAKEHOLDER_REQUESTS);
    $('#popup').classList.add('open');
    audio.sfx('error');
  }
  function endFreeze() {
    if (!G.frozen) return;
    G.frozen = false;
    stage.classList.remove('frozen');
    $('#popup').classList.remove('open');
    G.boostUntil = G.gt + 8000;
    banner('Nicolas is now moving faster. Congratulations.', 'warn', 1800);
    audio.sfx('go');
  }
  $('#popup-ok').addEventListener('click', () => { if (G && G.frozen) endFreeze(); });

  function randomMessage() {
    let k;
    do { k = rint(0, WAN.RANDOM_MESSAGES.length - 1); } while (k === G.lastMsgIdx);
    G.lastMsgIdx = k;
    const text = WAN.RANDOM_MESSAGES[k];
    const live = holes.map((m, i) => (m && m.state === 'live' && DEFS[m.type].nic && !m.boss && m.type === 'normal' ? i : -1)).filter((i) => i >= 0);
    if (live.length && Math.random() < 0.45) say(pick(live), text, 2400, 'msg');
    else toast(text, Math.random() < 0.5 ? 'msg' : 'info', 3000);
  }

  function fakeEvent(kind) {
    if (kind === 'pbi') toast('⟳ Power BI: Scheduled refresh in progress… 99%… 99%… 99%…', 'pbi', 3600);
    else toast('⛔ Tableau is trying to connect… Connection refused. Good.', 'err', 3400);
  }

  /* ---------------------------------------------------------------- main loop */
  let lastTs = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(64, ts - lastTs || 16);
    lastTs = ts;
    if (!G) return;
    if (G.state === 'playing') {
      if (G.frozen) {
        G.popupLeft -= dt;
        if (G.popupLeft <= 0) endFreeze();
      } else {
        G.gt += dt;
        update();
      }
      renderHUD(dt);
    }
  }
  requestAnimationFrame(frame);

  function update() {
    const gt = G.gt;
    if (gt >= ROUND_MS) { finish(); return; }

    for (let i = 0; i < 9; i++) {
      const m = holes[i];
      if (!m || m.state !== 'live') continue;
      if (m.hopAt && gt >= m.hopAt && gt < m.hideAt) { hop(m, i); continue; }
      if (gt >= m.hideAt) { expire(m, i); continue; }
      if (DEFS[m.type].nic && (gt - m.born) / m.dur > 0.65 && !moleEls[i].classList.contains('late')) moleEls[i].classList.add('late');
    }

    if (!G.final && gt >= G.nextSpawn) {
      const lvl = level();
      let n = 1;
      if (Math.random() < 0.12 + 0.03 * lvl) n++;
      if (lvl >= 4 && Math.random() < 0.08) n++;
      for (let k = 0; k < n; k++) spawn(pickType());
      G.nextSpawn = gt + spawnInterval() * rnd(0.8, 1.2);
    }

    checkBosses();

    if (G.incidentActive && gt >= G.incidentUntil) endIncident();
    if (G.incidentChecks.length && gt >= G.incidentChecks[0]) {
      G.incidentChecks.shift();
      if (Math.random() < 0.75 && !G.final && !G.incidentActive) startIncident();
    }
    if (!G.stakeholderDone && gt >= G.stakeholderAt && !bossAlive() && !G.final && !G.incidentActive && gt < 52000) startStakeholder();

    if (gt >= G.nextMsg) { G.nextMsg = gt + rnd(7000, 10000); if (!G.final) randomMessage(); }
    for (const f of G.fakes) if (!f.done && gt >= f.at) { f.done = true; fakeEvent(f.kind); }

    const wantMode = G.final || bossAlive() ? 'boss' : G.incidentActive ? 'incident' : 'normal';
    if (audio.getMode() !== wantMode) audio.setMode(wantMode);
  }

  /* HUD */
  const hud = { time: $('#hud-time'), score: $('#hud-score'), combo: $('#hud-combo'), streak: $('#hud-streak'), acc: $('#hud-acc'), diff: $('#hud-diff'), pips: $('#hud-pips'), bar: $('#timebar') };
  for (let i = 0; i < 7; i++) hud.pips.appendChild(document.createElement('i'));
  function renderHUD(dt) {
    const S = G.S;
    const secs = Math.max(0, Math.ceil((ROUND_MS - G.gt) / 1000));
    if (hud.time.textContent !== String(secs)) {
      hud.time.textContent = secs;
      hud.time.parentElement.classList.toggle('low', secs <= 10);
    }
    G.displayScore += (S.score - G.displayScore) * Math.min(1, dt / 110);
    if (Math.abs(S.score - G.displayScore) < 1) G.displayScore = S.score;
    const ds = String(Math.round(G.displayScore));
    if (hud.score.textContent !== ds) hud.score.textContent = ds;
    const mult = comboMult(S.streak);
    hud.combo.textContent = '×' + mult;
    hud.combo.parentElement.classList.toggle('hot', mult > 1);
    hud.streak.textContent = S.streak;
    hud.acc.textContent = S.clicks ? Math.round((S.hits / S.clicks) * 100) + '%' : '—';
    const L = level() + (G.incidentActive ? 1 : 0);
    hud.diff.textContent = DIFF_NAMES[L - 1];
    hud.diff.parentElement.classList.toggle('hell', L >= 6);
    Array.from(hud.pips.children).forEach((p, i) => p.classList.toggle('on', i < L));
    hud.bar.style.width = Math.max(0, 100 - (G.gt / ROUND_MS) * 100) + '%';
  }
  hud.score.addEventListener('transitionend', () => {});

  /* ---------------------------------------------------------------- start / countdown / reset */
  function resetBoard() {
    holes.fill(null);
    for (let i = 0; i < 9; i++) { holeTok[i]++; tagTok[i]++; moleEls[i].className = 'mole'; moleEls[i].innerHTML = ''; tagEls[i].innerHTML = ''; }
    giantEl.className = 'giant';
    giantEl.innerHTML = '';
    toasts.innerHTML = '';
    bannerEl.className = 'banner';
    $('#incident').classList.remove('on');
    $('#popup').classList.remove('open');
    $('#pause-overlay').classList.remove('open');
    $('#screen-game').classList.remove('paused');
    stage.classList.remove('frozen', 'shake1', 'shake2', 'shake3');
    $('#cinematic').classList.remove('open');
    $('#countdown').classList.remove('open');
  }

  function stopTimers() {
    clearInterval(selectTimer);
    cdTimers.forEach(clearTimeout);
    cdTimers = [];
  }

  function updateSoundButtons() {
    const on = audio.isEnabled();
    $('#btn-sound').textContent = on ? '🔊 SOUND: ON' : '🔇 SOUND: OFF';
    $('#hud-mute').textContent = on ? '🔊' : '🔇';
    $('#hud-mute').setAttribute('aria-label', on ? 'Mute' : 'Unmute');
  }

  function beginRound() {
    stopTimers();
    resetBoard();
    G = newRound();
    G.state = 'countdown';
    $('#hud-player').textContent = `${playerName} vs ${chosen.toUpperCase()}`;
    show('screen-game');
    updateSoundButtons();
    renderHUD(16);
    const cd = $('#countdown'), num = $('#countdown-num');
    cd.classList.add('open');
    const seq = ['3', '2', '1', 'GO!'];
    seq.forEach((s, k) => {
      cdTimers.push(setTimeout(() => {
        num.textContent = s;
        num.classList.remove('pop'); void num.offsetWidth; num.classList.add('pop');
        audio.sfx(s === 'GO!' ? 'go' : 'tick');
        if (k === seq.length - 1) {
          cdTimers.push(setTimeout(() => {
            cd.classList.remove('open');
            G.state = 'playing';
            audio.startMusic('normal');
          }, 500));
        }
      }, k * 800));
    });
  }

  /* colleague selection: looks random, isn't */
  function startSelection() {
    stopTimers();
    show('screen-select');
    const slot = $('#slot-name'), status = $('#slot-status'), fine = $('#slot-fine'), skip = $('#slot-skip');
    fine.classList.remove('show');
    status.textContent = 'Randomly selecting a colleague…';
    slot.className = 'slot-name spinning';
    const names = colleagues.slice();
    let step = 0, total = 26, last = '';
    let finished = false;
    const land = () => {
      if (finished) return;
      finished = true;
      clearTimeout(selectTimer);
      chosen = WAN.selectColleague(colleagues);
      slot.textContent = chosen.toUpperCase();
      slot.className = 'slot-name landed';
      status.textContent = 'Randomly selected:';
      fine.classList.add('show');
      audio.sfx('victory');
      fx.confetti(null, null, 60);
      cdTimers.push(setTimeout(beginRound, 2200));
    };
    skip.onclick = () => { audio.sfx('click'); land(); };
    const tickSel = () => {
      if (finished) return;
      step++;
      if (step >= total) { land(); return; }
      let n;
      do { n = pick(names); } while (names.length > 1 && n === last);
      last = n;
      slot.textContent = n.toUpperCase();
      audio.sfx('tick');
      selectTimer = setTimeout(tickSel, 55 + step * step * 0.45);
    };
    tickSel();
  }

  /* ---------------------------------------------------------------- pause / restart / quit */
  function pauseGame() {
    if (!G || G.state !== 'playing') return;
    G.state = 'paused';
    $('#screen-game').classList.add('paused');
    $('#pause-overlay').classList.add('open');
    audio.pause();
  }
  function resumeGame() {
    if (!G || G.state !== 'paused') return;
    G.state = 'playing';
    $('#screen-game').classList.remove('paused');
    $('#pause-overlay').classList.remove('open');
    audio.resume();
  }
  function toHome() {
    stopTimers();
    audio.stopMusic();
    audio.resume();
    resetBoard();
    G = null;
    show('screen-home');
  }
  function restart() {
    audio.stopMusic();
    audio.resume();
    beginRound();
  }
  $('#hud-pause').addEventListener('click', () => { audio.sfx('click'); pauseGame(); });
  $('#pause-resume').addEventListener('click', () => { audio.sfx('click'); resumeGame(); });
  $('#pause-restart').addEventListener('click', () => { audio.sfx('click'); restart(); });
  $('#pause-quit').addEventListener('click', () => { audio.sfx('click'); toHome(); });
  $('#hud-restart').addEventListener('click', () => { audio.sfx('click'); restart(); });
  $('#hud-mute').addEventListener('click', () => { audio.unlock(); audio.toggle(); updateSoundButtons(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (e.target && /input|textarea/i.test(e.target.tagName)) return;
      if (G && G.state === 'playing') pauseGame();
      else if (G && G.state === 'paused') resumeGame();
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

  /* ---------------------------------------------------------------- end of round */
  function buildResult() {
    const S = G.S;
    const avg = S.reactions.length ? S.reactions.reduce((a, b) => a + b, 0) / S.reactions.length : null;
    const best = S.reactions.length ? Math.min(...S.reactions) : null;
    let bonus = 0;
    for (const k in S.pts) if (k !== 'Nicolas hits' && S.pts[k] > 0) bonus += S.pts[k];
    return {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: playerName, score: S.score, hits: S.hits, misses: S.misses, clicks: S.clicks, trapHits: S.trapHits,
      tableauAvoided: S.tableauAvoided, accuracy: S.clicks ? +((S.hits / S.clicks) * 100).toFixed(1) : 0,
      maxStreak: S.maxStreak, maxMult: S.maxMult, avgReaction: avg, bestReaction: best,
      removalRate: S.spawned ? +((S.killed / S.spawned) * 100).toFixed(1) : 0,
      spawned: S.spawned, killed: S.killed, escaped: S.escaped,
      pts: S.pts, timeline: S.timeline, markers: S.markers, incidents: S.incidents,
      incidentPoints: S.incidentPoints, incidentHits: S.incidentHits, achievements: S.achievements,
      goldenHits: S.goldenHits, bonusPoints: bonus, title: WAN.titleFor(S.score), date: Date.now(),
    };
  }

  function finish() {
    if (G.state !== 'playing' || G.finishing) return;
    G.finishing = true;
    G.state = 'ended';
    audio.stopMusic();
    audio.sfx('victory');
    G.S.timeline.push({ t: ROUND_MS, score: G.S.score });
    for (let i = 0; i < 9; i++) if (holes[i]) removeMole(i, 'gone');
    giantEl.className = 'giant';
    $('#incident').classList.remove('on');
    banner("TIME'S UP!", 'boss', 1700);
    renderHUD(16);
    const res = buildResult();
    const saved = WAN.dash.board.add(res);
    const ctx = {
      board: saved.list, rank: saved.rank,
      onAgain: () => restart(),
      onHome: () => toHome(),
    };
    setTimeout(() => {
      const steps = [];
      if (res.hits >= 10 && res.misses === 0 && res.trapHits === 0 && res.accuracy >= 100) steps.push(cineEaster);
      if (res.score < LOW_SCORE) steps.push((n) => cineLow(res)(n));
      const next = () => {
        const s = steps.shift();
        if (s) return s(next);
        showResults(res, ctx);
      };
      next();
    }, 1800);
  }

  function showResults(res, ctx) {
    $('#cinematic').classList.remove('open');
    WAN.dash.renderResults($('#results-root'), res, ctx);
    show('screen-results');
    if (ctx.rank <= 3 && res.score > 0) { fx.confetti(null, null, 120); fx.rain(60); audio.sfx('victory'); }
  }

  function cinematic(html, done, btn) {
    const c = $('#cinematic');
    c.innerHTML = html + `<button class="btn primary" id="cine-next">${btn || 'CONTINUE'}</button>`;
    c.classList.add('open');
    $('#cine-next').onclick = () => { audio.sfx('click'); c.classList.remove('open'); done(); };
  }
  function cineEaster(done) {
    audio.sfx('golden'); fx.confetti(null, null, 140);
    cinematic(`<div class="cine egg"><div class="egg-i">🏆</div>
      <h2>CONGRATULATIONS. YOU HAVE SUCCESSFULLY REMOVED NICOLAS FROM THE DATA MODEL.</h2>
      <p class="egg-2">Unfortunately, he has been reintroduced during the next refresh.</p>
      <div class="egg-nic">${chars.nicolas('normal', '☕')}</div></div>`, done);
  }
  function cineLow(res) {
    return function (done) {
      audio.sfx('laugh');
      cinematic(`<div class="cine low"><div class="dance">${chars.nicolas('golden', '☕')}</div>
        <h2>NICOLAS WINS.</h2>
        <p>You scored ${res.score}. Nicolas did a little dance and has been promoted to Senior Data Troublemaker.</p>
        <p class="fine">Please remember: you are supposed to whack HIM.</p></div>`, done, 'SEE THE DAMAGE REPORT');
    };
  }

  /* ---------------------------------------------------------------- menus, modals, name entry */
  function refreshNameList() {
    const names = Array.from(new Set(WAN.dash.board.load().map((e) => e.name)));
    $('#name-list').innerHTML = names.map((n) => `<option value="${esc(n)}">`).join('');
  }

  $('#btn-play').addEventListener('click', () => {
    audio.unlock(); audio.sfx('click');
    refreshNameList();
    $('#name-input').value = playerName;
    openModal('modal-name');
    setTimeout(() => $('#name-input').focus(), 50);
  });
  function startFromName() {
    let n = $('#name-input').value.trim().slice(0, 16);
    if (!n) n = 'Anonymous Analyst';
    playerName = n;
    WAN.store.set(WAN.STORAGE.player, n);
    closeModal('modal-name');
    audio.sfx('click');
    startSelection();
  }
  $('#name-go').addEventListener('click', startFromName);
  $('#name-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') startFromName(); });
  $('#name-cancel').addEventListener('click', () => closeModal('modal-name'));
  $('#btn-how').addEventListener('click', () => { audio.unlock(); audio.sfx('click'); openModal('modal-how'); });
  $('#how-close').addEventListener('click', () => closeModal('modal-how'));
  $('#btn-lb').addEventListener('click', () => {
    audio.unlock(); audio.sfx('click');
    WAN.dash.renderLeaderboardPage($('#lb-root'), { onBack: () => show('screen-home') });
    show('screen-lb');
  });
  $('#btn-sound').addEventListener('click', () => { audio.unlock(); audio.toggle(); updateSoundButtons(); audio.sfx('click'); });
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

  /* colleague editor */
  function renderColleagues() {
    $('#col-list').innerHTML = colleagues.map((c, i) => {
      const locked = c === WAN.MAIN_CHARACTER;
      return `<li class="${locked ? 'locked' : ''}"><span>${esc(c)}</span>${locked
        ? '<em title="Business requirement">🔒 always selected</em>'
        : `<button data-rm="${i}" aria-label="Remove ${esc(c)}">✕</button>`}</li>`;
    }).join('');
    $$('[data-rm]', $('#col-list')).forEach((b) => b.addEventListener('click', () => {
      colleagues.splice(+b.dataset.rm, 1);
      WAN.colleagues.save(colleagues);
      renderColleagues();
    }));
  }
  function addColleague() {
    const inp = $('#col-input');
    const n = inp.value.trim().slice(0, 24);
    if (!n) return;
    if (colleagues.some((c) => c.toLowerCase() === n.toLowerCase())) { inp.value = ''; return; }
    if (colleagues.length >= 20) return;
    colleagues.push(n);
    WAN.colleagues.save(colleagues);
    inp.value = '';
    renderColleagues();
  }
  $('#btn-colleagues').addEventListener('click', () => { audio.unlock(); audio.sfx('click'); renderColleagues(); openModal('modal-col'); });
  $('#name-edit-col').addEventListener('click', () => { renderColleagues(); openModal('modal-col'); });
  $('#col-add').addEventListener('click', addColleague);
  $('#col-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') addColleague(); });
  $('#col-reset').addEventListener('click', () => { colleagues = WAN.DEFAULT_COLLEAGUES.slice(); WAN.colleagues.save(colleagues); renderColleagues(); });
  $('#col-close').addEventListener('click', () => closeModal('modal-col'));

  /* home hero: three Nicolases peeking out of holes */
  (function hero() {
    const el = $('#hero');
    if (!el) return;
    const v = [['normal', '☕', 'd1'], ['golden', '💻', 'd2'], ['evil', '☕', 'd3']];
    el.innerHTML = v.map(([variant, prop, d]) => `<div class="hole hero-hole"><div class="mole-wrap"><div class="mole up peek ${d}">${chars.nicolas(variant, prop)}</div></div></div>`).join('');
  })();

  updateSoundButtons();

  /* handy for debugging / tests */
  WAN._debug = { get G() { return G; }, holes, DEFS, spawn: (t, i) => spawn(t, i), hitMole, startSelection, beginRound };
})();
