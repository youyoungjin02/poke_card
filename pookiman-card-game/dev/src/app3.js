/* ===== 게임 화면 (실제 대전 테이블) ===== */
function layout() {
  const W = innerWidth, H = innerHeight;
  const portrait = W < H * 0.95;
  let cw;
  if (portrait) cw = Math.min((W - 14) / 4.55, (H - 70) / 7.55);
  else cw = Math.min((H - 50) / 6.45, (W - 90) / 9.2, 178);
  cw = Math.max(38, cw);
  const r = document.documentElement.style, k = 88 / 63;
  const bw = cw * (portrait ? .79 : .8), dw = cw * (portrait ? .5 : .72), pw = cw * (portrait ? .46 : .56), hw = cw * (portrait ? 1.02 : .98);
  const set = (n, v) => r.setProperty(n, v + 'px');
  set('--cw', cw); set('--ch', cw * k); set('--bw', bw); set('--bh', bw * k); set('--dw', dw); set('--dh', dw * k); set('--pw', pw); set('--hw', hw);
  set('--sidew', portrait ? 0 : Math.max(cw * 2.15, pw * 3.4 + 16)); set('--bandh', bw * k + 16); set('--srow', dw * k + 14);
  set('--handv', hw * k * (portrait ? (coarse() ? .6 : .5) : (coarse() ? .62 : .56)));
  $('#game').classList.toggle('portrait', portrait);
}
addEventListener('resize', () => { if (App.screen === 'game') { layout(); renderGame(); } });

const ST = () => App.st;
const isSolo = () => App.mode === 'solo';
const isAI = () => App.mode === 'ai';
const canSee = p => isSolo() ? (p === App.view || App.settings.showOpp) : (p === App.me || (isAI() && App.settings.showAiHand));
function viewerP() { return isSolo() ? App.view : App.me; }

/* ---- 화면을 통째로 다시 그리지 않고 바뀐 부분만 고침 (깜빡임·끊김 방지) ---- */
const keyOf = n => n.nodeType === 1 ? (n.dataset.sid ? 's' + n.dataset.sid : n.dataset.iid ? 'i' + n.dataset.iid : n.dataset.prize ? 'p' + n.dataset.prize : n.dataset.pile ? 'l' + n.dataset.pile : n.dataset.p != null && n.classList.contains('ps') ? 'ps' + n.dataset.p : null) : null;
function morphNode(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || keyOf(a) !== keyOf(b) || (a.nodeName === 'IMG' && a.getAttribute('src') !== b.getAttribute('src'))) { a.replaceWith(b); return b; }
  if (a.nodeType === 3 || a.nodeType === 8) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return a; }
  if (a.nodeType !== 1) return a;
  for (const at of Array.from(a.attributes)) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
  for (const at of Array.from(b.attributes)) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  if (a.nodeName !== 'IMG' && a.nodeName !== 'svg') morphKids(a, b);
  return a;
}
function morphKids(a, b) {
  const old = Array.from(a.childNodes).filter(n => !(n.nodeType === 1 && n.dataset.fx)), neu = Array.from(b.childNodes);
  const keyed = new Map(); for (const n of old) { const k = keyOf(n); if (k) keyed.set(k, n); }
  const used = new Set(), res = []; let i = 0;
  for (const nb of neu) {
    const k = keyOf(nb); let na = null;
    if (k) { na = keyed.get(k) || null; if (na && used.has(na)) na = null; }
    else { while (i < old.length && (keyOf(old[i]) || used.has(old[i]))) i++; if (i < old.length && old[i].nodeName === nb.nodeName) na = old[i++]; }
    if (na) { used.add(na); res.push(morphNode(na, nb)); } else res.push(nb);
  }
  for (const n of old) if (!used.has(n) && n.parentNode === a) n.remove();
  let ref = a.firstChild;
  for (const n of res) { while (ref && ref.nodeType === 1 && ref.dataset.fx) ref = ref.nextSibling; if (n !== ref) a.insertBefore(n, ref); else ref = ref.nextSibling; }
}
function patchHTML(el, html) { const t = document.createElement(el.nodeName); t.innerHTML = html; morphKids(el, t); }
function renderGame() {
  const st = ST(); if (!st || App.screen !== 'game') return;
  const me = viewerP(), op = 1 - me;
  fxBefore();
  const tb = $('#tbl'); tb.className = 'table mt-' + skinOf('mat', pSkin(me).mat).id;
  renderBar();
  patchHTML($('#mat'), `<div class="matbg"><i></i></div>` + sideHTML(op, true) + stadiumHTML() + sideHTML(me, false) + plateHTML(op, true) + plateHTML(me, false) + turnHTML() + bannerHTML() + effectHTML());
  $('#effbox').innerHTML = '';
  renderHand(me);
  renderLog();
  if (App.viewer && !st.prompt) renderViewer();
  bindBanner();
  syncPrompt();
  fxAfter(App.fresh); App.fresh = null;
}
function renderBar() {
  const st = ST(), P = st.players;
  $('#gbar').innerHTML = `<div class="tools">
      <button id="g-menu" aria-label="메뉴" title="메뉴">☰</button>
      <button id="g-side" aria-label="게임 기록" title="게임 기록·채팅">📜</button>
      <button id="g-coin" aria-label="동전 던지기" title="동전 던지기">🪙</button>
      <button id="g-undo" aria-label="되돌리기" title="되돌리기">↶</button>
      <button id="g-snd" aria-label="소리 설정" title="소리 설정">${sndVol().mute ? '🔇' : '🔊'}</button>
      ${isSolo() ? `<button id="g-view" aria-label="시점 전환" title="시점 전환: ${esc(P[App.view].name)}">⇅</button>` : ''}
      ${App.mode === 'host' || App.mode === 'guest' ? `<span class="net ${Net.conn && Net.conn.open ? 'on' : ''}" title="${Net.conn && Net.conn.open ? '연결됨' : '연결 끊김'}"></span>` : ''}
    </div>`;
  $('#g-menu').onclick = e => gameMenu(e);
  $('#g-coin').onclick = e => openMenu(e.clientX + 10, e.clientY - 40, [{ h: '동전 던지기' }, { row: [1, 2, 3, 4, 5].map(n => ({ label: n + '번', fn: () => act({ type: 'coin', p: viewerP(), n }) })) }, { label: '앞면이 나올 때까지 (최대 10)', fn: () => act({ type: 'coin', p: viewerP(), n: 10 }) }]);
  $('#g-undo').onclick = undo;
  $('#g-snd').onclick = () => { sndUnlock(); soundSettings(); };
  if ($('#g-view')) $('#g-view').onclick = () => { App.view = 1 - App.view; App.settings.autoView = false; saveSettings(); renderGame(); toast('시점 자동 전환을 껐어요 (메뉴에서 다시 켤 수 있어요)'); };
  $('#g-side').onclick = () => { const s = $('#side'); s.classList.toggle('open'); App.settings.logOpen = s.classList.contains('open'); saveSettings(); };
  $('#side').classList.toggle('open', !!App.settings.logOpen);
  $('#side-x').onclick = () => { $('#side').classList.remove('open'); App.settings.logOpen = false; saveSettings(); };
  const tb = $('.turnbox'); if (tb && isAI()) { const b = $('.aibusy', tb); if (App.aiBusy && !b) $('.tn', tb).insertAdjacentHTML('afterend', '<div class="aibusy">🤖 생각 중…</div>'); if (!App.aiBusy && b) b.remove(); }
}
/* 오른쪽 가운데: 차례 표시 + 턴 종료 */
function turnHTML() {
  const st = ST(), f = st.flags || {}, me = viewerP();
  if (st.phase !== 'play') return '';
  const my = canAct(st.cur), cur = st.players[st.cur];
  const who = isSolo() ? esc(cur.name) : st.cur === me ? '나의 차례' : '상대의 차례';
  return `<div class="turnbox ${st.cur === me ? 'me' : 'op'}">
    <div class="tn"><small>${st.turn}턴</small><b>${who}</b></div>
    ${isAI() && App.aiBusy ? '<div class="aibusy">🤖 생각 중…</div>' : ''}
    <div class="fl">${[['energy', '에너지'], ['supporter', '서포트'], ['retreat', '후퇴']].map(([k, l]) => `<span class="flag ${f[k] ? 'used' : ''}" title="${l} ${f[k] ? '사용함' : '사용 가능'}">${l}</span>`).join('')}${st.phase === 'play' && st.players[st.cur].itemLock >= st.turn ? '<span class="flag lock" title="상대 기술의 효과로 이번 차례에는 아이템(도구 포함)을 패에서 쓸 수 없어요">🔒 아이템</span>' : ''}</div>
    <button id="g-end" class="endbtn" data-bn="end" ${my && !st.prompt ? '' : 'disabled'}>턴 종료</button></div>`;
}
function deckCardsOf(st, p) { const k = 'kc' + p + st.players[p].deckName; App.kcache = App.kcache || {}; if (App.kcache[k]) return App.kcache[k]; const m = {}; for (const i in st.cards) if (ownerOf(i) === p) m[st.cards[i]] = (m[st.cards[i]] || 0) + 1; return (App.kcache[k] = Object.entries(m)); }
function plateHTML(p, opp) {
  const st = ST(), P = st.players[p], sk = pSkin(p);
  const tag = isAI() && p === AI_P ? `🤖 ${AI_LEVELS[App.aiLv]}` : (App.mode === 'host' || App.mode === 'guest') && p !== App.me ? '상대' : '';
  return `<div class="plate ${opp ? 'op' : 'me'} ${st.phase === 'play' && st.cur === p ? 'cur' : ''}" data-p="${p}">
    <div class="pcase">${p === viewerP() ? caseHTML({ name: P.deckName, cards: deckCardsOf(st, p) }, sk.case, 'tiny') : caseHTML({ name: '', cards: [] }, sk.case, 'tiny', true)}</div>
    <div class="pinfo"><b>${esc(P.name)}</b>${tag ? `<small>${esc(tag)}</small>` : ''}<span>패 ${P.hand.length} · 프라이즈 ${P.prizes.length}</span></div></div>`;
}
function gameMenu(e) {
  const st = ST(), s = App.settings;
  openMenu(e.clientX + 10, e.clientY, [
    { h: '게임' },
    isSolo() || isAI() || App.mode === 'host' ? { label: '🔁 같은 덱으로 재경기', fn: () => ask('재경기', '지금 게임을 끝내고 같은 덱으로 다시 시작할까요?', '재경기', rematch) } : null,
    st.phase === 'play' ? { label: '🏳 기권', fn: () => ask('기권', '정말 기권할까요?', '기권', () => act({ type: 'concede', p: viewerP() }), 'dang') } : null,
    { label: '📋 덱 리스트 보기', fn: deckListView },
    { label: '✏️ 메모를 로그에 남기기', fn: () => modal({ title: '메모', html: '<input id="nt" style="width:100%" maxlength="200">', buttons: [{ label: '취소' }, { label: '남기기', cls: 'pri', fn: () => { const t = $('#nt').value.trim(); if (t) act({ type: 'note', p: viewerP(), text: t }); } }] }) },
    { hr: 1 }, { h: '설정' },
    { label: `🖼 카드 이미지: ${s.img ? '켜짐' : '꺼짐'}`, fn: () => { s.img = !s.img; saveSettings(); renderGame(); } },
    { label: `✨ 연출: ${s.fxOff ? '간단히' : '켜짐'}`, fn: () => { s.fxOff = !s.fxOff; saveSettings(); document.body.classList.toggle('fxoff', !!s.fxOff); } },
    isSolo() ? { label: `🔄 시점 자동 전환: ${s.autoView ? '켜짐' : '꺼짐'}`, fn: () => { s.autoView = !s.autoView; saveSettings(); if (s.autoView) autoView(); renderGame(); } } : null,
    isSolo() ? { label: `👁 상대 패 보기: ${s.showOpp ? '켜짐' : '꺼짐'}`, fn: () => { s.showOpp = !s.showOpp; saveSettings(); renderGame(); } } : null,
    isAI() ? { label: `👁 AI 패 보기(연습용): ${s.showAiHand ? '켜짐' : '꺼짐'}`, fn: () => { s.showAiHand = !s.showAiHand; saveSettings(); renderGame(); } } : null,
    isAI() ? { label: `⏱ AI 속도: ${AI_SPEED_KO[s.aiSpeed || 'normal']}`, fn: () => { const o = ['slow', 'normal', 'fast']; s.aiSpeed = o[(o.indexOf(s.aiSpeed || 'normal') + 1) % 3]; saveSettings(); toast('AI 속도: ' + AI_SPEED_KO[s.aiSpeed]); } } : null,
    { label: '🔊 소리 설정', fn: soundSettings },
    { label: '❓ 사용법', fn: help },
    { hr: 1 },
    { label: '🏠 로비로 나가기', fn: () => ask('나가기', '게임을 끝내고 로비로 갈까요?', '나가기', () => { aiStop(); Net.close(); App.st = null; show('home'); }, 'dang') }
  ]);
}
function deckListView() {
  const st = ST(), p = viewerP(), P = st.players[p];
  const cnt = {}; for (const iid in st.cards) if (ownerOf(iid) === p) cnt[st.cards[iid]] = (cnt[st.cards[iid]] || 0) + 1;
  modal({ title: `${esc(P.deckName)} — 덱 리스트`, html: Object.entries(cnt).sort((a, b) => 'PTE'.indexOf(DB[a[0]].s) - 'PTE'.indexOf(DB[b[0]].s)).map(([id, q]) => `<div class="dl"><span class="q">${q}</span><span class="nm" data-info="${id}">${esc(cname(DB[id]))} ${rarTag(DB[id])}</span></div>`).join(''), buttons: [{ label: '닫기' }],
    onOpen: m => m.addEventListener('click', e => { const t = e.target.closest('[data-info]'); if (t) showDetail(t.dataset.info); }) });
}

function slotHTML(s, p, bench) {
  const st = ST(), top = s.pk[s.pk.length - 1], c = card(st, top);
  const hidden = st.phase === 'setup' && !canSee(p);
  const hp = maxHp(st, s), left = Math.max(0, hp - s.dmg), pct = hp ? left / hp * 100 : 0;
  const cond = Object.keys(s.cond || {}).filter(k => COND_KO[k]);
  const pr = st.prompt && st.prompt.kind === 'slots' && canAct(st.prompt.p) ? st.prompt : null;
  const pick = (App.pick && App.pick.sids.has(s.sid)) || (pr && pr.options.includes(s.sid)) ? (pr && App.psel && App.psel.sel.includes(s.sid) ? 'pick hot' : 'pick') : '';
  if (hidden) return `<div class="slot" data-sid="${s.sid}">${back()}</div>`;
  const cur = st.phase === 'play' && st.cur === p && st.players[p].active === s;
  return `<div class="slot ${cond.join(' ')} ${pick} ${cur ? 'cur' : ''}" data-sid="${s.sid}" data-drop="slot:${s.sid}" style="${s.w ? `--w:${s.w}px` : ''}">
    ${face(st.cards[top])}
    <span class="hpp ${pct <= 30 ? 'lo' : pct < 100 ? 'mid' : ''} t-${(c.t || 'C')[0]}" title="HP ${left}/${hp}"><b>${left}</b>${s.dmg ? `<small>/${hp}</small>` : ''}</span>
    ${s.dmg ? `<span class="dmg" title="데미지 ${s.dmg}">${s.dmg}</span>` : ''}
    ${s.pk.length > 1 ? `<span class="evo" title="진화 단계 ${s.pk.length - 1}">${'▲'.repeat(Math.min(2, s.pk.length - 1))}</span>` : ''}
    ${cond.length ? `<div class="conds">${cond.map(k => `<span class="c-${k}">${COND_KO[k]}</span>`).join('')}</div>` : ''}
    <div class="ens">${s.en.map(e => { const ec = card(st, e); const t = isBasicEnergy(ec) ? ec.t : 'S'; return `<span class="ei t-${t}" title="${esc(cname(ec))}">${isBasicEnergy(ec) ? TYPE_KO[t][0] : '★'}</span>`; }).join('')}</div>
    ${s.tl.length ? `<div class="tooltag" title="${esc(s.tl.map(t => cname(card(st, t))).join(', '))}">🔧<span>${esc(cname(card(st, s.tl[0])))}</span></div>` : ''}
  </div>`;
}
function sideHTML(p, opp) {
  const st = ST(), P = st.players[p], sk = pSkin(p);
  const n = Math.max(P.benchMax, P.bench.length);
  const css = getComputedStyle(document.documentElement);
  const bw0 = parseFloat(css.getPropertyValue('--bw')) || 80;
  const bw = n > 5 ? bw0 * 5.3 / n : 0;
  const bench = P.bench.map(s => { s.w = bw; return slotHTML(s, p, true); }).join('') + Array(Math.max(0, P.benchMax - P.bench.length)).fill(`<div class="ph" style="${bw ? `--w:${bw}px` : ''}"></div>`).join('');
  const take = P.pend > 0 && canAct(p);
  const prizes = P.prizes.map((_, i) => back(take ? 'take' : '', `data-prize="${p}:${i}"`)).join('');
  const dtop = P.discard[P.discard.length - 1];
  const showH = canSee(p) || P.showHand;
  const hand = opp ? `<div class="ohand ${showH ? 'open' : ''} sl-${sk.sleeve}">${showH ? P.hand.map(i => face(st.cards[i])).join('') : P.hand.map(() => back()).join('')}<span class="cnt">${P.hand.length}</span></div>` : '';
  const depth = Math.min(10, Math.ceil(P.deck.length / 6));
  return `<section class="ps ${opp ? 'op' : 'me'} sl-${sk.sleeve}" data-p="${p}">${hand}
    <div class="prz" aria-label="프라이즈 ${P.prizes.length}장">${prizes}<span class="cnt">${P.prizes.length}</span></div>
    <div class="act" data-drop="active:${p}">${P.active ? slotHTML(P.active, p) : `<div class="aph">배틀필드</div>`}</div>
    <div class="bench ${n > 5 ? 'wide' : ''}" data-drop="bench:${p}">${bench}</div>
    <div class="pile"><div class="pl deck" data-pile="deck:${p}" data-drop="deck:${p}" style="--dep:${depth}">${P.deck.length ? back() : '<div class="empty">덱 0</div>'}<span class="cnt">${P.deck.length}</span></div>
      <div class="pl disc" data-pile="discard:${p}" data-drop="discard:${p}">${dtop ? face(st.cards[dtop]) : '<div class="empty">트래시</div>'}<span class="cnt">${P.discard.length}</span></div>
      ${P.lost.length ? `<button class="lostb" data-pile="lost:${p}">로스트 ${P.lost.length}</button>` : ''}
      ${P.benchMax !== 5 ? `<span class="bmx">벤치 ${P.benchMax}</span>` : ''}</div>
  </section>`;
}
function stadiumHTML() {
  const st = ST();
  return `<div class="stad" data-drop="stadium">${st.stadium ? face(st.cards[st.stadium.iid], '', 'data-stad="1"') : '<div class="empty">스타디움</div>'}</div>`;
}
const canAct = p => isSolo() || p === App.me;

function bannerHTML() {
  const st = ST(), me = viewerP(), P = st.players[me], O = st.players[1 - me];
  if (st.prompt) {
    const pr = st.prompt;
    if (!canAct(pr.p)) return `<div class="prompt-wait">⏳ ${esc(josa(st.players[pr.p].name + '이(가)'))} 효과를 선택하는 중…</div>`;
    if (pr.kind === 'slots') return promptSlotBanner(pr);
    return `<div class="prompt-wait">선택 중… <button class="sm" data-pr="reopen">선택 창 열기</button></div>`;
  }
  if (App.pick) return `<div class="banner low"><b>${App.pick.label}</b><div class="bb"><button class="sm" data-bn="pickcancel">취소</button></div></div>`;
  if (st.phase === 'toss') {
    const w = st.tossWinner, can = canAct(w);
    return `<div class="banner">${coinHTML(pSkin(viewerP()).coin, w === 0 ? 'land' : 'land tails')}<b>${esc(josa(st.players[w].name + '이(가)'))} 동전 던지기에서 이겼어요</b>${can ? `<div class="bb"><button class="pri" data-bn="first:${w}">선공</button><button data-bn="first:${1 - w}">후공</button></div>` : '<span class="mute">상대가 선공/후공을 고르는 중…</span>'}</div>`;
  }
  if (st.phase === 'setup') {
    if (!canAct(me)) return '';
    if (P.ready) return `<div class="banner low"><b>준비 완료!</b><span class="mute">${esc(O.name)}의 준비를 기다리는 중…</span></div>`;
    return `<div class="banner low"><b>${esc(P.name)}: 기본 포켓몬을 배틀필드에 1장, 벤치에 원하는 만큼 놓으세요</b><span class="mute">패의 카드를 끌어 놓거나 눌러서 고르세요. ${P.mull ? `멀리건 ${P.mull}회.` : ''}</span><div class="bb">${P.bonus ? `<button data-bn="bonus">상대 멀리건 보너스 드로우 (${P.bonus})</button>` : ''}<button class="pri" data-bn="ready" ${P.active ? '' : 'disabled'}>준비 완료</button></div></div>`;
  }
  if (st.phase === 'over') {
    return `<div class="banner"><h2 style="font-size:34px">${st.winner < 0 ? '무승부' : `🏆 ${esc(st.players[st.winner].name)} 승리`}</h2><span>${esc(st.reason)}</span><div class="bb">${isAI() && App.gauntlet ? `<button class="pri" data-bn="gnext">${gauntNextDeck(App.gauntlet.lv) ? 'TOP 20 다음 상대 ›' : 'TOP 20 기록 보기'}</button>` : ''}${isSolo() || isAI() || App.mode === 'host' ? `<button class="${isAI() && App.gauntlet ? '' : 'pri'}" data-bn="rematch">재경기</button>` : ''}<button data-bn="home">로비로</button></div></div>`;
  }
  const mine = [0, 1].filter(canAct);
  for (const p of mine) {
    const Q = st.players[p];
    if (Q.pend > 0) return `<div class="banner low"><b>${esc(Q.name)}: 프라이즈 ${Q.pend}장을 가져가세요</b><span class="mute">빛나는 프라이즈 카드를 누르세요</span><div class="bb"><button data-bn="prizeRand:${p}">무작위로 가져오기</button></div></div>`;
    if (!Q.active && Q.bench.length) return `<div class="banner low"><b>${esc(Q.name)}: 배틀필드로 낼 포켓몬을 벤치에서 고르세요</b><div class="bb"><button class="pri" data-bn="promote:${p}">고르기</button></div></div>`;
  }
  if (st.flags.attacked && canAct(st.cur) && canAttackAgain(st, st.cur)) return `<div class="banner low"><b>🎉 축제 장단 — 한 번 더 공격할 수 있어요</b><span class="mute">축제회장이 나와 있어 이 포켓몬은 기술을 2번 쓸 수 있어요</span><div class="bb"><button class="pri" data-bn="again">기술 고르기</button><button data-bn="end">턴 종료</button></div></div>`;
  if (st.flags.attacked && canAct(st.cur)) return `<div class="banner low"><b>공격 완료</b><span class="mute">기술 효과를 처리한 뒤 [턴 종료]를 누르세요</span><div class="bb"><button class="pri" data-bn="end">턴 종료</button></div></div>`;
  return '';
}
function bindBanner() {
  $$('[data-bn]').forEach(b => b.onclick = () => {
    const [k, v] = b.dataset.bn.split(':'), st = ST();
    if (k === 'first') act({ type: 'chooseFirst', first: +v });
    else if (k === 'ready') act({ type: 'ready', p: viewerP() });
    else if (k === 'bonus') act({ type: 'bonusDraw', p: viewerP() });
    else if (k === 'rematch') rematch();
    else if (k === 'gnext') { const lv = App.gauntlet.lv; aiStop(); App.st = null; show('home'); const nx = gauntNextDeck(lv); if (nx) gauntStart(nx); else gauntBoard(); }
    else if (k === 'home') { aiStop(); Net.close(); App.st = null; show('home'); }
    else if (k === 'end') act({ type: 'endTurn' });
    else if (k === 'again') { const A = st.players[st.cur].active; if (A) { const e = $(`#mat .slot[data-sid="${A.sid}"]`), r = e ? e.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2 }; slotMenu(A.sid, r.left + 20, r.top + 20); } }
    else if (k === 'pickcancel') { App.pick = null; renderGame(); }
    else if (k === 'prizeRand') act({ type: 'takePrize', p: +v, idx: Math.floor(Math.random() * st.players[+v].prizes.length) });
    else if (k === 'promote') startPick(new Set(st.players[+v].bench.map(s => s.sid)), '배틀필드로 낼 포켓몬을 고르세요', sid => act({ type: 'promote', sid }));
  });
  $$('[data-eff]').forEach(b => b.onclick = () => effectBtn(b.dataset.eff));
  $$('[data-pr]').forEach(b => b.onclick = () => { const k = b.dataset.pr; if (k === 'ok') { const pr = ST().prompt; const sel = App.psel ? App.psel.sel : []; if (sel.length < pr.min) { toast(`${pr.min}마리 이상 골라 주세요`, 'err'); return; } answer(sel.slice()); } else if (k === 'none') answer([]); else if (k === 'stop') cancelFx(); else if (k === 'reopen') { App.prOpen = 0; syncPrompt(); } });
}
function startPick(sids, label, onPick) {
  if (!sids.size) { toast('고를 수 있는 포켓몬이 없어요', 'err'); return; }
  App.pick = { sids, label, onPick }; closeMenu(); renderGame();
}

function renderHand(p) {
  const st = ST(), P = st.players[p], h = $('#hand');
  const show = canSee(p) || (!isSolo() && p === App.me);
  const hw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hw')) || 80;
  const avail = Math.min(h.clientWidth - 24, innerWidth * (coarse() && innerWidth < 900 ? .94 : ST().phase === 'play' ? .72 : .9)), n = P.hand.length;
  const ov = n > 1 && n * (hw + 6) > avail ? -((n * hw - avail) / (n - 1)) : 6;
  h.style.setProperty('--ov', ov + 'px');
  h.className = 'hand sl-' + pSkin(p).sleeve;
  const mid = (n - 1) / 2;
  patchHTML(h, `<span class="hl">${esc(P.name)} · 패 ${n}</span>` + (show ? P.hand.map((i, k) => face(st.cards[i], 'hc' + (FX.inflight.has(i) ? ' incoming' : ''), `data-iid="${i}" style="--r:${((k - mid) * Math.min(coarse() ? 1 : 2.2, 16 / Math.max(n, 1))).toFixed(2)}deg;--y:${(Math.abs(k - mid) ** 1.6 * Math.min(1.6, 10 / Math.max(n, 1))).toFixed(1)}px"`)).join('') : P.hand.map(() => back('hc')).join('')));
}
function renderLog() {
  const st = ST(), L = $('#log');
  L.innerHTML = st.log.slice(-160).map(l => `<div class="lg k-${l.k} ${l.p >= 0 ? 'p' + l.p : ''}">${l.k === 'chat' ? `<b>${esc(st.players[l.p].name)}:</b> ` : ''}${esc(l.m)}</div>`).join('');
  L.scrollTop = L.scrollHeight;
  $('#chatf').classList.toggle('hide', isSolo());
}

/* ---- 효과 처리 패널 ---- */
function effectHTML() {
  const e = App.effect; if (!e) return '';
  const n = (e.text.match(/draw (\d+) cards?/i) || [])[1] || '';
  return `<div class="effect"><h4><span>📝 직접 처리: ${esc(e.title)}</span><button class="sm" data-eff="close" aria-label="닫기">✕</button></h4><div class="tx">${esc(e.text) || '<span class="mute">텍스트 없음</span>'}</div>
    <div class="bb"><button class="sm" data-eff="search">덱에서 찾기</button><button class="sm" data-eff="top">위에서 N장 보기</button><button class="sm" data-eff="draw:${n || 1}">드로우 ${n || 1}</button><button class="sm" data-eff="drawN">드로우 N</button><button class="sm" data-eff="disc">트래시 보기</button><button class="sm" data-eff="shuffle">덱 섞기</button><button class="sm" data-eff="coin">동전</button></div></div>`;
}
function effectBtn(k) {
  const p = App.effect ? App.effect.p : viewerP();
  const [a, v] = k.split(':');
  if (a === 'close') { App.effect = null; renderGame(); }
  else if (a === 'search') viewZone(p, 'deck');
  else if (a === 'top') askNum('위에서 N장 보기', '몇 장을 볼까요?', 3, n => viewZone(p, 'deck', n));
  else if (a === 'draw') act({ type: 'draw', p, n: +v });
  else if (a === 'drawN') askNum('드로우', '몇 장을 뽑을까요?', 2, n => act({ type: 'draw', p, n }));
  else if (a === 'disc') viewZone(p, 'discard');
  else if (a === 'shuffle') act({ type: 'shuffle', p });
  else if (a === 'coin') act({ type: 'coin', p, n: 1 });
}

/* ---- 카드 영역 보기 (덱/트래시/로스트) ---- */
function viewZone(p, z, topN) { App.viewer = { p, z, topN }; renderViewer(true); }
function renderViewer(open) {
  const v = App.viewer, st = ST(); if (!v || !st) return;
  const P = st.players[v.p];
  let list = P[v.z].slice();
  if (v.z === 'deck' && v.topN) list = list.slice(0, v.topN);
  else if (v.z === 'deck') list.sort((a, b) => { const A = card(st, a), B = card(st, b); return 'PTE'.indexOf(A.s) - 'PTE'.indexOf(B.s) || cname(A).localeCompare(cname(B), 'ko'); });
  const title = { deck: v.topN ? `덱 위에서 ${v.topN}장 (위→아래 순서)` : '덱 검색 (정렬됨)', discard: '트래시', lost: '로스트존' }[v.z];
  const html = `<p class="mute" style="margin-top:0">${esc(P.name)} · ${list.length}장${canAct(v.p) ? ' · 카드를 누르면 옮길 곳을 고를 수 있어요' : ''}</p><div class="vgrid">${list.map(i => `<div class="vi">${face(st.cards[i], '', `data-vi="${i}"`)}</div>`).join('') || '<p class="mute">비어 있어요</p>'}</div>`;
  if (open || !$('#modal')) {
    const keep = App.viewer;
    modal({ title, wide: true, html, onClose: () => { App.viewer = null; },
      buttons: v.z === 'deck' && canAct(v.p) ? [{ label: '닫기' }, { label: '닫고 덱 섞기', cls: 'pri', fn: () => act({ type: 'shuffle', p: v.p }) }] : [{ label: '닫기' }],
      onOpen: m => { m.addEventListener('click', e => { const t = e.target.closest('[data-vi]'); if (t) viewerCardMenu(t.dataset.vi, e); }); } });
    App.viewer = keep;
  } else { $('#modal .mbody').innerHTML = html; $('#modal h3').textContent = title; }
}
function viewerCardMenu(iid, e) {
  const st = ST(), c = card(st, iid), p = ownerOf(iid);
  if (!canAct(p)) return showDetail(st.cards[iid]);
  const mv = to => () => act({ type: 'move', iid, to });
  openMenu(e.clientX, e.clientY, [
    { h: esc(cname(c)) },
    { label: '✋ 패로', fn: mv('hand'), cls: 'pri' },
    isBasicPk(c) ? { label: '🪑 벤치로', fn: () => act({ type: 'toBench', iid }) } : null,
    isBasicPk(c) && !st.players[p].active ? { label: '⚔ 배틀필드로', fn: () => act({ type: 'toActive', iid }) } : null,
    isEnergy(c) || isTool(c) ? { label: '🔗 포켓몬에 붙이기…', fn: () => { closeModal(); pickAttach(iid); } } : null,
    isPk(c) && !isBasicPk(c) ? { label: '⤴ 진화시키기…', fn: () => { closeModal(); pickEvolve(iid, true); } } : null,
    { row: [{ label: '덱 위', fn: mv('deckTop') }, { label: '덱 아래', fn: mv('deckBottom') }] },
    { row: [{ label: '트래시', fn: mv('discard') }, { label: '로스트존', fn: mv('lost') }] },
    { label: '🔍 카드 보기', fn: () => showDetail(st.cards[iid]) }
  ]);
}

/* ---- 메뉴들 ---- */
function handMenu(iid, x, y) {
  const st = ST(), c = card(st, iid), p = ownerOf(iid), P = st.players[p];
  showDetail(st.cards[iid]);
  if (!canAct(p)) return;
  const items = [{ h: esc(cname(c)) + ' · ' + stageLabel(c) }];
  if (isBasicPk(c)) {
    if (!P.active) items.push({ label: '⚔ 배틀필드에 내기', cls: 'pri', fn: () => act({ type: 'toActive', iid }) });
    items.push({ label: '🪑 벤치에 내기', cls: P.active ? 'pri' : '', fn: () => act({ type: 'toBench', iid }) });
  }
  const hai = handAbIdx(c), canEvo = isPk(c) && !isBasicPk(c) && allSlots(st, p).some(s => topCard(st, s).n === c.f);
  if (hai >= 0) { const why = reqsFail(st, p, fxOfAb(c.ab[hai]), null); items.push({ label: `✨ 특성: ${esc(abName(c.ab[hai]))} (벤치에 내기)${why ? ` <span class="mute">— ${esc(why)}</span>` : ''}`, cls: canEvo ? '' : 'pri', fn: () => act({ type: 'abilityHand', iid, idx: hai }) }); }
  if (isPk(c) && !isBasicPk(c)) items.push({ label: '⤴ 진화시키기…', cls: canEvo || hai < 0 ? 'pri' : '', fn: () => pickEvolve(iid) });
  if (has(c, 'Stage 2') && P.hand.some(i => card(st, i).n === 'Rare Candy')) items.push({ label: '🍬 이상한사탕으로 진화…', fn: () => pickEvolve(iid, false, true) });
  if (isEnergy(c)) items.push({ label: '🔗 포켓몬에 붙이기…', cls: 'pri', fn: () => pickAttach(iid) });
  if (isTool(c)) items.push({ label: '🔧 포켓몬에 붙이기…', cls: 'pri', fn: () => pickAttach(iid) });
  if (isStadium(c)) items.push({ label: '🏟 스타디움 놓기', cls: 'pri', fn: () => act({ type: 'stadium', iid }) });
  else if (c.s === 'T' && !isTool(c)) { const pr = parseProg(fxOfCard(c)); items.push({ label: `${isFossil(c) ? '🦴 포켓몬으로 내기' : isSupporter(c) ? '📣 서포트 사용' : '🎒 아이템 사용'} <span class="mute">${pr.manual ? '(효과 수동)' : '(자동 처리)'}</span>`, cls: 'pri', fn: () => act({ type: 'trainer', iid }) }); }
  items.push({ label: '👁 상대에게 공개', fn: () => act({ type: 'reveal', iid }) });
  items.push({ row: [{ label: '트래시', fn: () => act({ type: 'move', iid, to: 'discard' }) }, { label: '덱 위', fn: () => act({ type: 'move', iid, to: 'deckTop' }) }, { label: '덱 아래', fn: () => act({ type: 'move', iid, to: 'deckBottom' }) }] });
  items.push({ row: [{ label: '덱에 섞기', fn: () => act({ type: 'move', iid, to: 'deckShuffle' }) }, { label: '로스트존', fn: () => act({ type: 'move', iid, to: 'lost' }) }] });
  items.push({ label: '🔍 카드 보기', fn: () => showDetail(st.cards[iid]) });
  openMenu(x, y - 10, items);
}
function pickAttach(iid) {
  const st = ST(), p = ownerOf(iid);
  startPick(new Set(allSlots(st, p).map(s => s.sid)), `${esc(josa(cname(card(st, iid)) + '을(를)'))} 붙일 포켓몬을 고르세요`, sid => act({ type: isEnergy(card(st, iid)) ? 'attachEnergy' : 'attachTool', iid, sid }));
}
function pickEvolve(iid, force, candy) {
  const st = ST(), c = card(st, iid), p = ownerOf(iid);
  const ok = allSlots(st, p).filter(s => { const t = topCard(st, s); return candy ? isBasicPk(t) : t.n === c.f; });
  const sids = new Set((ok.length && !force ? ok : allSlots(st, p)).map(s => s.sid));
  startPick(sids, candy ? `이상한사탕: ${esc(cname(c))}로 진화할 기본 포켓몬을 고르세요` : `${esc(cname(c))}로 진화할 포켓몬을 고르세요`, sid => act({ type: 'evolve', iid, sid, candy: !!candy, force: !!force }));
}
function slotMenu(sid, x, y) {
  const st = ST(), f = findSlot(st, sid); if (!f) return;
  const s = f.slot, c = topCard(st, s), p = f.p, mine = canAct(p);
  showDetail(st.cards[s.pk[s.pk.length - 1]]);
  if (st.phase === 'setup' && !canSee(p)) return;
  const items = [{ h: `${esc(cname(c))} · HP ${Math.max(0, maxHp(st, s) - s.dmg)}/${maxHp(st, s)}` }];
  if (mine && f.where === 'active' && st.phase === 'play') {
    (c.at || []).forEach((a, i) => { const okE = canPay(st, s, a[1], a); items.push({ label: `⚔ ${costHTML(a[1])} ${esc(atkName(a))} <b style="margin-left:auto">${esc(a[2])}</b>${okE ? '' : ' <span class="mute">(에너지 부족)</span>'}`, cls: okE && st.cur === p && (!st.flags.attacked || canAttackAgain(st, p)) ? 'pri' : '', fn: () => attackFlow(p, i) }); });
    if (st.players[p].active === s && abPass(st, s).some(x => x.key === 'copybench')) for (const b of st.players[p].bench) (topCard(st, b).at || []).forEach((a, i) => { if (/copyatk|millcopy/.test(fxOfAtk(a))) return; const okE = canPay(st, s, a[1], a); items.push({ label: `⚔ ${costHTML(a[1])} ${esc(atkName(a))} <span class="mute">(벤치 ${esc(cname(topCard(st, b)))})</span> <b style="margin-left:auto">${esc(a[2])}</b>${okE ? '' : ' <span class="mute">(에너지 부족)</span>'}`, cls: okE && st.cur === p && (!st.flags.attacked || canAttackAgain(st, p)) ? 'pri' : '', fn: () => attackFlow(p, i, b.sid) }); });
    items.push({ label: `🏃 후퇴 (비용 ${retreatCost(st, s)})`, fn: () => retreatFlow(p) });
  }
  if (mine && st.phase === 'play') (c.ab || []).forEach((a, i) => {
    const pr = parseProg(fxOfAb(a));
    if (pr.passiveOnly || pr.trig === 'evo' || pr.trig === 'bench' || pr.trig === 'fromhand') { items.push({ label: `✨ ${esc(abName(a))} <span class="mute">(${pr.passiveOnly ? (passiveAuto(fxOfAb(a)) ? '상시 자동 적용' : '수동 처리') : '낼 때 자동'})</span>`, fn: () => showDetail(st.cards[s.pk[s.pk.length - 1]]) }); return; }
    items.push({ label: `✨ 특성 사용: ${esc(abName(a))}${pr.manual ? ' <span class="mute">(수동)</span>' : ''}`, cls: 'pri', fn: () => act({ type: 'ability', sid, idx: i }) });
  });
  if (mine && f.where === 'bench' && st.phase === 'play') items.push({ label: '⇄ 배틀 포켓몬과 교체 (효과)', fn: () => act({ type: 'swap', sid }) });
  if (mine && f.where === 'bench' && !st.players[p].active) items.push({ label: '⚔ 배틀필드로 내기', cls: 'pri', fn: () => act({ type: 'promote', sid }) });
  if (st.phase === 'play') {
    items.push({ h: `데미지 (현재 ${s.dmg})` });
    items.push({ row: [{ label: '−10', fn: () => act({ type: 'dmg', sid, d: -10 }) }, { label: '+10', fn: () => act({ type: 'dmg', sid, d: 10 }) }, { label: '+30', fn: () => act({ type: 'dmg', sid, d: 30 }) }, { label: '+50', fn: () => act({ type: 'dmg', sid, d: 50 }) }] });
    items.push({ row: [{ label: '직접 입력', fn: () => askNum('데미지 설정', '이 포켓몬에 올라간 데미지 합계', s.dmg, v => act({ type: 'dmg', sid, set: v })) }, { label: '회복 전부', fn: () => act({ type: 'dmg', sid, set: 0 }) }, { label: 'HP 보정', fn: () => askNum('최대 HP 보정', '도구 등으로 늘거나 준 HP (예: 100, -30)', s.hpMod || 0, v => act({ type: 'hpMod', sid, v })) }] });
    if (f.where === 'active') {
      items.push({ h: '특수상태' });
      items.push({ row: Object.keys(COND_KO).map(k => ({ label: (s.cond[k] ? '✓' : '') + COND_KO[k], fn: () => act({ type: 'cond', sid, k, on: !s.cond[k] }) })) });
      if (Object.keys(s.cond).length) items.push({ label: '특수상태 모두 회복', fn: () => act({ type: 'cond', sid, k: 'clear' }) });
    }
  }
  if (mine) {
    const att = s.en.concat(s.tl);
    if (att.length) {
      items.push({ h: '붙어 있는 카드' });
      for (const e of att) items.push({ label: `${isEnergy(card(st, e)) ? '⚡' : '🔧'} ${esc(cname(card(st, e)))}`, fn: () => attachedMenu(e, x, y) });
    }
    items.push({ h: '이 포켓몬' });
    if (s.pk.length > 1) items.push({ label: '⤵ 퇴화 (맨 위 카드를 패로)', fn: () => act({ type: 'devolve', sid }) });
    items.push({ row: [{ label: '패로', fn: () => act({ type: 'slotTo', sid, to: 'hand' }) }, { label: '트래시', fn: () => act({ type: 'slotTo', sid, to: 'discard' }) }, { label: '덱에 섞기', fn: () => act({ type: 'slotTo', sid, to: 'deckShuffle' }) }] });
  }
  items.push({ label: '🔍 카드 보기', fn: () => showDetail(st.cards[s.pk[s.pk.length - 1]]) });
  if (s.pk.length > 1) items.push({ label: `📚 아래 카드: ${s.pk.slice(0, -1).map(i => esc(cname(card(st, i)))).join(' → ')}`, fn: () => showDetail(st.cards[s.pk[0]]) });
  openMenu(x, y, items);
}
function attachedMenu(iid, x, y) {
  const st = ST(), c = card(st, iid);
  openMenu(x, y, [{ h: esc(cname(c)) },
    { label: '🗑 트래시', fn: () => act({ type: 'move', iid, to: 'discard' }) },
    { label: '✋ 패로', fn: () => act({ type: 'move', iid, to: 'hand' }) },
    { label: '🔀 다른 포켓몬으로 옮기기…', fn: () => startPick(new Set(allSlots(st, ownerOf(iid)).map(s => s.sid)), '옮길 포켓몬을 고르세요', sid => act({ type: isEnergy(c) ? 'attachEnergy' : 'attachTool', iid, sid, force: true })) },
    { row: [{ label: '덱 위', fn: () => act({ type: 'move', iid, to: 'deckTop' }) }, { label: '덱에 섞기', fn: () => act({ type: 'move', iid, to: 'deckShuffle' }) }, { label: '로스트존', fn: () => act({ type: 'move', iid, to: 'lost' }) }] },
    { label: '🔍 카드 보기', fn: () => showDetail(st.cards[iid]) }]);
}
function pileMenu(kind, p, x, y) {
  const st = ST(), P = st.players[p];
  if (kind !== 'deck') return viewZone(p, kind);
  if (!canAct(p)) { toast(`${esc(P.name)}의 덱 ${P.deck.length}장`); return; }
  openMenu(x, y, [{ h: `덱 ${P.deck.length}장` },
    { row: [1, 2, 3].map(n => ({ label: `${n}장 뽑기`, fn: () => act({ type: 'draw', p, n }) })) },
    { label: '🃏 N장 뽑기…', fn: () => askNum('드로우', '몇 장을 뽑을까요?', 2, n => act({ type: 'draw', p, n })) },
    { label: '🔎 덱에서 찾기 (검색)', cls: 'pri', fn: () => viewZone(p, 'deck') },
    { label: '👀 위에서 N장 보기…', fn: () => askNum('위에서 N장 보기', '몇 장을 볼까요?', 3, n => viewZone(p, 'deck', n)) },
    { label: '🔀 덱 섞기', fn: () => act({ type: 'shuffle', p }) },
    { label: '🗑 맨 위 1장 트래시', fn: () => P.deck.length && act({ type: 'move', iid: P.deck[0], to: 'discard' }) },
    { h: '서포트 처리 도우미' },
    { label: '패를 덱에 섞고 N장 뽑기 (저지 등)', fn: () => askNum('패를 덱에 섞고 뽑기', '몇 장을 뽑을까요?', 4, n => act({ type: 'handTo', p, to: 'deckShuffle', n })) },
    { label: '패를 덱 아래에 놓고 N장 뽑기 (모야모 등)', fn: () => askNum('패를 덱 아래에 놓고 뽑기', '몇 장을 뽑을까요? (보통 남은 프라이즈 수)', P.prizes.length, n => act({ type: 'handTo', p, to: 'deckBottom', n })) },
    { label: '패를 트래시하고 N장 뽑기 (박사의 연구 등)', fn: () => askNum('패를 트래시하고 뽑기', '몇 장을 뽑을까요?', 7, n => act({ type: 'handTo', p, to: 'discard', n })) },
    { h: '기타' },
    { label: `🪑 벤치 크기: ${P.benchMax === 5 ? '8로 늘리기' : '5로 되돌리기'}`, fn: () => act({ type: 'benchMax', p, n: P.benchMax === 5 ? 8 : 5 }) },
    { label: `👁 패 ${P.showHand ? '숨기기' : '상대에게 공개'}`, fn: () => act({ type: 'revealHand', p, on: !P.showHand }) }]);
}
function attackFlow(p, idx, from) {
  const st = ST(), A = st.players[p].active, fsl = from && findSlot(st, from), c = fsl ? topCard(st, fsl.slot) : topCard(st, A), a = c.at[idx], D = st.players[1 - p].active;
  const fx = fxOfAtk(a), prog = parseProg(fx);
  if (!prog.manual || from) return act(from ? { type: 'attack', p, idx, from } : { type: 'attack', p, idx });
  const base = parseInt(a[2]) || 0;
  const dc = D && topCard(st, D);
  const preview = () => {
    let d = parseInt($('#atk-d').value) || 0; const wr = $('#atk-wr').checked;
    if (dc && wr && d > 0) { if (dc.w && c.t && c.t.includes(dc.w[0])) d *= parseInt((dc.w[1] || '×2').slice(1)) || 2; if (dc.r && c.t && c.t.includes(dc.r[0])) d = Math.max(0, d + (parseInt(dc.r[1]) || -30)); }
    $('#atk-pv').textContent = dc ? `${cname(dc)}에게 들어갈 데미지: ${d}` : '상대 배틀 포켓몬이 없어요';
  };
  modal({ title: `⚔ ${esc(atkName(a))} <span class="tag man">수동</span>`, html: `<p>${costHTML(a[1])} <b style="font-size:20px">${esc(a[2] || '데미지 없음')}</b></p><p style="background:#0d1a24;padding:10px;border-radius:10px">${esc(koOfAtk(a))}</p>
    <p class="mute" style="font-size:13px">이 기술의 효과는 자동 처리되지 않아요. 기본 데미지를 확인하고, 나머지 효과는 효과 패널과 메뉴로 처리하세요.</p>
    <label class="mute" style="display:block">기본 데미지<input id="atk-d" type="number" inputmode="numeric" value="${base}" style="width:100%;margin-top:4px"></label>
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input id="atk-wr" type="checkbox" checked style="min-height:auto;width:20px;height:20px"> 약점·저항력 자동 계산</label>
    <p id="atk-pv" style="font-family:var(--disp);font-size:20px;color:var(--acc)"></p>`,
    buttons: [{ label: '취소' }, { label: '공격!', cls: 'pri', fn: () => act({ type: 'attack', p, idx, dmg: parseInt($('#atk-d').value) || 0, wr: $('#atk-wr').checked }) }],
    onOpen: m => { $('#atk-d', m).oninput = preview; $('#atk-wr', m).onchange = preview; preview(); } });
}
function retreatFlow(p) {
  const st = ST(), A = st.players[p].active, c = topCard(st, A), B = st.players[p].bench;
  if (!B.length) { toast('벤치에 포켓몬이 없어요', 'err'); return; }
  const rc = retreatCost(st, A);
  modal({ title: `🏃 후퇴 — 비용 ${rc}`, html: `<p class="mute">교체할 벤치 포켓몬</p><div class="vgrid" id="rt-b">${B.map((s, i) => `<label class="vi" style="cursor:pointer"><input type="radio" name="rtb" value="${s.sid}" ${i ? '' : 'checked'} style="min-height:auto">${face(st.cards[s.pk[s.pk.length - 1]])}</label>`).join('')}</div>
    <p class="mute">트래시할 에너지 (${rc}개 필요)</p><div style="display:flex;flex-direction:column;gap:4px">${A.en.map((e, i) => `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="rte" value="${e}" ${i < rc ? 'checked' : ''} style="min-height:auto;width:20px;height:20px"> ${esc(cname(card(st, e)))}</label>`).join('') || '<span class="mute">붙은 에너지 없음</span>'}</div>`,
    buttons: [{ label: '취소' }, { label: '후퇴', cls: 'pri', fn: () => { const sid = ($('input[name=rtb]:checked') || {}).value; const discard = $$('input[name=rte]:checked').map(x => x.value); act({ type: 'retreat', p, sid, discard }); } }] });
}
function prizeClick(p, i) {
  const st = ST(), P = st.players[p];
  if (!canAct(p)) return;
  if (P.pend > 0) return act({ type: 'takePrize', p, idx: i });
  ask('프라이즈 가져오기', '지금은 가져갈 차례가 아니에요. 카드 효과로 가져오는 경우에만 진행하세요.', '가져오기', () => act({ type: 'takePrize', p, idx: i, force: true }));
}
function undo() {
  if (App.mode === 'guest') { Net.send({ t: 'undo' }); return; }
  if (!App.hist.length) { toast('되돌릴 기록이 없어요'); return; }
  if (isAI()) {
    // AI 대전: 내 차례에 내가 한 마지막 행동 직전까지 되돌림.
    // (AI 차례 중에 내가 답한 선택·AI의 행동은 모두 건너뜀 — 중간으로 돌아가면 AI가 같은 수를 다시 두며 계속 반복돼 보이던 문제)
    aiStop();
    let s, by;
    do { by = App.histBy.pop(); s = App.hist.pop(); }
    while (App.hist.length && !(by !== AI_P && (s.phase !== 'play' || s.cur !== AI_P) && !(s.prompt && s.prompt.p === AI_P)));
    App.st = s;
  } else { App.histBy.pop(); App.st = App.hist.pop(); }
  App.lastLog = App.st.log.length ? App.st.log[App.st.log.length - 1].n : 0;
  App.pick = null; App.effect = null; FX.skip = true;
  toast('한 단계 되돌렸어요'); Net.broadcast(); renderGame(); if (isAI()) aiTick();
}
function rematch() {
  const st = ST(), names = st.players.map(p => p.name), dn = st.players.map(p => p.deckName);
  const decks = [0, 1].map(p => Object.keys(st.cards).filter(i => ownerOf(i) === p).map(i => st.cards[i]));
  App.st = newGame({ names, deckNames: dn, decks }); App.hist = []; App.lastLog = 0; App.effect = null; App.pick = null;
  if (isSolo()) App.view = 0;
  App.histBy = []; AI.cache = {}; AI.memo = null; FX.prev = null; FX.hand = null; bgmStart('battle');
  if (App.gauntlet) App.gauntlet.done = false;
  closeModal(); Net.broadcast(); renderGame(); if (isAI()) aiTick();
}

/* ---- 액션 실행 ---- */
function act(a) {
  closeMenu();
  if (App.mode === 'guest') { Net.send({ t: 'act', a }); return; }
  run(a, App.mode === 'host' || isAI() ? 0 : null, err => handleErr(err, a));
}
function run(a, actor, onErr) {
  const r = apply(App.st, actor, a);
  if (r.err) { onErr(r); return false; }
  App.hist.push(App.st); App.histBy.push(actor); if (App.hist.length > 120) { App.hist.shift(); App.histBy.shift(); }
  App.st = r.st; App.pick = null;
  if (App.st.phase === 'over' && isAI()) gauntRecord(App.st);
  afterState(); Net.broadcast();
  return true;
}
function handleErr(r, a) {
  if (r.force) modal({ title: '사용할 수 없어요', html: `<p>${esc(r.err)}</p>`, buttons: [{ label: '확인', cls: 'pri' }] });
  else toast(esc(r.err), 'err');
}
function autoView() {
  const st = ST(); if (!isSolo() || !App.settings.autoView) return;
  if (st.phase === 'setup') { const nr = [0, 1].find(p => !st.players[p].ready); if (nr !== undefined) App.view = nr; }
  else if (st.phase === 'play') {
    const pp = [0, 1].find(p => st.players[p].pend > 0 || (!st.players[p].active && st.players[p].bench.length));
    App.view = pp !== undefined ? pp : st.cur;
  } else if (st.phase === 'toss') App.view = st.tossWinner;
}
function afterState() {
  const st = ST();
  const fresh = st.log.filter(l => l.n > App.lastLog);
  App.lastLog = st.log.length ? st.log[st.log.length - 1].n : 0;
  const prevView = App.view; autoView();
  const plain = App.settings.fxOff || reduceMotion();
  for (const l of fresh) {
    if (plain && l.k === 'coin' && l.r) toast(`<span>🪙</span><span>${esc(l.m)}</span>`, '', 4200);
    else if (l.k === 'reveal' && l.cid) toast(`${face(l.cid)}<span>${esc(l.m)}</span>`, '', 5000);
    else if (plain && (l.k === 'play' || l.k === 'atk') && !canAct(l.p) && l.cid) toast(`${face(l.cid)}<span>${esc(l.m)}</span>`, '', isAI() ? 2600 : 5000);
    else if (plain && l.k === 'sys' && /승리/.test(l.m)) toast(esc(l.m), '', 3500);
    if (l.k === 'note' && canAct(l.p)) App.effect = { title: l.m.replace(/^📝 직접 처리할 효과가 있어요: /, ''), text: l.ko || '', p: l.p };
    if (l.k === 'turn') App.effect = null;
  }
  App.fresh = plain ? null : fresh;
  renderGame();
  if (isAI()) aiTick();
}

/* ---- 입력: 클릭 & 드래그 ---- */
let drag = null;
/* 끌어 놓을 수 있는 곳과 안내 문구 */
function dropTargets(iid) {
  const st = ST(), c = card(st, iid), p = ownerOf(iid), P = st.players[p], out = [];
  if (st.prompt || (st.phase === 'play' && st.cur !== p)) return out;
  const sl = s => $(`#mat .slot[data-sid="${s.sid}"]`);
  if (st.phase === 'setup' || st.phase === 'play') {
    if (isPk(c) && isBasicPk(c)) { if (!P.active) out.push([$(`#mat .ps[data-p="${p}"] .act`), '배틀필드에 내기']); else if (P.bench.length < P.benchMax) out.push([$(`#mat .ps[data-p="${p}"] .bench`), '벤치에 내기']); }
    if (st.phase === 'play') {
      if (isPk(c) && !isBasicPk(c) && handAbIdx(c) >= 0 && P.bench.length < benchMaxOf(st, p)) out.push([$(`#mat .ps[data-p="${p}"] .bench`), `특성: ${abName(c.ab[handAbIdx(c)])}`]);
      if (isPk(c) && !isBasicPk(c)) for (const s of allSlots(st, p)) { const t = topCard(st, s); if (c.f === t.n) out.push([sl(s), '진화']); else if (has(c, 'Stage 2') && isBasicPk(t) && P.hand.some(i => card(st, i).n === 'Rare Candy')) out.push([sl(s), '이상한사탕으로 진화']); }
      if (isEnergy(c)) for (const s of allSlots(st, p)) out.push([sl(s), '에너지 붙이기']);
      if (isTool(c)) for (const s of allSlots(st, p)) if (!s.tl.length) out.push([sl(s), '도구 붙이기']);
      if (isStadium(c)) out.push([$('#mat .stad'), '스타디움 내기']);
      else if (c.s === 'T' && !isTool(c)) out.push([$('#mat .matbg'), '놓아서 사용하기']);
    }
  }
  return out.filter(x => x[0]);
}
function dropLabelAt(iid, el) {
  if (!el) return '';
  const d = el.closest('[data-drop]'), st = ST(), c = card(st, iid); if (!d) return '';
  if (st.prompt || (st.phase === 'play' && st.cur !== ownerOf(iid)) || st.phase === 'toss' || st.phase === 'over') return '';
  const [k, v] = d.dataset.drop.split(':');
  if (k === 'discard') return '트래시';
  if (k === 'deck') return '덱 위로';
  if (k === 'slot') { const f = findSlot(st, v); if (!f || f.p !== ownerOf(iid)) return ''; const t = topCard(st, f.slot); if (isEnergy(c)) return '에너지 붙이기'; if (isTool(c)) return '도구 붙이기'; if (isPk(c)) return c.f === t.n ? '진화' : has(c, 'Stage 2') && isBasicPk(t) ? '이상한사탕으로 진화' : isBasicPk(c) ? '벤치에 내기' : ''; return c.s === 'T' ? '사용하기' : ''; }
  if ((k === 'active' || k === 'bench') && isPk(c) && !isBasicPk(c)) return handAbIdx(c) >= 0 ? `특성: ${abName(c.ab[handAbIdx(c)])}` : '진화시키기…';
  if (k === 'active' || k === 'bench') return isPk(c) ? (k === 'active' && !ST().players[ownerOf(iid)].active ? '배틀필드에 내기' : '벤치에 내기') : c.s === 'T' && !isTool(c) ? '사용하기' : isEnergy(c) || isTool(c) ? '붙일 포켓몬 고르기' : '';
  if (k === 'stadium') return isStadium(c) ? '스타디움 내기' : c.s === 'T' && !isTool(c) ? '사용하기' : '';
  if (k === 'play') return isStadium(c) ? '스타디움 내기' : c.s === 'T' && !isTool(c) ? '사용하기' : isBasicPk(c) ? '내기' : '';
  return '';
}
function dragStart(d) {
  const r = d.el.getBoundingClientRect();
  const c = d.el.cloneNode(true); c.className = 'cd ' + Array.from(d.el.classList).filter(x => /^(fr-|foil)/.test(x)).join(' ');
  c.removeAttribute('style'); c.removeAttribute('data-iid'); c.style.setProperty('--w', '100%');
  const g = document.createElement('div'); g.className = 'ghost'; g.style.width = (r.width * 1.18) + 'px';
  g.appendChild(c); g.insertAdjacentHTML('beforeend', '<span class="glabel"></span>');
  document.body.appendChild(g); d.ghost = g; d.gx = r.left + r.width / 2; d.gy = r.top + r.height / 2; d.vx = 0;
  d.el.classList.add('lifted'); closeMenu(); zoomHide(); sfx('pick');
  d.targets = dropTargets(d.iid); d.targets.forEach(([e]) => e.classList.add('droppable'));
  $('#game').classList.add('dragging', d.targets.some(t => t[0].classList.contains('matbg')) ? 'drag-tr' : 'drag-x');
  const loop = () => {
    if (drag !== d) return;
    const nx = d.gx + (d.px - d.gx) * .38, ny = d.gy + (d.py - d.gy) * .38; d.vx = d.vx * .7 + (nx - d.gx) * .3; d.gx = nx; d.gy = ny;
    const tilt = Math.max(-16, Math.min(16, d.vx * 1.4));
    g.style.transform = `translate(${nx}px,${ny}px) translate(-50%,${d.touch ? '-108%' : '-56%'}) rotate(${tilt}deg) scale(${d.hot ? .92 : 1})`;
    d.raf = requestAnimationFrame(loop);
  };
  loop();
}
function dragEnd(d) {
  cancelAnimationFrame(d.raf);
  $$('.droppable').forEach(x => x.classList.remove('droppable')); $$('.drophot').forEach(x => x.classList.remove('drophot'));
  $('#game').classList.remove('dragging', 'drag-tr', 'drag-x');
  if (d.el) d.el.classList.remove('lifted', 'held');
}
function bindGameInput() {
  const g = $('#game');
  g.addEventListener('pointerdown', e => {
    const hc = e.target.closest('.hand .hc[data-iid]');
    if (!hc || e.button > 0) return;
    drag = { iid: hc.dataset.iid, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, el: hc, ghost: null, pid: e.pointerId, touch: e.pointerType !== 'mouse' };
    if (drag.touch) { drag.strips = $$('#hand .hc[data-iid]').map(c => [c, c.getBoundingClientRect().left]); drag.top = $('#hand').getBoundingClientRect().top; sfx('ui'); }
    hc.classList.add('held');
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    drag.px = e.clientX; drag.py = e.clientY;
    if (!drag.ghost && drag.touch) {
      // 터치: 패 위에서 손가락을 옆으로 밀면 카드가 바뀌고(넓은 터치 공간), 위로 끌어올리면 그 카드를 잡음
      if (e.clientY < drag.top - 14) dragStart(drag);
      else { let pick = drag.strips[0][0]; for (const [c, l] of drag.strips) if (e.clientX >= l) pick = c; if (pick !== drag.el) { drag.el.classList.remove('held'); drag.el = pick; drag.iid = pick.dataset.iid; pick.classList.add('held'); sfx('ui', { gap: .05 }); } }
    } else if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) dragStart(drag);
    if (drag.ghost) {
      $$('.drophot').forEach(x => x.classList.remove('drophot'));
      const t = document.elementFromPoint(e.clientX, e.clientY); const d = t && t.closest('[data-drop]');
      const lab = dropLabelAt(drag.iid, t);
      let hot = null;
      if (d) { hot = d.classList.contains('slot') ? d : (d.id === 'mat' ? null : d); if (hot && lab) hot.classList.add('drophot'); }
      drag.hot = !!(hot && lab);
      const gl = $('.glabel', drag.ghost); gl.textContent = lab; gl.classList.toggle('on', !!lab);
    }
  });
  addEventListener('pointerup', e => {
    if (!drag) return;
    const d0 = drag; drag = null; dragEnd(d0);
    if (d0.ghost) {
      const t = document.elementFromPoint(e.clientX, e.clientY); const d = t && t.closest('[data-drop]');
      const lab = dropLabelAt(d0.iid, t);
      const gr = d0.ghost.getBoundingClientRect();
      if (d && lab) {
        FX.dropFrom = { iid: d0.iid, rect: gr, t: Date.now() }; sfx('place', { vol: .8 });
        d0.ghost.remove(); d0.el.classList.add('incoming');
        handleDrop(d0.iid, d.dataset.drop);
        const still = $(`#hand .hc[data-iid="${d0.iid}"]`); if (still && ST().players[ownerOf(d0.iid)].hand.includes(d0.iid)) { still.classList.remove('incoming'); FX.dropFrom = null; }
      } else {
        // 놓을 수 없는 곳: 패로 부드럽게 돌아감
        const r = d0.el.getBoundingClientRect(), a = ctr(gr), b = ctr(r), gh = d0.ghost;
        const an = gh.animate([{ transform: gh.style.transform }, { transform: `translate(${b.x}px,${b.y}px) translate(-50%,-50%) rotate(0deg) scale(${r.width / gr.width})` }], { duration: 220, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' });
        an.onfinish = () => gh.remove(); sfx('deny');
        if (t && t.closest('#mat') && !lab) toast('여기에는 놓을 수 없어요', 'err', 1600);
      }
    } else handMenu(d0.iid, e.clientX, e.clientY);
  });
  addEventListener('pointercancel', () => { if (drag) { dragEnd(drag); if (drag.ghost) drag.ghost.remove(); drag = null; } });
  $('#mat').addEventListener('click', e => {
    const st = ST(); if (!st) return;
    const slot = e.target.closest('[data-sid]');
    if (st.prompt && st.prompt.kind === 'slots' && canAct(st.prompt.p)) { if (slot) promptSlotClick(slot.dataset.sid); else if (!e.target.closest('.banner')) toast('효과 처리 중이에요. 빛나는 포켓몬을 고르세요'); return; }
    if (App.pick) {
      if (slot && App.pick.sids.has(slot.dataset.sid)) { const pk = App.pick; App.pick = null; pk.onPick(slot.dataset.sid); }
      else if (!e.target.closest('.banner')) { App.pick = null; renderGame(); }
      return;
    }
    if (e.target.closest('.banner,.effect')) return;
    const pr = e.target.closest('[data-prize]'); if (pr) { const [p, i] = pr.dataset.prize.split(':'); return prizeClick(+p, +i); }
    if (slot) return slotMenu(slot.dataset.sid, e.clientX, e.clientY);
    const pile = e.target.closest('[data-pile]'); if (pile) { const [k, p] = pile.dataset.pile.split(':'); return pileMenu(k, +p, e.clientX, e.clientY); }
    const sd = e.target.closest('[data-stad]');
    if (sd) {
      const iid = st.stadium.iid, sc = card(st, iid), pr = parseProg(fxOfCard(sc)); showDetail(st.cards[iid]);
      const items = [{ h: esc(cname(sc)) }];
      if (pr.trig === 'once' && st.phase === 'play' && canAct(st.cur)) items.push({ label: `🏟 스타디움 효과 사용 (${esc(st.players[st.cur].name)})`, cls: 'pri', fn: () => act({ type: 'stadiumUse', p: st.cur }) });
      if (canAct(ownerOf(iid))) items.push({ label: '🗑 트래시', fn: () => act({ type: 'move', iid, to: 'discard' }) }, { label: '✋ 패로', fn: () => act({ type: 'move', iid, to: 'hand' }) });
      items.push({ label: '🔍 카드 보기', fn: () => showDetail(st.cards[iid]) });
      openMenu(e.clientX, e.clientY, items); return;
    }
    const cd = e.target.closest('[data-cid]'); if (cd) showDetail(cd.dataset.cid);
  });
  g.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || drag) return; const c = e.target.closest('[data-cid]');
    if (!c || c.closest('.back,#zoom,.koghost,.reveal')) return;
    $('#detail').innerHTML = detailHTML(c.dataset.cid);
    if (innerWidth >= 800 && !c.closest('#side,#modal,#menu')) zoomShow(c.dataset.cid, c);
  });
  g.addEventListener('pointerout', e => { if (e.pointerType !== 'mouse') return; const c = e.target.closest('[data-cid]'); if (c && (!e.relatedTarget || !c.contains(e.relatedTarget))) zoomHide(); });
  addEventListener('pointerdown', zoomHide, true);
  $('#chatf').addEventListener('submit', e => { e.preventDefault(); const v = $('#chat').value.trim(); if (!v) return; $('#chat').value = ''; act({ type: 'chat', p: viewerP(), text: v }); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenu(); if (App.pick) { App.pick = null; renderGame(); } } });
}
// 패에서 바로 벤치에 낼 수 있는 특성(파이어로 ex의 신나는 다이브 등)
function handAbIdx(c) { return (c.ab || []).findIndex(ab => parseProg(fxOfAb(ab)).trig === 'fromhand'); }
function handleDrop(iid, d) {
  const st = ST(), c = card(st, iid), p = ownerOf(iid), P = st.players[p];
  const [k, v] = d.split(':');
  if (k === 'slot') {
    const f = findSlot(st, v); if (!f) return;
    if (f.p !== p) { toast('상대 포켓몬에는 놓을 수 없어요', 'err'); return; }
    const t = topCard(st, f.slot);
    if (isEnergy(c)) return act({ type: 'attachEnergy', iid, sid: v });
    if (isTool(c)) return act({ type: 'attachTool', iid, sid: v });
    if (isPk(c)) {
      if (c.f === t.n) return act({ type: 'evolve', iid, sid: v });
      if (has(c, 'Stage 2') && isBasicPk(t) && P.hand.some(i => card(st, i).n === 'Rare Candy')) return ask('이상한사탕', `이상한사탕을 사용해 ${esc(cname(t))} → ${esc(cname(c))}로 진화할까요?`, '사용', () => act({ type: 'evolve', iid, sid: v, candy: true }));
      if (isBasicPk(c)) return act({ type: f.where === 'active' || st.players[p].active ? 'toBench' : 'toActive', iid });
      if (handAbIdx(c) >= 0) return act({ type: 'abilityHand', iid, idx: handAbIdx(c) });
      return act({ type: 'evolve', iid, sid: v });
    }
    if (isStadium(c)) return act({ type: 'stadium', iid });
    if (c.s === 'T') return act({ type: 'trainer', iid });
  }
  if (k === 'active' || k === 'bench') {
    if (+v !== p) return toast('내 필드에 놓으세요', 'err');
    if (isPk(c) && !isBasicPk(c) && handAbIdx(c) >= 0) return act({ type: 'abilityHand', iid, idx: handAbIdx(c) });
    if (isPk(c) && !isBasicPk(c)) return pickEvolve(iid);
    if (isPk(c)) return act({ type: k === 'active' && !P.active ? 'toActive' : 'toBench', iid });
    if (isStadium(c)) return act({ type: 'stadium', iid });
    if (c.s === 'T' && !isTool(c)) return act({ type: 'trainer', iid });
    if (isEnergy(c) || isTool(c)) return pickAttach(iid);
  }
  if (k === 'stadium' || k === 'play') {
    if (isStadium(c)) return act({ type: 'stadium', iid });
    if (c.s === 'T' && !isTool(c)) return act({ type: 'trainer', iid });
    if (isBasicPk(c)) return act({ type: P.active ? 'toBench' : 'toActive', iid });
    if (isEnergy(c) || isTool(c)) return pickAttach(iid);
    if (isPk(c) && handAbIdx(c) >= 0 && !allSlots(st, p).some(s => topCard(st, s).n === c.f)) return act({ type: 'abilityHand', iid, idx: handAbIdx(c) });
    if (isPk(c)) return pickEvolve(iid);
  }
  if (k === 'discard') return act({ type: 'move', iid, to: 'discard' });
  if (k === 'deck') return act({ type: 'move', iid, to: 'deckTop' });
}
