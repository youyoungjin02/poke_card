/* ===== 스킨: 슬리브 · 덱 케이스 · 코인 · 플레이 매트 (모두 이 앱에서 직접 만든 디자인) ===== */
const STAR = (x, y, r = .6, a = .9) => `radial-gradient(circle at ${x}% ${y}%,rgba(255,255,255,${a}) 0 ${(+r * 2.6).toFixed(1)}px,transparent ${(+r * 2.6 + 1).toFixed(1)}px)`;
const STARS = n => { let s = [], seed = n * 9301 + 49297; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 26; i++) s.push(STAR((rnd() * 100).toFixed(1), (rnd() * 100).toFixed(1), (.25 + rnd() * .55).toFixed(2), (.45 + rnd() * .55).toFixed(2))); return s.join(','); };
const SKINS = {
  sleeve: [
    { id: 'classic', name: '클래식 블루', edge: '#13265a', bg: 'radial-gradient(circle at 50% 50%,#ffd75a 0 9%,#f0a020 9.5% 12%,#1c2d64 12.5% 15%,transparent 15.5%),radial-gradient(circle at 50% 50%,transparent 0 30%,rgba(255,255,255,.08) 30.5% 32%,transparent 32.5%),repeating-linear-gradient(45deg,#203f8e 0 7%,#1a3577 7% 14%)' },
    { id: 'crimson', name: '크림슨 다이아', edge: '#5a0f12', bg: 'radial-gradient(circle at 50% 50%,#ffe7a1 0 6%,#d49a2a 6.5% 9%,transparent 9.5%),repeating-linear-gradient(45deg,transparent 0 9%,rgba(255,214,120,.35) 9% 9.6%),repeating-linear-gradient(-45deg,transparent 0 9%,rgba(255,214,120,.35) 9% 9.6%),radial-gradient(circle at 50% 40%,#c0282d,#7c1217 75%)' },
    { id: 'galaxy', name: '갤럭시 나이트', edge: '#151033', bg: STARS(3) + ',radial-gradient(ellipse at 30% 30%,rgba(160,90,255,.55),transparent 55%),radial-gradient(ellipse at 75% 70%,rgba(40,140,255,.45),transparent 55%),linear-gradient(160deg,#0b0a24,#1b1150 60%,#0a0a1e)' },
    { id: 'forest', name: '포레스트 리프', edge: '#103a1c', bg: 'radial-gradient(ellipse 18% 9% at 30% 25%,#7fd36a 0 60%,transparent 62%),radial-gradient(ellipse 18% 9% at 70% 48%,#5fbf57 0 60%,transparent 62%),radial-gradient(ellipse 18% 9% at 35% 72%,#8de07a 0 60%,transparent 62%),repeating-linear-gradient(120deg,rgba(255,255,255,.05) 0 3%,transparent 3% 8%),linear-gradient(170deg,#1f6b34,#0f3f20)' },
    { id: 'sakura', name: '벚꽃 핑크', edge: '#8a3a5f', bg: 'radial-gradient(circle at 25% 22%,#fff 0 2.5%,#ffc4dc 3% 6%,transparent 6.5%),radial-gradient(circle at 72% 40%,#fff 0 2%,#ffb3d1 2.5% 5%,transparent 5.5%),radial-gradient(circle at 40% 70%,#fff 0 2.5%,#ffc4dc 3% 6%,transparent 6.5%),radial-gradient(circle at 78% 82%,#fff 0 1.5%,#ffb3d1 2% 4%,transparent 4.5%),linear-gradient(165deg,#ff9cc2,#e0659a 70%,#c24d82)' },
    { id: 'carbon', name: '카본 네온', edge: '#00e5ff', bg: 'linear-gradient(90deg,transparent 46%,rgba(0,229,255,.75) 48% 52%,transparent 54%),repeating-conic-gradient(#1b1f24 0 25%,#262b31 0 50%) 0 0/8% 5.7%' },
    { id: 'gold', name: '골드 프리미엄', edge: '#6b4c0c', bg: 'radial-gradient(circle at 50% 50%,#fff8d5 0 7%,transparent 7.5%),conic-gradient(from 0deg at 50% 50%,#6b4c0c,#f6d66b,#a87b1c,#ffe9a3,#8a6214,#f6d66b,#6b4c0c)' },
    { id: 'holo', name: '홀로 레인보우', edge: '#d9d9e8', holo: 1, bg: 'linear-gradient(125deg,rgba(255,255,255,.0) 30%,rgba(255,255,255,.55) 45%,rgba(255,255,255,0) 60%),conic-gradient(from 30deg at 50% 50%,#ff7eb3,#ffd36e,#8cff98,#6ee7ff,#a78bfa,#ff7eb3)' }
  ],
  case: [
    { id: 'navy', name: '네이비 하드', c1: '#24427f', c2: '#14254a', trim: '#ffcb2f' },
    { id: 'crimson', name: '크림슨 레더', c1: '#a52a2e', c2: '#5e1216', trim: '#f2d28b' },
    { id: 'emerald', name: '에메랄드', c1: '#1f8a5b', c2: '#0e4a31', trim: '#c9f5dd' },
    { id: 'violet', name: '바이올렛 글로시', c1: '#7a45c9', c2: '#3c1d72', trim: '#e3d2ff' },
    { id: 'pearl', name: '화이트 펄', c1: '#f4f3ee', c2: '#bdbcb5', trim: '#8a8fa3', ink: '#2a2d38' },
    { id: 'gold', name: '골드 메탈', c1: '#e8c25c', c2: '#8d6517', trim: '#fff3c4', ink: '#3a2a00' },
    { id: 'carbon', name: '카본 블랙', c1: '#2b3036', c2: '#111418', trim: '#00e5ff' }
  ],
  coin: [
    { id: 'gold', name: '골드 스타', h: 'radial-gradient(circle at 35% 30%,#fff6c4,#ffcb2f 45%,#b97f00)', t: 'radial-gradient(circle at 35% 30%,#f5e6b0,#c9a23a 50%,#7a5a08)', ink: '#5a3d00', em: 'star' },
    { id: 'silver', name: '실버 문', h: 'radial-gradient(circle at 35% 30%,#ffffff,#c9d2da 45%,#6f7b87)', t: 'radial-gradient(circle at 35% 30%,#e9edf1,#9aa6b2 50%,#56616c)', ink: '#2e3a46', em: 'moon' },
    { id: 'ruby', name: '루비 플레임', h: 'radial-gradient(circle at 35% 30%,#ffd0c2,#ef4a3a 45%,#8f1610)', t: 'radial-gradient(circle at 35% 30%,#f2b3a8,#b53328 50%,#5e0e0a)', ink: '#fff2e8', em: 'flame' },
    { id: 'sapphire', name: '사파이어 드롭', h: 'radial-gradient(circle at 35% 30%,#d6efff,#3d9be3 45%,#0d4a8a)', t: 'radial-gradient(circle at 35% 30%,#bcdcf5,#2f78b4 50%,#0a345f)', ink: '#f0fbff', em: 'drop' },
    { id: 'emerald', name: '에메랄드 리프', h: 'radial-gradient(circle at 35% 30%,#dcffd6,#4cc06a 45%,#11602a)', t: 'radial-gradient(circle at 35% 30%,#c0ecc8,#2f8f4c 50%,#0b4420)', ink: '#f2fff4', em: 'leaf' },
    { id: 'thunder', name: '썬더 볼트', h: 'radial-gradient(circle at 35% 30%,#fff9c9,#f2c62f 45%,#9c7400)', t: 'radial-gradient(circle at 35% 30%,#4a4a4a,#262626 50%,#0d0d0d)', ink: '#1a1400', em: 'bolt' }
  ],
  mat: [
    { id: 'galaxy', name: '은하 소용돌이', bg: STARS(7) + ',radial-gradient(circle at 50% 50%,#000 0 9%,rgba(10,6,30,.9) 14%,transparent 30%),conic-gradient(from 0deg at 50% 50%,#3a2a8c,#5b4fd0,#271a6b,#6a5ad8,#2c1f74,#4b3fb8,#3a2a8c),radial-gradient(circle,#4b3fb8,#120a33)', line: 'rgba(255,255,255,.18)' },
    { id: 'abyss', name: '심해 청록', bg: 'radial-gradient(circle at 50% 50%,rgba(255,255,255,.06) 0 20%,transparent 20.3%),radial-gradient(ellipse at 50% 50%,#13627a 0,#0a3442 70%,#061f28)', line: 'rgba(255,255,255,.16)' },
    { id: 'field', name: '스타디움 필드', bg: 'linear-gradient(90deg,transparent 49.7%,rgba(255,255,255,.55) 49.8% 50.2%,transparent 50.3%),radial-gradient(circle at 50% 50%,transparent 0 13%,rgba(255,255,255,.5) 13.3% 13.8%,transparent 14.1%),repeating-linear-gradient(90deg,#2e8a3e 0 10%,#277a36 10% 20%)', line: 'rgba(255,255,255,.35)' },
    { id: 'volcano', name: '볼케이노', bg: 'radial-gradient(ellipse at 20% 80%,rgba(255,120,30,.55),transparent 40%),radial-gradient(ellipse at 80% 20%,rgba(255,80,20,.45),transparent 40%),repeating-linear-gradient(115deg,transparent 0 7%,rgba(255,110,40,.22) 7% 7.6%,transparent 7.6% 15%),radial-gradient(circle,#4a1408,#1a0603)', line: 'rgba(255,190,140,.22)' },
    { id: 'snow', name: '스노우필드', bg: STARS(11) + ',radial-gradient(ellipse at 50% 0%,rgba(255,255,255,.65),transparent 60%),linear-gradient(180deg,#bfe3f7,#7fb9db 60%,#5d97bf)', line: 'rgba(20,60,100,.28)' },
    { id: 'neon', name: '네온 그리드', bg: 'repeating-linear-gradient(0deg,rgba(255,0,200,.35) 0 1px,transparent 1px 8%),repeating-linear-gradient(90deg,rgba(0,229,255,.35) 0 1px,transparent 1px 6%),radial-gradient(ellipse at 50% 50%,#2a0d47,#0a0418 75%)', line: 'rgba(0,229,255,.35)' },
    { id: 'sunset', name: '선셋 비치', bg: 'radial-gradient(circle at 50% 38%,#ffe38a 0 10%,rgba(255,170,90,.7) 16%,transparent 30%),linear-gradient(180deg,#ff8f6b 0,#f06292 38%,#3b6fd1 50%,#2b5bb5 70%,#e8cf9a 72%,#d9b77a)', line: 'rgba(255,255,255,.3)' }
  ]
};
const SKIN_KO = { sleeve: '슬리브', case: '덱 케이스', coin: '코인', mat: '플레이 매트' };
const EMBLEM = {
  star: 'M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z',
  moon: 'M15 2a10 10 0 1 0 7 17A8 8 0 1 1 15 2z',
  flame: 'M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z',
  drop: 'M12 2s7 8 7 13a7 7 0 0 1-14 0c0-5 7-13 7-13z',
  leaf: 'M20 4C9 4 4 9 4 16c0 2 1 4 1 4s1-6 9-9c-6 4-7 8-7 9 9 0 13-7 13-16z',
  bolt: 'M13 2L4 14h6l-1 8 9-12h-6z'
};
const skinOf = (k, id) => SKINS[k].find(x => x.id === id) || SKINS[k][0];
(function injectSkinCSS() {
  let css = '';
  for (const s of SKINS.sleeve) css += `.sl-${s.id} .cd.back,.cd.back.sl-${s.id}.sl-${s.id}{background:${s.bg}}.sl-${s.id} .cd.back::after,.cd.back.sl-${s.id}.sl-${s.id}::after{border-color:${s.edge}}` + (s.holo ? `.sl-${s.id} .cd.back,.cd.back.sl-${s.id}.sl-${s.id}{background-size:200% 200%,100% 100%;animation:holo 6s linear infinite}` : '');
  for (const s of SKINS.case) css += `.cs-${s.id}{--c1:${s.c1};--c2:${s.c2};--trim:${s.trim};--cki:${s.ink || '#fff'}}`;
  for (const s of SKINS.coin) css += `.cn-${s.id}{--cn1:${s.h};--cn2:${s.t};--cnk:${s.ink}}`;
  for (const s of SKINS.mat) css += `.mt-${s.id}{--matbg:${s.bg};--matline:${s.line}}`;
  const el = document.createElement('style'); el.textContent = css; document.head.appendChild(el);
})();
/* 덱별 슬리브·케이스, 전역 코인·매트 */
function deckSkin(d) {
  const S = App.settings; S.deckSkin = S.deckSkin || {}; const x = (d && S.deckSkin[d.id]) || {};
  return { sleeve: x.sleeve || 'classic', case: x.case || 'navy', coin: (S.skin && S.skin.coin) || 'gold', mat: (S.skin && S.skin.mat) || 'galaxy' };
}
function autoSkin(d, avoid) {
  let h = 0; for (const ch of (d && d.name) || 'x') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pick = (k, no) => { const l = SKINS[k].filter(x => x.id !== no); return l[h % l.length].id; };
  return { sleeve: pick('sleeve', avoid && avoid.sleeve), case: pick('case', avoid && avoid.case), coin: pick('coin', avoid && avoid.coin), mat: pick('mat', avoid && avoid.mat) };
}
const pSkin = p => (App.skins && App.skins[p]) || { sleeve: 'classic', case: 'navy', coin: 'gold', mat: 'galaxy' };
function coinHTML(id, cls = '') {
  const s = skinOf('coin', id);
  return `<div class="coin cn-${s.id} ${cls}"><div class="cf-h"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${EMBLEM[s.em]}"/></svg></div><div class="cf-t"><span>뒤</span></div></div>`;
}
function keyCard(d) {
  if (!d || !d.cards || !d.cards.length) return null;
  const pk = d.cards.filter(([id]) => DB[id] && DB[id].s === 'P');
  const sc = ([id, q]) => q + (has(DB[id], 'ex') ? 5 : 0) + (has(DB[id], 'MEGA') ? 3 : 0) + (has(DB[id], 'Stage 2') ? 2 : 0);
  const best = pk.sort((a, b) => sc(b) - sc(a))[0];
  return best ? best[0] : d.cards[0][0];
}
function caseHTML(d, caseId, cls = '', hidden) {
  const kc = hidden ? null : keyCard(d);
  return `<div class="dcase cs-${skinOf('case', caseId).id} ${cls}"><div class="dc-box"><div class="dc-top"></div><div class="dc-side"></div><div class="dc-front"><div class="dc-win ${kc ? '' : 'shut'}">${kc ? face(kc, 'kc') : ''}</div><div class="dc-lbl">${esc(d ? d.name : '')}</div></div></div></div>`;
}
function swatchHTML(kind, id, on) {
  const s = skinOf(kind, id);
  let pv = '';
  if (kind === 'sleeve') pv = `<div class="cd back sl-${s.id}"></div>`;
  else if (kind === 'coin') pv = coinHTML(s.id, 'sw');
  else if (kind === 'mat') pv = `<div class="matsw mt-${s.id}"></div>`;
  else pv = `<div class="dcase cs-${s.id} mini"><div class="dc-box"><div class="dc-top"></div><div class="dc-side"></div><div class="dc-front"><div class="dc-win"></div><div class="dc-lbl"></div></div></div></div>`;
  return `<button class="sw ${on ? 'on' : ''}" data-sw="${kind}:${s.id}" aria-pressed="${on}" title="${esc(s.name)}">${pv}<span>${esc(s.name)}</span></button>`;
}

/* ===== 대전 준비 화면 ===== */
function openPrep(o) {
  const S = App.settings;
  let deckId = o.deckId && deckById(o.deckId) ? o.deckId : (S.lastDeck && deckById(S.lastDeck) ? S.lastDeck : META[0].id);
  let sk = deckSkin(deckById(deckId)), tab = 'sleeve';
  const ok = d => validateDeck(d.cards).ok;
  const draw = () => {
    const d = deckById(deckId);
    $('#prep').innerHTML = `<div class="prep-in">
      <header class="prep-h"><button class="sm" data-pp="back">‹ 로비</button><h2>대전 준비 <small>${esc(o.title)}</small></h2><span class="sp"></span><button class="pri" data-pp="go">${esc(o.goLabel || '대전 시작')} ›</button></header>
      <div class="prep-b">
        <section class="prep-stage mt-${sk.mat}" aria-label="미리보기">
          <div class="pst-mat"></div>
          <div class="pst-row">${caseHTML(d, sk.case, 'big')}
            <div class="pst-stack sl-${sk.sleeve}">${back()}${back()}${back()}</div>
            ${coinHTML(sk.coin, 'big spin')}</div>
          <p class="pst-name">${esc(d.name)} <span class="mute">${deckCount(d)}장${ok(d) ? '' : ' · 규칙 미충족'}</span></p>
        </section>
        <section class="prep-side">
          <h3>덱 선택</h3>
          <div class="prep-decks">${allDecks().map(x => `<button class="pdeck ${x.id === deckId ? 'on' : ''}" data-dk="${x.id}" title="${esc(x.name)}">${caseHTML(x, deckSkin(x).case, 'mini')}<span>${esc(x.name)}</span>${x.meta ? '<small>메타</small>' : ''}</button>`).join('')}</div>
          <div class="ptabs" role="tablist">${Object.keys(SKIN_KO).map(k => `<button role="tab" class="chip ${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-tab="${k}">${SKIN_KO[k]}</button>`).join('')}</div>
          <p class="mute pnote">${tab === 'sleeve' || tab === 'case' ? '슬리브와 덱 케이스는 이 덱에 저장돼요.' : '코인과 플레이 매트는 모든 대전에 적용돼요.'}</p>
          <div class="swgrid">${SKINS[tab].map(s => swatchHTML(tab, s.id, sk[tab] === s.id)).join('')}</div>
          ${o.extra ? `<div class="prep-extra">${o.extra}</div>` : ''}
        </section></div></div>`;
    $$('[data-dk]').forEach(b => b.onclick = () => { deckId = b.dataset.dk; sk = deckSkin(deckById(deckId)); draw(); });
    $$('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
    $$('[data-sw]').forEach(b => b.onclick = () => { const [k, v] = b.dataset.sw.split(':'); sk[k] = v; save(); draw(); });
    $('[data-pp="back"]').onclick = close;
    $('[data-pp="go"]').onclick = () => { save(); S.lastDeck = deckId; saveSettings(); const d = deckById(deckId); close(); o.onStart(d, Object.assign({}, sk)); };
    if (o.bind) o.bind();
  };
  const save = () => { S.deckSkin = S.deckSkin || {}; S.deckSkin[deckId] = { sleeve: sk.sleeve, case: sk.case }; S.skin = { coin: sk.coin, mat: sk.mat }; saveSettings(); };
  const close = () => { const p = $('#prep'); if (p) p.remove(); document.removeEventListener('keydown', esck); };
  const esck = e => { if (e.key === 'Escape' && !$('#modal')) close(); };
  let el = $('#prep'); if (!el) { el = document.createElement('div'); el.id = 'prep'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '대전 준비'); document.body.appendChild(el); }
  document.addEventListener('keydown', esck);
  draw();
}

/* ===== 연출 (애니메이션) — 모두 짧고 빠르게 ===== */
const FX = { q: [], busy: false, prev: null, hand: null, skip: false, inflight: new Set(), R: null, overShown: false };
const TYPE_COLOR = { G: '#63d46a', R: '#ff6a3a', W: '#47a8ff', L: '#ffd84a', P: '#c27dff', F: '#e0894a', D: '#8f74ff', M: '#b9c6d2', N: '#e3b94a', C: '#f0efe6', Y: '#ff9fd2' };
const reduceMotion = () => false; /* 기기의 '동작 줄이기'와 무관하게 앱 설정(☰ → 연출)으로만 끔 */
const fxSpeed = () => (isAI() && App.settings.aiSpeed === 'fast') ? .55 : isAI() && App.settings.aiSpeed === 'slow' ? 1.25 : 1;
const fxOn = () => !reduceMotion() && !App.settings.fxOff;
const fxLayer = () => $('#fxl');
const ctr = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
function fxEl(cls, html, css) { const L = fxLayer(); if (!L) return null; const e = document.createElement('div'); e.className = cls; if (html) e.innerHTML = html; if (css) Object.assign(e.style, css); L.appendChild(e); return e; }
const later = (ms, fn) => setTimeout(fn, ms * fxSpeed());
function fxQueue(fn, ms) { FX.q.push([fn, ms]); if (!FX.busy) fxNext(); }
function fxNext() { const it = FX.q.shift(); if (!it) { FX.busy = false; return; } FX.busy = true; let ms = it[1]; try { const r = it[0](); if (typeof r === 'number') ms = r; } catch (e) { } setTimeout(fxNext, ms * fxSpeed()); }
function fxPending() { return FX.q.reduce((s, x) => s + x[1], 0) * fxSpeed(); }

/* ---- 상태 스냅샷: 카드 위치(구역) · 포켓몬 상태 · 덱 순서 ---- */
function fxSnapshot() {
  const st = ST(); if (!st) return null;
  const zm = {}, slots = {};
  for (let p = 0; p < 2; p++) {
    const P = st.players[p];
    for (const i of P.hand) zm[i] = 'h' + p; for (const i of P.deck) zm[i] = 'd' + p; for (const i of P.discard) zm[i] = 'x' + p;
    for (const i of P.prizes) zm[i] = 'z' + p; for (const i of P.lost) zm[i] = 'l' + p;
    for (const s of allSlots(st, p)) {
      for (const i of s.pk.concat(s.en, s.tl)) zm[i] = 'S:' + s.sid;
      slots[s.sid] = { p, dmg: s.dmg, en: s.en.length, pk: s.pk.length, top: st.cards[s.pk[s.pk.length - 1]], cond: Object.keys(s.cond || {}).filter(k => COND_KO[k]), act: P.active === s };
    }
  }
  if (st.stadium) zm[st.stadium.iid] = 'st';
  return { zm, slots, decks: [st.players[0].deck.slice(), st.players[1].deck.slice()], phase: st.phase, turn: st.turn, cur: st.cur, stad: st.stadium ? st.cards[st.stadium.iid] : null, winner: st.winner };
}
function fxCapture() {
  const R = { iid: {}, sid: {}, zone: {} }, g = e => e && e.getBoundingClientRect();
  $$('#hand .hc[data-iid]').forEach(e => { R.iid[e.dataset.iid] = g(e); });
  $$('#mat .slot[data-sid]').forEach(e => { R.sid[e.dataset.sid] = g(e); });
  for (let p = 0; p < 2; p++) {
    const q = s => $(`#mat .ps[data-p="${p}"] ${s}`);
    R.zone['d' + p] = g(q('.pl.deck')); R.zone['x' + p] = g(q('.pl.disc')); R.zone['z' + p] = g(q('.prz')); R.zone['l' + p] = R.zone['d' + p];
    const oh = q('.ohand'); R.zone['h' + p] = oh ? g(oh) : g($('#hand'));
  }
  R.zone.st = g($('#mat .stad'));
  return R;
}
function zoneRect(R, z, iid, me) {
  if (!R || !z) return null;
  if (z[0] === 'S') return R.sid[z.slice(2)] || null;
  if (z[0] === 'h' && +z[1] === me) { if (R.iid[iid]) return R.iid[iid]; const h = $('#hand').getBoundingClientRect(); return { left: h.left + h.width / 2 - 40, top: innerHeight - 60, width: 80, height: 112 }; }
  if (z[0] === 'h') { const r = R.zone[z]; return r ? { left: r.left + r.width / 2 - 30, top: Math.min(r.top, 0) - 40, width: 60, height: 84 } : { left: innerWidth / 2 - 30, top: -90, width: 60, height: 84 }; }
  return R.zone[z] || null;
}
const visibleZone = (z, p) => z && (z[0] === 'x' || z[0] === 'S' || z === 'st' || (z[0] === 'h' && canSee(+z[1])));
/* 날아가는 카드 */
function flyCard(cid, from, to, o = {}) {
  if (!from || !to) return 0;
  const L = fxLayer(); if (!L) return 0;
  const w0 = Math.max(30, from.width), h0 = w0 * 88 / 63;
  const tw = Math.max(30, Math.min(to.width, (to.height || to.width * 1.4) * .716));
  const e = document.createElement('div'); e.className = 'flyer' + (o.sleeve ? ' sl-' + o.sleeve : '');
  e.style.left = (from.left + from.width / 2 - w0 / 2) + 'px'; e.style.top = (from.top + (from.height || h0) / 2 - h0 / 2) + 'px'; e.style.width = w0 + 'px';
  e.innerHTML = o.face && DB[cid] ? face(cid, '', 'style="--w:100%"') : back('', 'style="--w:100%"');
  e.style.opacity = '0'; L.appendChild(e);
  const a = ctr(from), b = ctr(to), dx = b.x - a.x, dy = b.y - a.y, s = tw / w0, lift = Math.min(120, Math.hypot(dx, dy) * .18);
  const dur = (o.dur || 420) * fxSpeed(), delay = (o.delay || 0) * fxSpeed(), rot = o.rot != null ? o.rot : (dx > 0 ? 8 : -8);
  const an = e.animate([
    { opacity: 1, transform: 'translate(0,0) scale(1) rotate(0deg)' },
    { opacity: 1, transform: `translate(${dx * .5}px,${dy * .5 - lift}px) scale(${(1 + s) / 2 * 1.08}) rotate(${rot}deg)`, offset: .5 },
    { opacity: o.fade ? 0 : 1, transform: `translate(${dx}px,${dy}px) scale(${s}) rotate(0deg)` }], { duration: dur, delay, easing: 'cubic-bezier(.3,.7,.25,1)', fill: 'forwards' });
  if (o.snd !== false) sfx(o.snd || 'swish', { delay: delay / 1000, gap: .045, vol: o.svol || .8, pitch: .9 + Math.random() * .25 });
  an.onfinish = () => { e.remove(); if (o.lsnd !== false) sfx(o.lsnd || 'place', { vol: o.lvol || .55, gap: .04 }); o.land && o.land(); };
  return delay + dur;
}
function landPulse(el, cls = 'landed') { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 500); }
function pulseSlot(sid, cls, ms = 900) { const e = $(`#mat .slot[data-sid="${sid}"]`); if (!e) return; e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); setTimeout(() => e.classList.remove(cls), ms); }
const slotEl = sid => $(`#mat .slot[data-sid="${sid}"]`);
const slotRect = sid => { const e = slotEl(sid); return e && e.getBoundingClientRect(); };
function floatText(rect, text, cls) {
  if (!rect) return; const e = fxEl('ftx ' + cls, '', { left: (rect.left + rect.width / 2) + 'px', top: (rect.top + rect.height * .35) + 'px' });
  if (e) { e.textContent = text; later(1150, () => e.remove()); }
}
/* 데미지 카운터가 하나씩 쌓임 */
function dropCounters(sid, d) {
  const r = slotRect(sid); if (!r) return; const n = Math.min(12, Math.round(d / 10));
  for (let i = 0; i < n; i++) sfx('counter', { delay: (i * 40 + 300) * fxSpeed() / 1000, gap: 0, pitch: 1 + i * .03 });
  for (let i = 0; i < n; i++) {
    const big = d >= 100 && i < Math.floor(d / 100) && n > 4;
    const e = fxEl('dctr' + (big ? ' big' : ''), big ? '100' : '10', { left: (r.left + r.width * (.25 + Math.random() * .5)) + 'px', top: (r.top + r.height * (.3 + Math.random() * .35)) + 'px', animationDelay: (i * 40 * fxSpeed()) + 'ms', animationDuration: (520 * fxSpeed()) + 'ms' });
    if (e) later(600 + i * 40, () => e.remove());
  }
  later(Math.min(n, 12) * 40 + 380, () => { const el = slotEl(sid); if (el) landPulse($('.dmg', el), 'pop'); });
}
/* ---- 큰 연출 ---- */
function introSplash() {
  const st = ST(), me = viewerP(), op = 1 - me;
  const pc = p => `<div class="vs-p ${p === me ? 'me' : 'op'}">${caseHTML({ name: p === me ? st.players[p].deckName : '', cards: p === me ? deckCardsOf(st, p) : [] }, pSkin(p).case, 'mini', p !== me)}<b>${esc(st.players[p].name)}</b></div>`;
  sfx('vs');
  const e = fxEl('intro', `${pc(op)}<div class="vs-x">VS</div>${pc(me)}<div class="vs-t">대전 시작!</div>`);
  if (e) later(1500, () => { e.classList.add('out'); later(350, () => e.remove()); });
  return 1350;
}
function endSplash() {
  const st = ST(), me = viewerP(), w = st.winner;
  const kind = w < 0 ? 'draw' : (isSolo() ? 'win' : w === me ? 'win' : 'lose');
  const title = w < 0 ? '무승부' : isSolo() ? `${st.players[w].name} 승리!` : w === me ? '승리!' : '패배';
  bgmStop(); sfx(kind === 'lose' ? 'lose' : 'win');
  const e = fxEl('endfx ' + kind, `<div class="rays"></div><b>${esc(title)}</b><small>${esc(st.reason || '')}</small>${kind === 'win' ? Array.from({ length: 26 }, (_, i) => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * .6).toFixed(2)}s;--c:${['#ffcb2f', '#47a8ff', '#ff6a5a', '#63d46a', '#c27dff'][i % 5]};--r:${Math.round(Math.random() * 360)}deg"></i>`).join('') : ''}`);
  if (e) setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 400); }, 2600);
  return 900;
}
function turnBanner(l, prevCur) {
  const st = ST(), p = l.p, mine = canAct(p) && !isSolo();
  const txt = isSolo() ? `${st.players[p].name}의 차례` : mine ? '나의 차례' : '상대의 차례';
  const ended = prevCur != null && prevCur !== p ? `<em>${esc(isSolo() ? st.players[prevCur].name : canAct(prevCur) ? '나의' : '상대의')} 턴 종료</em>` : '';
  sfx(p === viewerP() ? 'turnMe' : 'turnOp');
  const e = fxEl('tbanner ' + (p === viewerP() ? 'me' : 'op'), `<div>${ended}<small>${st.turn}턴</small><b>${esc(txt)}</b></div>`);
  if (e) later(1250, () => e.remove());
  const side = $(`#mat .ps[data-p="${p}"] .bench`); if (side) landPulse(side, 'turnglow');
  return 820;
}
function coinFlip(l) {
  const r = (l.r || 'H').slice(0, 10), id = pSkin(l.p >= 0 ? l.p : viewerP()).coin;
  const w = fxEl('coinfx', `<div class="crow">${r.split('').map(() => coinHTML(id)).join('')}</div><div class="cres">${r.length > 1 ? `앞면 ${r.split('').filter(x => x === 'H').length} / ${r.length}` : (r === 'H' ? '앞면!' : '뒷면')}</div><p>${esc(l.m.replace(/^🪙\s*/, ''))}</p>`);
  if (!w) return 0;
  const sp = fxSpeed(); sfx('coinUp');
  r.split('').forEach((x, i) => sfx(x === 'H' ? 'coinH' : 'coinT', { delay: (760 + i * 70) * sp / 1000, gap: 0 }));
  $$('.coin', w).forEach((c, i) => { const end = 360 * 4 + (r[i] === 'T' ? 180 : 0); c.animate([{ transform: 'translateY(0) rotateX(0deg) scale(.7)' }, { transform: `translateY(-90px) rotateX(${end / 2}deg) scale(1.1)`, offset: .45 }, { transform: `translateY(0) rotateX(${end}deg) scale(1)` }], { duration: 760 * sp, delay: i * 70 * sp, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'forwards' }); });
  later(800 + r.length * 70, () => w.classList.add('done'));
  later(1700 + r.length * 70, () => w.remove());
  return 950 + r.length * 60;
}
/* 트레이너스: 패 → 가운데 크게 → 트래시(또는 스타디움 자리) */
function trainerPlay(cid, p, from, to, label, stadium) {
  const L = fxLayer(); if (!L || !DB[cid]) return 0;
  const W = Math.min(220, innerWidth * .26, innerHeight * .5 * .716), c = { x: innerWidth * (p === viewerP() ? .42 : .58), y: innerHeight * .46 };
  const src = from || { left: c.x - 30, top: p === viewerP() ? innerHeight : -84, width: 60, height: 84 };
  const e = document.createElement('div'); e.className = 'tplay ' + (isSupporter(DB[cid]) ? 'sup' : stadium ? 'stad' : 'item');
  e.style.width = W + 'px'; e.style.left = (c.x - W / 2) + 'px'; e.style.top = (c.y - W * 1.397 / 2) + 'px';
  e.innerHTML = `${face(cid, '', 'style="--w:100%"')}<span>${esc(label)}</span>`; L.appendChild(e);
  sfx(stadium ? 'stadium' : isSupporter(DB[cid]) ? 'supporter' : 'trainer'); if (to && !stadium) sfx('swish', { delay: .8 * fxSpeed(), gap: 0, vol: .6 });
  const a = ctr(src), s0 = Math.max(.2, src.width / W), sp = fxSpeed();
  const kf = [{ opacity: .9, transform: `translate(${a.x - c.x}px,${a.y - c.y}px) scale(${s0}) rotate(${p === viewerP() ? -6 : 6}deg)` }, { opacity: 1, transform: 'translate(0,0) scale(1.06) rotate(0deg)', offset: .3 }, { opacity: 1, transform: 'translate(0,0) scale(1)', offset: .72 }];
  if (to) { const b = ctr(to); kf.push({ opacity: .85, transform: `translate(${b.x - c.x}px,${b.y - c.y}px) scale(${Math.max(.2, to.width / W)}) rotate(${stadium ? -90 : 12}deg)` }); }
  else kf.push({ opacity: 0, transform: 'translate(0,30px) scale(.7)' });
  const an = e.animate(kf, { duration: 1050 * sp, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' });
  an.onfinish = () => { e.remove(); if (to && !stadium) landPulse($(`#mat .ps[data-p="${p}"] .pl.disc`)); };
  return 620;
}
function abilityFx(l) {
  const st = ST(), P = st.players[l.p]; const s = allSlots(st, l.p).find(x => st.cards[x.pk[x.pk.length - 1]] === l.cid);
  const c = DB[l.cid], col = TYPE_COLOR[((s && slotTypes(st, s)) || (c && c.t) || 'C')[0]] || '#fff';
  const ab = c && c.ab && c.ab[l.abi || 0];
  if (s) { const e = slotEl(s.sid); if (e) { e.style.setProperty('--fxc', col); landPulse(e, 'aura'); } }
  sfx('ability', { pitch: TYPE_PITCH[((s && slotTypes(st, s)) || (c && c.t) || 'C')[0]] || 1 });
  matFlash(col, .5);
  const e = fxEl('abtag ' + (l.p === viewerP() ? 'me' : 'op'), `<small>특성</small><b>${esc(ab ? abName(ab) : '')}</b>`, { '--fxc': col });
  if (e) later(1100, () => e.remove());
  return 420;
}
/* 전장(매트)이 기술·특성의 타입 색으로 물듦 */
function matFlash(col, strength = 1) {
  const m = $('#mat .matbg'); if (!m) return;
  const e = document.createElement('b'); e.className = 'mflash'; e.dataset.fx = '1'; e.style.setProperty('--fxc', col); e.style.opacity = strength;
  m.appendChild(e); later(900, () => e.remove());
}
/* 공격: 돌진 → 타입 색 탄환 → 착탄 폭발 → 카운터 쌓임 → 숫자 */
function attackFx(l, hits, atkSid) {
  const st = ST(), c = DB[l.cid], a = c && c.at && c.at[l.ai];
  const s0 = atkSid && slotEl(atkSid), fs = atkSid && findSlot(st, atkSid);
  const col = TYPE_COLOR[((fs && slotTypes(st, fs.slot)) || (c && c.t) || 'C')[0]] || '#fff';
  const rib = fxEl('aribbon ' + (l.p === viewerP() ? 'me' : 'op'), `<b>${a ? esc(atkName(a)) : '공격'}</b>${a && a[2] ? `<em>${esc(a[2])}</em>` : ''}`, { '--fxc': col });
  if (rib) later(1100, () => rib.remove());
  matFlash(col, 1); sfx('charge');
  if (s0) { s0.style.setProperty('--fxc', col); pulseSlot(atkSid, l.p === viewerP() ? 'lunge-up' : 'lunge-down', 520); }
  const from = s0 ? s0.getBoundingClientRect() : null;
  let total = 0;
  hits.forEach((h, i) => {
    total += h.d;
    later(170 + i * 60, () => {
      const to = slotRect(h.sid); if (!to) return;
      if (from && h.p !== l.p) { beam(from, to, col); sfx('beam', { gap: .05, pitch: TYPE_PITCH[((fs && slotTypes(st, fs.slot)) || (c && c.t) || 'C')[0]] || 1 }); }
      later(h.p !== l.p ? 190 : 60, () => { impact(to, col, h.d); sfx('impact', { dmg: h.d, gap: .05 }); dropCounters(h.sid, h.d); floatText(slotRect(h.sid) || to, `-${h.d}`, 'dmg'); pulseSlot(h.sid, 'hit', 480); });
    });
  });
  if (total >= 120) later(380, () => { const b = $('#tbl'); if (b) landPulse(b, total >= 200 ? 'shake2' : 'shake'); });
  return 880;
}
function beam(from, to, col) {
  const a = ctr(from), b = ctr(to), len = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  const e = fxEl('beam', '<i></i>', { left: a.x + 'px', top: a.y + 'px', width: len + 'px', transform: `rotate(${ang}deg)`, '--fxc': col });
  if (e) { e.style.animationDuration = (240 * fxSpeed()) + 'ms'; later(300, () => e.remove()); }
}
function impact(r, col, d) {
  const c = ctr(r), sz = Math.min(260, 110 + d * .6);
  const e = fxEl('impact', '<i></i><i></i><i></i>', { left: c.x + 'px', top: c.y + 'px', width: sz + 'px', height: sz + 'px', '--fxc': col });
  if (e) later(560, () => e.remove());
}
function koGhost(rect, top) {
  if (!rect) return; sfx('ko'); const e = fxEl('koghost', `${face(top, '', 'style="--w:100%"')}<b>기절!</b>`, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
  if (e) later(1300, () => e.remove());
}
function evolveFx(sid) {
  const r = slotRect(sid); if (!r) return; pulseSlot(sid, 'evolve', 900); sfx('evolve');
  const c = ctr(r); const e = fxEl('evoburst', '<i></i><i></i>', { left: c.x + 'px', top: c.y + 'px', width: r.width * 2.2 + 'px', height: r.width * 2.2 + 'px' });
  if (e) later(800, () => e.remove()); floatText(r, '진화!', 'evo');
}
function energyFx(sid, cid) {
  const el = slotEl(sid); if (!el) return; const t = DB[cid] && isBasicEnergy(DB[cid]) ? DB[cid].t : 'S';
  el.style.setProperty('--fxc', TYPE_COLOR[t] || '#ffe27a'); landPulse(el, 'energize'); sfx('energy', { pitch: TYPE_PITCH[t] || 1 });
  const orbs = $$('.ens .ei', el); if (orbs.length) landPulse(orbs[orbs.length - 1], 'pop');
  const r = el.getBoundingClientRect(); for (let i = 0; i < 7; i++) { const s = fxEl('spark', '', { left: (r.left + r.width * Math.random()) + 'px', top: (r.top + r.height * (.5 + Math.random() * .5)) + 'px', '--fxc': TYPE_COLOR[t] || '#ffe27a', animationDelay: (i * 30) + 'ms' }); if (s) later(700, () => s.remove()); }
}
function shuffleFx(p) {
  const d = $(`#mat .ps[data-p="${p}"] .pl.deck`); if (!d) return; const r = d.getBoundingClientRect(), sl = pSkin(p).sleeve; sfx('shuffle', { gap: .3 });
  const w = fxEl('shuf sl-' + sl, Array.from({ length: 8 }, (_, i) => `<div class="cd back" style="--i:${i};--s:${i % 2 ? 1 : -1}"></div>`).join(''), { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  if (w) { $$('.cd', w).forEach(c => c.style.animationDuration = (620 * fxSpeed()) + 'ms'); later(760, () => w.remove()); }
}
function stadiumFx(cid) {
  const m = $('#mat .matbg'); if (m) landPulse(m, 'stadwave');
  const c = DB[cid]; const e = fxEl('stadtag', `<small>스타디움</small><b>${esc(c ? cname(c) : '')}</b>`); if (e) later(1300, () => e.remove());
}

/* renderGame 앞: 이전 화면 위치 기록 */
function fxBefore() { FX.R = fxCapture(); }
/* renderGame 뒤: 바뀐 점을 찾아 연출 */
function fxAfter(fresh) {
  const st = ST(); const now = fxSnapshot(); const prev = FX.prev; FX.prev = now;
  const me = viewerP(); const flipped = FX.view != null && FX.view !== me; FX.view = me;
  if (!fxOn() || FX.skip) { FX.skip = false; return; }
  fresh = fresh || [];
  // 새 게임: VS 연출 → 패 7장을 한 장씩
  if (!prev) {
    if (st.phase === 'toss' || st.phase === 'setup') {
      FX.overShown = false; FX.q = []; FX.busy = false;
      fxQueue(introSplash, 1350);
      const R = fxCapture();
      for (let p = 0; p < 2; p++) st.players[p].hand.forEach((iid, k) => {
        const dst = zoneRect(R, 'h' + p, iid, me), el = $(`#hand .hc[data-iid="${iid}"]`);
        if (el) { el.classList.add('incoming'); FX.inflight.add(iid); }
        flyCard(st.cards[iid], R.zone['d' + p], dst, { face: p === me && canSee(p), sleeve: pSkin(p).sleeve, delay: 1250 + k * 70 + p * 30, dur: 360, snd: 'draw', lsnd: false, land: () => { FX.inflight.delete(iid); const x = $(`#hand .hc[data-iid="${iid}"]`); if (x) { x.classList.remove('incoming'); landPulse(x, 'landed'); } } });
      });
      shuffleFx(0); shuffleFx(1);
    }
    return;
  }
  const R0 = FX.R || {}, R1 = fxCapture();
  // 포켓몬 이동 (후퇴·교체·벤치 이동): 이전 자리에서 새 자리로 미끄러짐
  if (!flipped) for (const sid in now.slots) {
    const a = R0.sid && R0.sid[sid], b = R1.sid[sid], el = slotEl(sid);
    if (a && b && el && (Math.abs(a.left - b.left) > 24 || Math.abs(a.top - b.top) > 24)) {
      el.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 380 * fxSpeed(), easing: 'cubic-bezier(.3,.7,.25,1)' });
    }
  }
  // 이번 갱신의 공격·트레이너스
  const atk = fresh.find(l => l.k === 'atk' && l.cid);
  const plays = fresh.filter(l => l.k === 'play' && l.cid && l.abi == null);
  const usedPlay = new Set();
  const dropF = FX.dropFrom && Date.now() - FX.dropFrom.t < 4000 ? FX.dropFrom : null; FX.dropFrom = null;
  const fromOf = (iid, z0) => dropF && dropF.iid === iid ? dropF.rect : zoneRect(R0, z0, iid, me);
  // 카드 이동 (드로우·프라이즈·트래시·에너지·진화·검색…)
  const moves = [];
  for (const iid in now.zm) { const z0 = prev.zm[iid], z1 = now.zm[iid]; if (z0 && z0 !== z1) moves.push([iid, z0, z1]); }
  const koSids = new Set(Object.keys(prev.slots).filter(s => !now.slots[s]));
  let n = 0;
  const per = {};
  for (const [iid, z0, z1] of flipped ? [] : moves) {
    const cid = st.cards[iid];
    // 트레이너스 사용 연출
    const pl = (z0[0] === 'h') && (z1[0] === 'x' || z1 === 'st') && plays.find(l => l.cid === cid && !usedPlay.has(l) && l.p === +z0[1]);
    if (pl) { usedPlay.add(pl); const from = fromOf(iid, z0), to = zoneRect(R1, z1, iid, me); const st0 = z1 === 'st'; const go = () => { trainerPlay(cid, pl.p, from, to, pl.m, st0); if (st0) later(900, () => stadiumFx(cid)); return 620; }; if (dropF && dropF.iid === iid) go(); else fxQueue(go, 620); continue; }
    if (z0[0] === 'S' && koSids.has(z0.slice(2)) && prev.slots[z0.slice(2)].top === cid) continue; // 기절한 포켓몬 본체는 따로
    if (n >= 16) continue;
    const from = fromOf(iid, z0), to = zoneRect(R1, z1, iid, me); if (!from || !to) continue;
    const dropped = dropF && dropF.iid === iid;
    const key = z0[0] + z1[0]; per[key] = (per[key] || 0) + 1;
    const delay = (per[key] - 1) * (z1[0] === 'x' ? 45 : 75) + (z0[0] === 'z' && z1[0] === 'h' ? 120 : 0);
    const showFace = visibleZone(z1) && (z1[0] !== 'h' || canSee(+z1[1])) || (visibleZone(z0) && z1[0] !== 'd' && z1[0] !== 'z');
    const tgt = z1[0] === 'h' && +z1[1] === me ? $(`#hand .hc[data-iid="${iid}"]`) : (z1[0] === 'S' && !prev.slots[z1.slice(2)] && DB[cid] && DB[cid].s === 'P' ? slotEl(z1.slice(2)) : null);
    if (tgt) { tgt.classList.add('incoming'); FX.inflight.add(iid); }
    const p1 = z1[0] === 'S' ? (now.slots[z1.slice(2)] || {}).p : +z1[1];
    const land = () => {
      FX.inflight.delete(iid);
      if (tgt) { const x = z1[0] === 'h' ? $(`#hand .hc[data-iid="${iid}"]`) : slotEl(z1.slice(2)); if (x) { x.classList.remove('incoming'); landPulse(x, 'landed'); } }
      if (z1[0] === 'x') landPulse($(`#mat .ps[data-p="${z1[1]}"] .pl.disc`));
      if (z1[0] === 'S') { const sid = z1.slice(2), c = DB[cid]; if (c && isEnergy(c)) energyFx(sid, cid); else if (c && c.s === 'P' && prev.slots[sid] && now.slots[sid].pk > prev.slots[sid].pk) evolveFx(sid); else landPulse(slotEl(sid), 'landed'); }
      if (z1[0] === 'z') landPulse($(`#mat .ps[data-p="${z1[1]}"] .prz`));
    };
    const isE = DB[cid] && isEnergy(DB[cid]) && z1[0] === 'S', isEvo = z1[0] === 'S' && DB[cid] && DB[cid].s === 'P' && prev.slots[z1.slice(2)];
    const snd = dropped ? false : z0[0] === 'd' && z1[0] === 'h' ? 'draw' : z0[0] === 'z' ? 'draw' : 'swish';
    const lsnd = z0[0] === 'z' && z1[0] === 'h' ? 'prize' : isE || isEvo ? false : z1[0] === 'h' ? false : 'place';
    flyCard(cid, from, to, { face: showFace || dropped, sleeve: pSkin(isNaN(p1) ? me : p1).sleeve, delay: dropped ? 0 : delay, dur: dropped ? 240 : z1[0] === 'z' ? 300 : 400, rot: dropped ? 0 : undefined, land, snd, lsnd, lvol: z1[0] === 'x' ? .4 : z1[0] === 'z' ? .3 : .6, svol: z1[0] === 'z' ? .45 : .8 });
    n++;
  }
  // 덱 섞기 (덱 순서가 바뀜)
  for (let p = 0; p < 2; p++) {
    const A = prev.decks[p], B = now.decks[p], sB = new Set(B), sA = new Set(A);
    const a = A.filter(x => sB.has(x)), b = B.filter(x => sA.has(x));
    if (a.length > 2 && a.join() !== b.join()) later(n ? 350 : 0, () => shuffleFx(p));
  }
  // 포켓몬 상태 변화
  const hits = [];
  for (const sid in now.slots) {
    const a = now.slots[sid], b = prev.slots[sid];
    if (!b) { if (!moves.some(m => m[2] === 'S:' + sid)) pulseSlot(sid, 'enter', 600); continue; }
    if (a.pk > b.pk && !moves.some(m => m[2] === 'S:' + sid && DB[st.cards[m[0]]].s === 'P')) evolveFx(sid);
    if (a.dmg > b.dmg) hits.push({ sid, p: a.p, d: a.dmg - b.dmg });
    else if (a.dmg < b.dmg) { floatText(slotRect(sid), `+${b.dmg - a.dmg}`, 'heal'); pulseSlot(sid, 'healed', 800); sfx('heal'); }
    for (const k of a.cond) if (!b.cond.includes(k)) { const el = slotEl(sid); if (el) { sfx('status', { pitch: { psn: .9, brn: 1.2, slp: .7, par: 1.4, cnf: 1 }[k] || 1 }); landPulse(el, 'cflash-' + k); floatText(slotRect(sid), COND_KO[k], 'cond c-' + k); } }
  }
  for (const sid of koSids) if (R0.sid && R0.sid[sid] && fresh.some(l => /기절/.test(l.m))) later(atk ? 520 : 0, () => koGhost(R0.sid[sid], prev.slots[sid].top));
  // 로그 기반 연출
  let prevCur = prev.cur;
  for (const l of fresh) {
    if (l.k === 'turn') { const pc = prevCur; fxQueue(() => turnBanner(l, pc), 820); prevCur = l.p; }
    else if (l.k === 'coin' && l.r) fxQueue(() => coinFlip(l), 950);
    else if (l.k === 'play' && l.abi != null) fxQueue(() => abilityFx(l), 420);
    else if (l.k === 'play' && l.cid && !usedPlay.has(l) && /스타디움 효과/.test(l.m)) fxQueue(() => { abilityFx({ p: l.p, cid: l.cid, abi: 0 }); return 300; }, 300);
  }
  if (atk) { const aSid = prev.slots && Object.keys(prev.slots).find(s => prev.slots[s].act && prev.slots[s].p === atk.p); const H = hits.slice(); const f = () => attackFx(atk, H, aSid); f.atk = 1; fxQueue(f, 880); }
  else for (const h of hits) { dropCounters(h.sid, h.d); floatText(slotRect(h.sid), `-${h.d}`, 'dmg'); pulseSlot(h.sid, 'hit', 480); }
  if (now.phase === 'over' && prev.phase !== 'over' && !FX.overShown) { FX.overShown = true; FX.q = FX.q.filter(x => x[0].atk); setTimeout(() => endSplash(), atk ? 1350 : 500); }
}

/* ===== 카드 크게 보기 (마우스) ===== */
function zoomShow(cid, el) {
  const z = $('#zoom'); if (!z || !DB[cid]) return;
  if (z.dataset.cid !== cid) { z.innerHTML = `<div class="zcard">${face(cid, 'zc').replace(imgURL(DB[cid]), imgURL(DB[cid], true))}</div><div class="ztx">${detailHTML(cid)}</div>`; z.dataset.cid = cid; }
  const r = el.getBoundingClientRect(); const left = r.left + r.width / 2 < innerWidth / 2;
  z.classList.toggle('right', left); z.classList.add('on');
}
function zoomHide() { const z = $('#zoom'); if (z) z.classList.remove('on'); }
