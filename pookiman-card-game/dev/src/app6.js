/* ===== AI 대전 연결 ===== */
const AI_DESC = {
  1: '규칙만 지키며 대체로 무작위로 둬요. 카드 효과와 조작을 익히기 좋아요.',
  2: '덱의 운영 계획(주력 공격수·진화 라인·지원 포켓몬)을 알고 둬요. 서치·드로우는 이득을 따져 쓰고, 공격 전에 게스트·교체·에너지로 기절을 노려요.',
  3: '중급의 판단에 더해, 수를 하나씩 시뮬레이션하고 남은 차례를 끝까지 읽어 본 뒤 가장 좋은 국면을 골라요.',
  4: '상급보다 숨은 정보(덱 순서·상대 패)를 더 여러 번 가정해 평균을 내고, 유력한 수는 다시 검증해서 골라요. 효과 선택도 읽어서 골라요.'
};
const AI_SPEED_KO = { slow: '느리게', normal: '보통', fast: '빠르게' };
const AI_P = 1;
function startAI(d1, d2, lv, sk) {
  const go = () => {
    aiStop(); const s1 = sk || deckSkin(d1); App.skins = [s1, autoSkin(d2, s1)]; FX.prev = null; FX.hand = null;
    App.mode = 'ai'; App.me = 0; App.view = 0; App.hist = []; App.histBy = []; App.lastLog = 0; App.effect = null; App.decksUsed = [d1, d2];
    App.aiLv = lv; AI.cache = {}; AI.memo = null; App.gauntlet = null;
    App.st = newGame({ names: [App.settings.name || '나', `AI (${AI_LEVELS[lv]})`], deckNames: [d1.name, d2.name], decks: [expand(d1), expand(d2)] });
    show('game'); aiTick();
  };
  const v = validateDeck(d1.cards);
  if (!v.ok) { modal({ title: '덱을 확인해 주세요', html: `<p><b>${esc(d1.name)}</b></p><div class="errs">${v.errs.map(esc).join('<br>')}</div><p class="mute">규칙에 맞지 않지만 연습용으로 그대로 시작할 수 있어요.</p>`, buttons: [{ label: '취소' }, { label: '그래도 시작', cls: 'pri', fn: go }] }); return; }
  go();
}
/* ===== 메타 TOP 20 도전: AI가 메타 덱 20개를 차례로 들고 나온다 ===== */
function gauntRec(lv) { const s = App.settings; s.gaunt = s.gaunt || {}; return (s.gaunt[lv] = s.gaunt[lv] || {}); }
function gauntWins(lv) { const r = gauntRec(lv); return META.filter(d => r[d.id] === 'W').length; }
// 도전 순서: 낮은 순위 → 1위 (마지막 상대가 우승 덱)
function gauntRank(d) { const m = (d.sub || '').match(/(\d+)위/); return m ? +m[1] : 999; }
function gauntOrder() { return META.slice().sort((a, b) => gauntRank(b) - gauntRank(a)); }
function gauntNextDeck(lv) { const r = gauntRec(lv); return gauntOrder().find(d => r[d.id] !== 'W') || null; }
function gauntStart(opp) {
  const lv = App.settings.aiLv || 2;
  opp = opp || gauntNextDeck(lv);
  if (!opp) { gauntBoard(); return; }
  closeModal();
  openPrep({ title: `TOP 20 도전 · ${AI_LEVELS[lv]} · 상대: ${opp.name}`, onStart: (mine, sk) => { startAI(mine, opp, lv, sk); App.gauntlet = { lv, id: opp.id, done: false }; } });
}
function gauntRecord(st) {
  const g = App.gauntlet; if (!g || g.done || st.phase !== 'over') return;
  g.done = true; const r = gauntRec(g.lv); const d = deckById(g.id);
  const win = st.winner === 0;
  if (win) r[g.id] = 'W'; else if (r[g.id] !== 'W') r[g.id] = 'L';
  saveSettings();
  const n = gauntWins(g.lv);
  toast(win ? `🏆 TOP 20 도전: ${esc(d ? d.name : '')} 격파! (${n}/${META.length})` : `TOP 20 도전: ${esc(d ? d.name : '')}에게 졌어요. 다시 도전해 보세요 (${n}/${META.length})`);
}
function gauntBoard() {
  const lv = App.settings.aiLv || 2, r = gauntRec(lv), n = gauntWins(lv);
  const rows = gauntOrder().map((d, i) => `<div class="grow ${r[d.id] === 'W' ? 'w' : r[d.id] === 'L' ? 'l' : ''}"><span class="gno">${i + 1}</span><span class="gnm">${esc(d.name)}<small>${esc(d.sub)}</small></span><span class="gst">${r[d.id] === 'W' ? '🏆 격파' : r[d.id] === 'L' ? '패배' : '—'}</span><button class="sm" data-gd="${d.id}">도전</button></div>`).join('');
  modal({ title: `메타 TOP 20 도전 · ${AI_LEVELS[lv]} (${n}/${META.length})`, wide: true,
    html: `<p class="mute" style="margin-top:0">AI가 메타 덱 20개를 하나씩 들고 나와요. 리저널 순위가 낮은 덱부터 시작해 마지막에 우승 덱과 붙어요. 이기면 🏆 격파로 기록되고, 난이도마다 따로 기록돼요. 각 덱은 그 덱의 운영 계획(주력 공격수·진화 라인·지원 포켓몬)대로 AI가 플레이해요.</p>${n === META.length ? '<p><b>🎉 이 난이도의 메타 덱 20개를 모두 격파했어요!</b></p>' : ''}<div class="gboard">${rows}</div>`,
    buttons: [{ label: '기록 초기화', fn: () => ask('기록 초기화', `${AI_LEVELS[lv]} 난이도의 TOP 20 도전 기록을 지울까요?`, '지우기', () => { App.settings.gaunt[lv] = {}; saveSettings(); renderHome(); }) }, { label: '닫기' }, n < META.length ? { label: '다음 상대와 대전 ›', cls: 'pri', fn: () => gauntStart() } : null].filter(Boolean) });
  $$('[data-gd]').forEach(b => b.onclick = () => gauntStart(deckById(b.dataset.gd)));
}
function aiStop() { clearTimeout(App.aiT); App.aiT = null; if (App.aiBusy) { App.aiBusy = false; } }
// AI가 지금 무언가 해야 하는 상태인가 (가볍게 판단)
function aiNeeds(st) {
  if (!st || st.phase === 'over') return false;
  if (st.prompt) return st.prompt.p === AI_P;
  if (st.phase === 'toss') return st.tossWinner === AI_P;
  if (st.phase === 'setup') return !st.players[AI_P].ready;
  const P = st.players[AI_P], O = st.players[1 - AI_P];
  if (P.pend > 0 || (!P.active && P.bench.length)) return true;
  if (st.cur !== AI_P) return false;
  return !(O.pend > 0 || (!O.active && O.bench.length));
}
function aiDelay(st) {
  const sp = App.settings.aiSpeed || 'normal';
  const base = { slow: 1300, normal: 700, fast: 220 }[sp];
  if (st.prompt) return base * 0.6;
  if (st.phase !== 'play') return base * 0.5;
  return base;
}
function aiTick() {
  if (!isAI() || App.screen !== 'game') return;
  const st = ST();
  if (App.aiT) return; // 이미 예약됨
  if (!aiNeeds(st)) { if (App.aiBusy) { App.aiBusy = false; renderBar(); } return; }
  if (!App.aiBusy) { App.aiBusy = true; renderBar(); }
  App.aiT = setTimeout(() => {
    App.aiT = null;
    if (!isAI() || App.screen !== 'game') { App.aiBusy = false; return; }
    const st = ST();
    if (!aiNeeds(st)) { App.aiBusy = false; renderBar(); return; }
    let a = null;
    try { a = aiAction(st, AI_P, App.aiLv); } catch (e) { console.error(e); }
    if (!a) { App.aiBusy = false; renderBar(); return; }
    const ok = run(a, AI_P, err => {
      console.warn('AI 행동 실패', a, err && err.err);
      const fb = st.prompt ? { type: 'cancelFx' } : st.phase === 'play' && st.cur === AI_P ? { type: 'endTurn', force: true } : null;
      if (fb) run(fb, AI_P, () => { App.aiBusy = false; renderBar(); });
    });
    if (ok && !aiNeeds(ST())) { App.aiBusy = false; renderBar(); }
  }, aiDelay(st));
}
