/* ===== 규칙 엔진 + 카드 효과 인터프리터 (순수 함수: state + action → state) ===== */
const DB = {};
let TX = [];
function initDB(cards, tx) { for (const c of cards) DB[c.i] = c; if (tx) TX = tx; }
const TYPE_KO = { G: '풀', R: '불꽃', W: '물', L: '번개', P: '초', F: '격투', D: '악', M: '강철', N: '드래곤', C: '무색', Y: '페어리' };
const COND_KO = { psn: '독', brn: '화상', slp: '잠듦', par: '마비', cnf: '혼란' };

const card = (st, iid) => DB[st.cards[iid]];
const cname = c => (c ? (c.k || c.n) : '?');
const has = (c, s) => !!(c && c.u && c.u.includes(s));
const isPk = c => c && (c.s === 'P' || isFossil(c));
const isBasicPk = c => c && ((c.s === 'P' && has(c, 'Basic')) || isFossil(c));
const isEnergy = c => c && c.s === 'E';
const isBasicEnergy = c => isEnergy(c) && has(c, 'Basic');
const isTool = c => c && c.s === 'T' && has(c, 'Pokémon Tool');
const isSupporter = c => c && c.s === 'T' && has(c, 'Supporter');
const isStadium = c => c && c.s === 'T' && has(c, 'Stadium');
const isItem = c => c && c.s === 'T' && !isSupporter(c) && !isStadium(c) && !isTool(c);
const isEx = c => has(c, 'ex') || has(c, 'V') || has(c, 'VMAX') || has(c, 'VSTAR');
const isFossil = c => c && c.s === 'T' && /^Antique .* Fossil$/.test(c.n);
const ownerOf = iid => (iid[0] === 'a' ? 0 : 1);
const atkName = a => a ? (a[4] || a[0]) : '';
const abName = a => a ? (a[2] || a[0]) : '';
const txOf = id => (id >= 0 && TX[id]) ? TX[id] : null;
const fxOfAtk = a => { const t = txOf(a && a[5]); return t ? t[1] : (a && a[3] ? 'M' : ''); };
const fxOfAb = a => { const t = txOf(a && a[3]); return t ? t[1] : 'M'; };
const koOfAtk = a => { const t = txOf(a && a[5]); return t ? t[0] : (a && a[3]) || ''; };
const koOfAb = a => { const t = txOf(a && a[3]); return t ? t[0] : (a && a[1]) || ''; };
function fxOfCard(c) { if (!c || !c.ri) return ''; return c.ri.filter(i => i >= 0).map(i => TX[i][1]).join(';'); }
function koOfCard(c) { if (!c || !c.ri) return (c && c.ru || []).join(' '); return c.ri.map((i, k) => i >= 0 ? TX[i][0] : genericKo(c.ru[k])).join(' '); }
const GENERIC_KO = {
  'You may play only 1 Supporter card during your turn.': '서포트는 자신의 차례에 1장만 사용할 수 있다.',
  'You may play any number of Item cards during your turn.': '아이템은 자신의 차례에 몇 장이라도 사용할 수 있다.',
  "Pokémon ex rule: When your Pokémon ex is Knocked Out, your opponent takes 2 Prize cards.": '포켓몬 ex 룰: 포켓몬 ex가 기절하면, 상대는 프라이즈를 2장 가져간다.',
  'When your Pokémon ex is Knocked Out, your opponent takes 2 Prize cards.': '포켓몬 ex가 기절하면, 상대는 프라이즈를 2장 가져간다.',
  'Mega Evolution ex Rule: When your Mega Evolution Pokémon ex is Knocked Out, your opponent takes 3 Prize cards.': '메가진화 포켓몬 ex 룰: 메가진화 포켓몬 ex가 기절하면, 상대는 프라이즈를 3장 가져간다.',
  "As long as this Pokémon is on your Bench, prevent all damage done to this Pokémon by attacks (both yours and your opponent's).": '이 포켓몬이 벤치에 있는 한, 기술의 데미지(서로)를 받지 않는다.',
  "Tera: As long as this Pokémon is on your Bench, prevent all damage done to this Pokémon by attacks (both yours and your opponent's).": '테라스탈: 이 포켓몬이 벤치에 있는 한, 기술의 데미지(서로)를 받지 않는다.',
  'You may attach any number of Pokémon Tools to your Pokémon during your turn. You may attach only 1 Pokémon Tool to each Pokémon, and it stays attached.': '포켓몬의 도구는 자신의 차례에 몇 장이라도 붙일 수 있다. 포켓몬 1마리에 1장만 붙일 수 있으며, 붙인 채로 둔다.',
  'ACE SPEC: You can\'t have more than 1 ACE SPEC card in your deck.': 'ACE SPEC: 덱에 ACE SPEC 카드는 1장만 넣을 수 있다.',
  "You can't have more than 1 ACE SPEC card in your deck.": '덱에 ACE SPEC 카드는 1장만 넣을 수 있다.',
  "Attach a Pokémon Tool to 1 of your Pokémon that doesn't already have a Pokémon Tool attached.": '포켓몬의 도구가 붙어 있지 않은 자신의 포켓몬 1마리에게 붙인다.'
};
function genericKo(s) { if (!s) return ''; if (GENERIC_KO[s]) return GENERIC_KO[s]; if (/^You may play only 1 Stadium card/.test(s)) return '스타디움은 자신의 차례에 1장만 낼 수 있다. 배틀필드 옆에 놓고, 다른 스타디움이 나오면 트래시한다. 같은 이름의 스타디움은 낼 수 없다.'; return s; }

function rnd(n) { return Math.floor(Math.random() * n); }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const flip = () => Math.random() < 0.5;
function josa(m) {
  return m.replace(/([^\s(])(을\(를\)|은\(는\)|이\(가\)|과\(와\)|으로\(로\))/g, (all, ch, pr) => {
    const code = ch.charCodeAt(0); let bat;
    if (code >= 0xac00 && code <= 0xd7a3) bat = (code - 0xac00) % 28 !== 0;
    else if (/[xX]/.test(ch)) bat = false; else if (/[0-9]/.test(ch)) bat = /[013678]/.test(ch); else return all;
    if (pr[0] === '으') return ch + (bat && (code - 0xac00) % 28 !== 8 ? '으로' : '로');
    return ch + (bat ? pr[0] : pr[2]);
  });
}

function newPlayer(name, deckName) {
  return { name, deckName, deck: [], hand: [], discard: [], lost: [], prizes: [], active: null, bench: [], benchMax: 5, ready: false, mull: 0, bonus: 0, pend: 0, showHand: false, koTurn: -9, lastTaken: null };
}
function newGame(o) {
  const st = { v: 2, cards: {}, players: [], turn: 0, cur: 0, first: null, phase: 'toss', tossWinner: rnd(2), stadium: null, flags: {}, log: [], winner: null, reason: '', seq: 0, boost: [], fx: null, prompt: null, pseq: 0 };
  for (let p = 0; p < 2; p++) {
    const P = newPlayer(o.names[p], o.deckNames[p]);
    P.deck = o.decks[p].map((cid, i) => { const iid = (p ? 'b' : 'a') + i; st.cards[iid] = cid; return iid; });
    shuffle(P.deck); st.players.push(P);
  }
  log(st, -1, `동전 던지기: ${st.players[st.tossWinner].name} 승리! 선공/후공을 정하세요.`, 'coin', { r: st.tossWinner === 0 ? 'H' : 'T' });
  return st;
}
function log(st, p, m, k = 'act', extra) {
  if (k !== 'chat') m = josa(m);
  st.log.push(Object.assign({ n: st.log.length ? st.log[st.log.length - 1].n + 1 : 1, t: st.turn, p, m, k }, extra || {}));
  if (st.log.length > 300) st.log.splice(0, st.log.length - 300);
}

/* ---- 위치 ---- */
function allSlots(st, p) { const P = st.players[p]; return (P.active ? [P.active] : []).concat(P.bench); }
function findSlot(st, sid) {
  for (let p = 0; p < 2; p++) {
    const P = st.players[p];
    if (P.active && P.active.sid === sid) return { p, slot: P.active, where: 'active' };
    const i = P.bench.findIndex(s => s.sid === sid);
    if (i >= 0) return { p, slot: P.bench[i], where: 'bench', idx: i };
  }
  return null;
}
const slotOf = (st, sid) => { const f = findSlot(st, sid); return f && f.slot; };
const sideOf = (st, sid) => { const f = findSlot(st, sid); return f ? f.p : -1; };
const isActive = (st, s) => s && st.players.some(P => P.active === s);
function locate(st, iid) {
  const p = ownerOf(iid), P = st.players[p];
  for (const z of ['hand', 'deck', 'discard', 'lost']) { const i = P[z].indexOf(iid); if (i >= 0) return { p, z, i }; }
  const pi = P.prizes.indexOf(iid); if (pi >= 0) return { p, z: 'prizes', i: pi };
  if (st.stadium && st.stadium.iid === iid) return { p, z: 'stadium' };
  for (let q = 0; q < 2; q++) for (const s of allSlots(st, q)) for (const part of ['pk', 'en', 'tl']) { const i = s[part].indexOf(iid); if (i >= 0) return { p, z: 'slot', slot: s, part, i, sp: q }; }
  return null;
}
function removeSlot(st, sid) { const f = findSlot(st, sid); if (!f) return; const P = st.players[f.p]; if (f.where === 'active') P.active = null; else P.bench.splice(f.idx, 1); }
function slotCards(s) { return s.pk.concat(s.en, s.tl); }
function detach(st, iid) {
  const L = locate(st, iid); if (!L) return null;
  const P = st.players[L.p];
  if (L.z === 'slot') {
    L.slot[L.part].splice(L.i, 1);
    if (L.part === 'pk' && L.slot.pk.length === 0) { for (const c of L.slot.en.concat(L.slot.tl)) st.players[ownerOf(c)].discard.push(c); removeSlot(st, L.slot.sid); }
  } else if (L.z === 'stadium') st.stadium = null;
  else if (L.z === 'prizes') P.prizes.splice(L.i, 1);
  else P[L.z].splice(L.i, 1);
  return L;
}
function newSlot(st, iid) { return { sid: 's' + (++st.seq), pk: [iid], en: [], tl: [], dmg: 0, cond: {}, played: st.turn, evo: -1, hpMod: 0, fx: {} }; }
const topCard = (st, s) => card(st, s.pk[s.pk.length - 1]);
function draw(st, p, n, silent) { const P = st.players[p]; let k = 0; for (; k < n && P.deck.length; k++) P.hand.push(P.deck.shift()); if (!silent) log(st, p, `${P.name}: 카드 ${k}장 드로우`); return k; }
function win(st, p, reason) { if (st.phase === 'over') return; st.phase = 'over'; st.winner = p; st.reason = reason; st.prompt = null; st.fx = null; log(st, -1, p < 0 ? `무승부 — ${reason}` : `🏆 ${st.players[p].name} 승리! (${reason})`, 'sys'); }

/* ===== 패시브 (도구·특수 에너지·특성·스타디움) ===== */
const PASS = {};
function passivesOf(fx) {
  if (PASS[fx]) return PASS[fx];
  const out = [];
  for (const raw of (fx || '').split(';')) { const s = raw.trim(); if (s[0] !== '@') continue; const body = s.slice(1); const sp = body.indexOf(' '); out.push({ key: sp > 0 ? body.slice(0, sp) : body, prog: sp > 0 ? body.slice(sp + 1) : '' }); }
  return (PASS[fx] = out);
}
const pkey = (list, re) => list.filter(x => re.test(x.key));
function stadiumPass(st) { if (!st.stadium) return []; return passivesOf(fxOfCard(card(st, st.stadium.iid))); }
const stadHas = (st, re) => pkey(stadiumPass(st), re);
function toolPass(st, s) { if (stadHas(st, /^notools$/).length) return []; return s.tl.flatMap(t => passivesOf(fxOfCard(card(st, t))).map(x => Object.assign({ iid: t }, x))); }
function energyPass(st, s) { return s.en.flatMap(e => { const c = card(st, e); return isBasicEnergy(c) ? [] : passivesOf(fxOfCard(c)).map(x => Object.assign({ iid: e }, x)); }); }
function rawAbKeys(st, s) { const c = topCard(st, s); if (!c || !c.ab) return []; return c.ab.flatMap(a => passivesOf(fxOfAb(a)).map(x => x.key)); }
function abilityActive(st, s) {
  const c = topCard(st, s); if (!c || !c.ab) return false;
  for (const x of stadHas(st, /^noab:/)) if (matchCard(st, c, x.key.slice(5), {}, null)) return false;
  const q = sideOf(st, s.sid);
  for (let r = 0; r < 2; r++) {
    const R = st.players[r];
    if (R.active && R.active !== s) {
      const ks = rawAbKeys(st, R.active);
      if (ks.includes('noabRule') && (isEx(c) || has(c, 'MEGA')) && !has(c, 'Future')) return false;
      if (ks.includes('noabOA') && r !== q && st.players[q].active === s && !(c.ab || []).some(a => a[0] === 'Midnight Fluttering')) return false;
    }
    for (const b of R.bench) if (b !== s && rawAbKeys(st, b).includes('noabBenchSt2') && has(c, 'Stage 2') && q >= 0 && st.players[q].bench.includes(s)) return false;
  }
  if ((c.ab || []).some(a => /koSelf/.test(fxOfAb(a)))) for (const t of allSlots(st, 0).concat(allSlots(st, 1))) if (t !== s && rawAbKeys(st, t).includes('noabKO')) return false;
  return true;
}
function slotTypes(st, s) {
  const c = topCard(st, s); if (!c) return ''; let t = c.t || '';
  for (const x of abPass(st, s)) { const m = x.key.match(/^ptype:([A-Z]+)$/); if (m && (!x.prog || evalCond(st, { p: sideOf(st, s.sid), src: s.sid, vars: {} }, x.prog))) t = m[1]; }
  return t;
}
function slotHolding(st, iid) { for (let q = 0; q < 2; q++) for (const s of allSlots(st, q)) if (s.en.includes(iid) || s.tl.includes(iid)) return s; return null; }
function abPass(st, s) { if (!abilityActive(st, s)) return []; const c = topCard(st, s); return (c.ab || []).flatMap(a => passivesOf(fxOfAb(a))); }
function teamAbPass(st, p, re) { const out = []; for (const s of allSlots(st, p)) for (const x of abPass(st, s)) if (re.test(x.key)) out.push(Object.assign({ src: s }, x)); return out; }

function energyProvides(st, iid, holder, slot) {
  const c = card(st, iid);
  if (isBasicEnergy(c)) { if (c.t === 'G' && holder !== undefined && teamAbPass(st, holder, /^doubleG$/).length) return 'GG'; return c.t || 'C'; }
  if (/^(Neo Upper|Prism|Ignition|Luminous) Energy$/.test(c.n)) {
    const sl = slot || slotHolding(st, iid); const top = sl && topCard(st, sl);
    if (top) {
      if (c.n === 'Neo Upper Energy') return has(top, 'Stage 2') ? '**' : 'C';
      if (c.n === 'Prism Energy') return isBasicPk(top) ? '*' : 'C';
      if (c.n === 'Ignition Energy') return (top.s === 'P' && !has(top, 'Basic')) ? 'CCC' : 'C';
      if (c.n === 'Luminous Energy') return sl.en.some(e => e !== iid && !isBasicEnergy(card(st, e))) ? 'C' : '*';
    }
  }
  const pv = passivesOf(fxOfCard(c)).find(x => x.key.startsWith('prov:'));
  if (pv) return pv.key.slice(5);
  return 'C';
}
function provOfCard(c) { if (isBasicEnergy(c)) return c.t || 'C'; const pv = passivesOf(fxOfCard(c)).find(x => x.key.startsWith('prov:')); return pv ? pv.key.slice(5) : 'C'; }
function canPay(st, slot, cost, atk) {
  const holder = sideOf(st, slot.sid); const top = topCard(st, slot); const an = atk && atk[0] ? atk[0].replace(/ /g, '_') : '';
  const cx = { p: holder, src: slot.sid, vars: {} };
  const ap = abPass(st, slot);
  if (atk) for (const x of ap) {
    let m = x.key.match(/^pignoreAll:(.+)$/); if (m && m[1] === an && (!x.prog || evalCond(st, cx, x.prog))) return true;
    m = x.key.match(/^palt:([^:]+):([A-Z]+)$/); if (m && m[1] === an && evalCond(st, cx, x.prog) && canPay(st, slot, m[2])) return true;
  }
  if (atk) { const pr = parseProg(fxOfAtk(atk)); for (const s of pr.steps) if (s.op === 'altcost' && s.conds.every(c => evalCond(st, cx, c)) && canPay(st, slot, s.args[0] || '')) return true; }
  const pool = []; for (const e of slot.en) for (const t of energyProvides(st, e, holder, slot)) pool.push(t);
  const need = cost.split('').filter(x => x && x !== 'C'); let nC = cost.split('').filter(x => x === 'C').length;
  let discount = 0;
  if (atk) {
    for (const tp of toolPass(st, slot)) { const m = tp.key.match(/^cost-1(?::(.+))?$/); if (!m) continue; const f = m[1]; if (!f || (f === 'behind' ? st.players[holder].prizes.length > st.players[1 - holder].prizes.length : matchCard(st, top, f, {}, slot))) discount++; }
    for (const x of stadHas(st, /^scost\+1:/)) if (matchCard(st, top, x.key.slice(8), {}, slot)) nC++;
    if (slot.fx.cu >= st.turn) nC++;
    for (const x of ap) {
      let m = x.key.match(/^pcostC-(?::(.+))?$/); if (m && (!m[1] || m[1] === an)) nC -= countWord(st, cx, x.prog);
      if (x.key === 'pignoreC' && evalCond(st, cx, x.prog)) nC = -99;
    }
    nC = Math.max(0, nC);
  }
  let miss = 0;
  for (const t of need) { let k = pool.indexOf(t); if (k < 0) k = pool.indexOf('*'); if (k < 0) { miss++; continue; } pool.splice(k, 1); }
  if (pool.length < nC) miss += nC - pool.length;
  return miss <= discount;
}
function maxHp(st, s) {
  const c = topCard(st, s); if (!c) return 0;
  let hp = (isFossil(c) ? 60 : (c.hp || 0)) + (s.hpMod || 0);
  const p = sideOf(st, s.sid);
  for (const x of toolPass(st, s).concat(energyPass(st, s))) { const m = x.key.match(/^hp\+(\d+)(?::(.+))?$/); if (m && (!m[2] || matchCard(st, c, m[2], {}, s))) hp += +m[1]; }
  for (const x of abPass(st, s)) {
    let m = x.key.match(/^php\+(\d+)(?::(.+))?$/); if (m && (!m[2] || evalCond(st, { p, src: s.sid, vars: {} }, m[2]))) hp += +m[1];
    m = x.key.match(/^hpPerOprz:(\d+)$/); if (m) hp += +m[1] * (6 - st.players[1 - p].prizes.length);
    m = x.key.match(/^hpPerE:(\w):(\d+)$/); if (m) hp += +m[2] * countEnergy(st, s, m[1]);
  }
  if (p >= 0) for (const x of teamAbPass(st, p, /^mhp\+/)) hp += +x.key.slice(4);
  for (const x of stadHas(st, /^shp[+-]/)) { const m = x.key.match(/^shp([+-]\d+):(.+)$/); if (m && matchCard(st, c, m[2], {}, s)) hp += +m[1]; }
  return Math.max(10, hp);
}
function retreatCost(st, s) {
  const c = topCard(st, s); if (!c) return 0; if (isFossil(c)) return 99;
  let rc = c.rc || 0; const p = sideOf(st, s.sid);
  let zero = false;
  for (const x of toolPass(st, s).concat(energyPass(st, s), abPass(st, s))) {
    const m = x.key.match(/^ret-(\d+)(?::(.+))?$/); if (m) { if (m[2] === 'noenergy') { if (!s.en.length) rc = 0; } else if (!m[2] || matchCard(st, c, m[2], {}, s)) rc -= +m[1]; }
    if (x.key === 'ret0hp30' && maxHp(st, s) - s.dmg <= 30) zero = true;
    if (x.key === 'pret0' && evalCond(st, { p, src: s.sid, vars: {} }, x.prog)) zero = true;
  }
  if (st.players[p].active === s) {
    for (let r = 0; r < 2; r++) { const R = st.players[r].active; if (R) for (const x of toolPass(st, R)) if (x.key === 'gravity') rc += 1; }
    for (const x of teamAbPass(st, 1 - p, /^oretF\+/)) { const m = x.key.match(/^oretF\+(\d+):(.+)$/); if (m && matchCard(st, c, m[2], {}, s)) rc += +m[1]; }
  }
  if (s.fx.cu >= st.turn) rc += 1;
  if (zero) return 0;
  for (const x of teamAbPass(st, p, /^mret-/)) { const m = x.key.match(/^mret-(\d+)(?::(.+))?$/); if (!m[2] || (m[2] === 'eM' ? countEnergy(st, s, 'M') > 0 : matchCard(st, c, m[2], {}, s))) rc -= +m[1]; }
  if (st.players[p].active === s) {
    for (const x of teamAbPass(st, p, /^aret-/)) if (x.src !== s && !isActive(st, x.src)) rc -= +x.key.slice(5);
    for (const x of teamAbPass(st, 1 - p, /^oret\+/)) rc += +x.key.slice(5);
  }
  for (const x of stadHas(st, /^sret-/)) { const m = x.key.match(/^sret-(\d+):(.+)$/); if (m && matchCard(st, c, m[2], {}, s)) rc -= +m[1]; }
  return Math.max(0, rc);
}
function benchMaxOf(st, p) {
  let n = st.players[p].benchMax;
  if (stadHas(st, /^bench8/).length && allSlots(st, p).some(s => has(topCard(st, s), 'Tera'))) n = Math.max(n, 8);
  return n;
}
function prizeValue(st, s) {
  const c = topCard(st, s); let v = (has(c, 'MEGA') && has(c, 'ex')) ? 3 : (isEx(c) ? 2 : 1);
  for (const x of toolPass(st, s).concat(energyPass(st, s))) { const m = x.key.match(/^prize-1(?::(.+))?$/); if (m && (!m[1] || matchCard(st, c, m[1], {}, s))) v -= 1; }
  for (const x of stadHas(st, /^sprize-1/)) if (matchCard(st, c, x.key.slice(9), {}, s)) v -= 1;
  return Math.max(0, v);
}
function countEnergy(st, s, f) {
  const holder = sideOf(st, s.sid); let n = 0;
  for (const e of s.en) {
    const c = card(st, e);
    if (!f) { n += Math.max(1, energyProvides(st, e, holder, s).length); continue; }
    if (f === 'S') { if (!isBasicEnergy(c)) n++; continue; }
    if (f === 'B') { if (isBasicEnergy(c)) n++; continue; }
    if (f.startsWith('name:')) { if (c.n === f.slice(5).replace(/_/g, ' ')) n++; continue; }
    const pv = energyProvides(st, e, holder, s);
    for (const t of pv) if (f.includes(t) || t === '*') n++;
  }
  return n;
}

/* ===== 필터 ===== */
function matchCard(st, c, F, ctx, slot) {
  if (!F || F === 'any') return !!c;
  if (!c) return false;
  return F.split('/').some(alt => alt.split('+').every(a => matchAtom(st, c, a, ctx || {}, slot)));
}
function matchAtom(st, c, a, ctx, s) {
  if (a[0] === '!') return !matchAtom(st, c, a.slice(1), ctx, s);
  const [k, ...rest] = a.split(':'); const v = rest.join(':');
  switch (k) {
    case 'any': return true;
    case 'pk': return isPk(c);
    case 'basic': return isBasicPk(c);
    case 'evo': return c.s === 'P' && !has(c, 'Basic');
    case 'st1': return has(c, 'Stage 1');
    case 'st2': return has(c, 'Stage 2');
    case 'ex': return isEx(c);
    case 'mega': return has(c, 'MEGA');
    case 'tera': return has(c, 'Tera');
    case 'ancient': return has(c, 'Ancient');
    case 'future': return has(c, 'Future');
    case 'noRule': return isPk(c) && !isEx(c) && !has(c, 'MEGA');
    case 'E': return isEnergy(c);
    case 'bE': return isBasicEnergy(c) && (!v || c.t === v);
    case 'sE': return isEnergy(c) && !isBasicEnergy(c);
    case 'T': return c.s === 'T';
    case 'sup': return isSupporter(c);
    case 'item': return isItem(c);
    case 'tool': return isTool(c);
    case 'stad': return isStadium(c);
    case 'type': return isEnergy(c) ? (isBasicEnergy(c) ? c.t === v : provOfCard(c).includes(v)) : (s ? slotTypes(st, s).includes(v) : !!(c.t && c.t.includes(v)));
    case 'acespec': return has(c, 'ACE SPEC');
    case 'name': return c.n === v.replace(/_/g, ' ');
    case 'namehas': return c.n.includes(v.replace(/_/g, ' '));
    case 'from': return c.f === v.replace(/_/g, ' ');
    case 'hasatk': return (c.at || []).some(x => x[0] === v.replace(/_/g, ' '));
    case 'hasab': return v ? (c.ab || []).some(x => x[0] === v.replace(/_/g, ' ')) : !!(c.ab && c.ab.length);
    case 'resF': return !!(c.r && c.r[0] === 'F');
    case 'oppname': { const o = 1 - (ctx.p || 0); return allSlots(st, o).some(sl => topCard(st, sl).n === c.n); }
    case 'typeOfEA': { const A = ctx.src && slotOf(st, ctx.src); if (!A) return false; const ts = A.en.map(e => card(st, e)).filter(isBasicEnergy).map(e => e.t); return !!(c.t && ts.some(t => c.t.includes(t))); }
    case 'notlast': return !ctx.lastPicked || !(c.t && c.t === ctx.lastPicked.t);
    case 'difftype': return true;
    default: break;
  }
  // 슬롯 기반 조건
  if (s) {
    if (k === 'dmg') return s.dmg > 0;
    if (k === 'full') return s.dmg === 0;
    if (k === 'notA') return s.sid !== ctx.src;
    if (k === 'healed') return (ctx.healed || []).includes(s.sid);
    if (k === 'hasSE') return s.en.some(e => !isBasicEnergy(card(st, e)));
    if (k === 'stype') return slotTypes(st, s).includes(v);
    if (k === 'sE') return s.en.some(e => !isBasicEnergy(card(st, e)));
    if (/^e[A-Z]$/.test(k)) return countEnergy(st, s, k[1]) > 0;
    if (k === 'eName') return countEnergy(st, s, 'name:' + v) > 0;
    let m = a.match(/^hpleft<=(\d+)$/); if (m) return maxHp(st, s) - s.dmg <= +m[1];
    m = a.match(/^cnt=(\d+)$/); if (m) return s.dmg === 10 * +m[1];
    if (k === 'maxhp30') return maxHp(st, s) === 30;
  }
  let m = a.match(/^hp<=(\d+)$/); if (m) return isPk(c) && (c.hp || 60) <= +m[1];
  if (k === 'energized') return s ? s.en.length > 0 : false;
  if (k === 'poisoned') return s ? !!s.cond.psn : false;
  if (k === 'burned') return s ? !!s.cond.brn : false;
  return false;
}
function matchSlot(st, s, F, ctx) { if (!F) return true; return matchCard(st, topCard(st, s), F, ctx, s); }

/* ===== 수치·조건 ===== */
function countWord(st, ctx, w) {
  const p = ctx.p, o = 1 - p, P = st.players[p], O = st.players[o];
  const A = ctx.src ? slotOf(st, ctx.src) : null, D = O.active;
  const V = ctx.vars || {};
  if (w in V) return V[w];
  if (/^\d+$/.test(w)) return +w;
  const [k, ...r] = w.split(':'); const f = r.join(':');
  const cnt = (list, F) => list.filter(i => matchCard(st, card(st, i), F || 'any', ctx)).length;
  switch (k) {
    case 'eA': return A ? countEnergy(st, A, f) : 0;
    case 'eD': return D ? countEnergy(st, D, f) : 0;
    case 'eMA': return P.active ? countEnergy(st, P.active, f) : 0;
    case 'eBoth': return (A ? countEnergy(st, A) : 0) + (D ? countEnergy(st, D) : 0);
    case 'eAll': return allSlots(st, p).reduce((n, s) => n + countEnergy(st, s, f), 0);
    case 'oeAll': return allSlots(st, o).reduce((n, s) => n + countEnergy(st, s, f), 0);
    case 'eEvery': return allSlots(st, p).concat(allSlots(st, o)).reduce((n, s) => n + countEnergy(st, s), 0);
    case 'eAllIono': return allSlots(st, p).filter(s => topCard(st, s).n.includes("Iono's")).reduce((n, s) => n + countEnergy(st, s, 'L'), 0);
    case 'eTypesMine': { const t = new Set(); for (const s of allSlots(st, p)) for (const e of s.en) { const c = card(st, e); if (isBasicEnergy(c)) t.add(c.t); } return t.size; }
    case 'cA': return A ? A.dmg / 10 : 0;
    case 'cD': return D ? D.dmg / 10 : 0;
    case 'cO': return allSlots(st, o).reduce((n, s) => n + s.dmg / 10, 0);
    case 'cBench': return P.bench.filter(s => matchSlot(st, s, f, ctx)).reduce((n, s) => n + s.dmg / 10, 0);
    case 'cBenchCynthia': return P.bench.filter(s => topCard(st, s).n.includes("Cynthia's")).reduce((n, s) => n + s.dmg / 10, 0);
    case 'mybench': return P.bench.length;
    case 'obench': return O.bench.length;
    case 'allbench': return P.bench.length + O.bench.length;
    case 'bench': return P.bench.filter(s => matchSlot(st, s, f, ctx)).length;
    case 'inplay': return allSlots(st, p).filter(s => matchSlot(st, s, f, ctx)).length;
    case 'oinplay': return allSlots(st, o).filter(s => matchSlot(st, s, f, ctx)).length;
    case 'allinplay': return allSlots(st, p).concat(allSlots(st, o)).filter(s => matchSlot(st, s, f, ctx)).length;
    case 'oprzT': return 6 - O.prizes.length;
    case 'mprzT': return 6 - P.prizes.length;
    case 'oprz': return O.prizes.length;
    case 'mprz': return P.prizes.length;
    case 'oprzLast': return O.lastTaken && O.lastTaken.turn === st.turn - 1 ? O.lastTaken.n : 0;
    case 'discard': case 'disc': return cnt(P.discard, f);
    case 'odiscard': return cnt(O.discard, f);
    case 'hand': { const h = P.hand.filter(i => i !== ctx.self); return f ? cnt(h, f) : h.length; }
    case 'ohand': return f ? cnt(O.hand, f) : O.hand.length;
    case 'deck': return P.deck.length;
    case 'rcD': return D ? retreatCost(st, D) : 0;
    case 'condD': return D ? Object.keys(D.cond).filter(x => COND_KO[x]).length : 0;
    case 'toolsMine': return allSlots(st, p).reduce((n, s) => n + s.tl.length, 0);
    case 'toolsAll': return allSlots(st, p).concat(allSlots(st, o)).reduce((n, s) => n + s.tl.length, 0);
    case 'lastDmgA': return A && A.lastHit && A.lastHit.turn === st.turn - 1 ? A.lastHit.n : 0;
    case 'handPkTypes': { const t = new Set(); for (const i of P.hand) { const c = card(st, i); if (c.s === 'P' && c.t) t.add(c.t[0]); } return t.size; }
    case 'flips': return V.n || 0;
  }
  return 0;
}
function evalNum(st, ctx, s) {
  if (s === undefined || s === null || s === '') return 0;
  if (s === 'all' || s === '99') return 99;
  return String(s).split(/\+(?=\d)/).reduce((sum, term) => {
    const m = term.match(/^(\d+)\*(.+)$/);
    return sum + (m ? +m[1] * countWord(st, ctx, m[2]) : countWord(st, ctx, term));
  }, 0);
}
function evalCond(st, ctx, c) {
  if (c[0] === '!') return !evalCond(st, ctx, c.slice(1));
  if (c.includes('&')) return c.split('&').every(x => evalCond(st, ctx, x));
  const p = ctx.p, P = st.players[p], O = st.players[1 - p], D = O.active, A = ctx.src ? slotOf(st, ctx.src) : null, V = ctx.vars || {};
  const cmp = c.match(/^(.+?)(>=|<=|>|<|=)(.+)$/);
  if (cmp && !/^(D|MA):/.test(c)) {
    const l = evalNum(st, ctx, cmp[1]), r = evalNum(st, ctx, cmp[3]);
    return { '>=': l >= r, '<=': l <= r, '>': l > r, '<': l < r, '=': l === r }[cmp[2]];
  }
  const dc = D && topCard(st, D);
  if (c.startsWith('D:')) return !!D && matchSlot(st, D, c.slice(2), ctx);
  if (c.startsWith('MA:')) return !!P.active && matchSlot(st, P.active, c.slice(3), ctx);
  if (c.startsWith('allmine:')) return allSlots(st, p).every(s => matchSlot(st, s, c.slice(8), ctx));
  if (c.startsWith('benchname:')) return P.bench.some(s => topCard(st, s).n === c.slice(10).replace(/_/g, ' '));
  if (c.startsWith('stadname:')) return !!st.stadium && card(st, st.stadium.iid).n.includes(c.slice(9).replace(/_/g, ' '));
  if (c.startsWith('Atoolname:')) return !!A && A.tl.some(i => card(st, i).n === c.slice(10).replace(/_/g, ' '));
  if (c.startsWith('supused:')) return !!st.flags.supCid && matchCard(st, DB[st.flags.supCid], c.slice(8), ctx);
  if (c.startsWith('usedLastAny:')) return !!(P.lastAtk && P.lastAtk.turn === st.turn - 2 && P.lastAtk.name === c.slice(12).replace(/_/g, ' '));
  if (c.startsWith('usedLast:')) return !!(A && A.lastAtk && A.lastAtk.turn === st.turn - 2 && A.lastAtk.name === c.slice(9).replace(/_/g, ' '));
  switch (c) {
    case 'h': return (V.h || 0) > 0;
    case 't': return (V.h || 0) === 0;
    case 'Dex': return !!dc && isEx(dc);
    case 'Dmega': return !!dc && has(dc, 'MEGA');
    case 'Devo': return !!dc && dc.s === 'P' && !has(dc, 'Basic');
    case 'Dbasic': return !!dc && isBasicPk(dc);
    case 'Ddmg': return !!D && D.dmg > 0;
    case 'Dpsn': return !!D && !!D.cond.psn;
    case 'Dbrn': return !!D && !!D.cond.brn;
    case 'Dcnf': return !!D && !!D.cond.cnf;
    case 'Dcond': return !!D && Object.keys(D.cond).some(x => COND_KO[x]);
    case 'Dtool': return !!D && D.tl.length > 0;
    case 'Atool': return !!A && A.tl.length > 0;
    case 'Abench': return !!A && P.bench.includes(A);
    case 'Aactive': return !!A && P.active === A;
    case 'Aevolved': return !!A && A.evo === st.turn;
    case 'Amoved': return !!A && A.moved === st.turn;
    case 'MAmoved': return !!P.active && P.active.moved === st.turn;
    case 'Abenched': return !!A && A.toBench === st.turn;
    case 'Ahealed': return !!A && A.healedTurn === st.turn;
    case 'Acond': return !!A && Object.keys(A.cond).some(x => COND_KO[x]);
    case 'Adm': return !!A && A.dmg > 0;
    case 'Dko': return !!D && D.dmg >= maxHp(st, D);
    case 'ancientLast': return !!(P.lastAtk && P.lastAtk.turn === st.turn - 2 && P.lastAtk.ancient && P.lastAtk.sid !== ctx.src);
    case 'Apsn': return !!A && !!A.cond.psn;
    case 'Apsnbrn': return !!A && !!(A.cond.psn || A.cond.brn);
    case 'attMA': return !!(ctx.svars && ctx.svars.attMA);
    case 'oldex': { const s = ctx.svars && ctx.svars.old && slotOf(st, ctx.svars.old); return !!s && isEx(topCard(st, s)); }
    case 'stad': return !!st.stadium;
    case 'mystad': return !!st.stadium && ownerOf(st.stadium.iid) === p;
    case 'ostad': return !!st.stadium && ownerOf(st.stadium.iid) !== p;
    case 'koLast': return P.koTurn === st.turn - 1;
    case 'supused': return !!st.flags.supporter;
    case 'myfirst': return st.turn === 1 || (st.turn === 2 && p !== st.first);
    case 'secondfirst': return st.turn === 2 && p !== st.first;
    case 'turn1': return st.turn === 1;
    case 'handeq': return P.hand.length === O.hand.length;
    case 'sametype': { const mt = new Set(allSlots(st, p).flatMap(s => (topCard(st, s).t || '').split(''))); return allSlots(st, 1 - p).some(s => (topCard(st, s).t || '').split('').some(t => mt.has(t))); }
    case 'benchDmg': return P.bench.some(s => s.dmg > 0);
    case 'benchAllDmg': return P.bench.length > 0 && P.bench.every(s => s.dmg > 0);
    case 'Dhasab': return !!dc && !!(dc.ab && dc.ab.length);
  }
  return false;
}

/* ===== 프로그램 파싱 ===== */
const OPS = new Set('crispin salv draw odraw shuf oshuf hand ohand get oget odiscto discto boost req firstok coin heal cond cure gust switch oswitch swapA swapT discE eToHand eToDeck moveE moveC discT discStad cnt dmg dmgx dmgPerCnt spread spreadDmg coinEach hpTo self koD koT koSelf koBoth base plus minus nowr nores stop ignoreDfx shield immune weaken vuln noretD noatkD lockA lockAtk lockAtkUntilLeave lockAll nextboost boostA itemlock counter counterEq teamshield noweakA prizebonus endturn candy devolve odevolve odevolveAll scoop scoopA pkToHand slotToDeck oslotToDeck slotToDiscard oslotToDiscard fossil ohandcount reprize revohand ohandRandDeck ohandRandDiscard ohandRandTo mill omill revealTopCount millcopy copyatk evoFromDeck benchSelf takePrize winGame peekPrize drawBottom doubleCnt askn healDealt choose note nop pick selfto eotHand eotKoD eotCntD eotDiscD suplock stadlock evolock noED eCntD eEndD atkCoinD lowElock futImm noretA wchD thrA koLowest lockDAtk peekOTop pbD costUpD psnNoRet trCoinLock altcost M'.split(' '));
const PCACHE = {};
function splitTop(fx) {
  const parts = fx.split(';'), out = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].trim(); if (!p) continue;
    const body = stripConds(p).rest;
    if (body.startsWith('choose ')) { out.push(parts.slice(i).join(';').trim()); break; }
    out.push(p);
  }
  return out;
}
function stripConds(s) {
  const conds = [];
  while (s[0] === '?') {
    let cut = -1;
    for (let j = 1; j < s.length; j++) if (s[j] === ':') { const rest = s.slice(j + 1); const w = rest.split(/[ :]/)[0]; if (rest[0] === '?' || (OPS.has(w) && w !== 'M') || rest.startsWith('after:')) { cut = j; break; } }
    if (cut < 0) break;
    conds.push(s.slice(1, cut)); s = s.slice(cut + 1);
  }
  return { conds, rest: s };
}
function parseStep(raw) {
  const { conds, rest } = stripConds(raw.trim()); let s = rest, after = false;
  if (s.startsWith('after:')) { after = true; s = s.slice(6); }
  if (s.startsWith('choose ')) {
    const opts = s.slice(7).split('|').map(o => { const k = o.indexOf('='); return { label: o.slice(0, k).replace(/_/g, ' '), steps: o.slice(k + 1).split(',').map(parseStep) }; });
    return { op: 'choose', opts, conds, after };
  }
  const tk = s.split(' ').filter(Boolean);
  return { op: tk[0], args: tk.slice(1), conds, after };
}
function parseProg(fx) {
  if (PCACHE[fx]) return PCACHE[fx];
  const r = { manual: false, trig: null, global: false, steps: [], note: false };
  const f = (fx || '').trim();
  if (!f) return (PCACHE[fx] = r);
  if (f === 'M') { r.manual = true; return (PCACHE[fx] = r); }
  for (let seg of splitTop(f)) {
    if (seg[0] === '@') {
      const m = seg.match(/^@(once|act|evo|bench|fromhand)(:global)?(?:\s+(.*))?$/);
      if (m) { r.trig = m[1]; r.global = !!m[2]; if (m[3]) r.steps.push(parseStep(m[3])); }
      continue;
    }
    const st = parseStep(seg);
    if (st.op === 'M') { r.note = true; continue; }
    if (st.op === 'note') r.note = true;
    r.steps.push(st);
  }
  if (r.trig === null && !r.steps.length && f.startsWith('@')) r.passiveOnly = true;
  return (PCACHE[fx] = r);
}
const isManualFx = fx => parseProg(fx).manual;
const IMPL_PASSIVE = /^(hp|php|mhp|shp|hpPerOprz|hpPerE|ret|mret|aret|oret|sret|atk|patk|patkPer|matk|satk|def|pdef|mdef|sdef|hitback|hitdraw|hitpsn|hitbrn|sturdy|coinsurvive|prize|sprize|prov|onattach|bench8|noab|notools|nocond|risky|jungle|psnplus|weakP|doubleG|benchguard|benchimm|fastevo|fastevoSelf|eeveeex|firstatk|cost|selfnocond|noabRule|noabOA|noabBenchSt2|noabKO|ptype|pcostC|pignoreC|pignoreAll|palt|pnoatk|pret0|ret0hp30|gravity|oretF|matkD|oatk|mdefU|pimmGE|pcoinimm|pimmSE|mimmLowE|hitslp|hitdrawW|bomb|hitfan|hitbackE|hitdiscE|mhitback|noprizeEx|prize-1if|mprize-1D|prize\+1|kocnt6|kocoinko|komoveE|koflip|kohand|brnplus|slpheal|chkFroslass|chkBasic2|powerglass|tmEot|obenchBrn|obenchCnf|obenchCnt2|goodra|oitemlock|otoollock|ostadlock|anyAcelock|oablock|oevoCnt4|oattachCnt2|attachheal90|rotom2|nomovec|onoheal|wx3|pnofx|pnofx2|pnofxAb|mnofx|pignoreDfx|cage|keepcnf|scost|healx2|twice)\b/;
function passiveAuto(fx) { const l = passivesOf(fx); return l.length > 0 && l.every(x => IMPL_PASSIVE.test(x.key)); }

/* ===== 효과 실행 ===== */
class NeedInput { constructor(pr) { this.pr = pr; } }
function needIn(st, ctx, key, pr) {
  const k = ctx.pc + ':' + ctx.phase + ':' + key;
  if (ctx.ans && k in ctx.ans) return ctx.ans[k];
  pr.key = k; pr.p = pr.p === undefined ? ctx.chooser : pr.p; pr.id = ++st.pseq;
  throw new NeedInput(pr);
}
function newCtx(st, o) {
  return Object.assign({ p: 0, chooser: o.p, kind: 'tr', src: null, steps: [], pc: 0, phase: 'pre', vars: {}, svars: {}, ans: {}, dmg: 0, base: 0, nowr: false, nores: false, stopped: false, dealt: 0, title: '', text: '', healed: [] }, o);
}
/* 프로그램 계속 실행. 입력이 필요하면 st.prompt 설정 후 멈춤 */
function runFx(st) {
  const ctx = st.fx; if (!ctx) return;
  try {
    for (;;) {
      if (ctx.pc >= ctx.steps.length) {
        if (ctx.kind === 'atk' && ctx.phase === 'pre') { attackDamage(st, ctx); ctx.phase = 'post'; ctx.pc = 0; continue; }
        break;
      }
      const step = ctx.steps[ctx.pc];
      const isPost = ctx.kind === 'atk' ? ctx.phase === 'post' : false;
      if (ctx.kind === 'atk' && !!step.after !== isPost) { ctx.pc++; continue; }
      if (ctx.stopped && step.op !== 'note') { ctx.pc++; continue; }
      if (step.conds.every(c => evalCond(st, ctx, c))) execStep(st, ctx, step);
      ctx.pc++;
      if (st.phase === 'over') { st.fx = null; return; }
    }
  } catch (e) {
    if (e instanceof NeedInput) { st.prompt = e.pr; return; }
    throw e;
  }
  st.prompt = null; st.fx = null;
  finishFx(st, ctx);
}
function finishFx(st, ctx) {
  if (ctx.kind === 'atk') {
    const A = slotOf(st, ctx.src); if (A) { A.lastAtk = { turn: st.turn, name: ctx.atkEn }; st.players[ctx.p].lastAtk = { turn: st.turn, name: ctx.atkEn, sid: A.sid, ancient: has(topCard(st, A), 'Ancient') }; }
    for (const e of ctx.retE || []) { const P = st.players[ownerOf(e)]; if (!P.discard.includes(e)) continue; const n = card(st, e).n;
      if (n === 'Boomerang Energy' && A) { detach(st, e); A.en.push(e); log(st, ctx.p, `부메랑 에너지가 ${cname(topCard(st, A))}에게 다시 붙음`); }
      if (n === 'Nitro Fire Energy' && A && slotTypes(st, A).includes('R')) { moveToZone(st, e, 'hand'); log(st, ctx.p, '니트로 불꽃 에너지 → 패'); } }
    checkKO(st); st.koByAtk = null;
  } else checkKO(st);
  if (ctx.note || ctx.manual) log(st, ctx.p, `📝 직접 처리할 효과가 있어요: ${ctx.title}`, 'note', { cid: ctx.cid, ko: ctx.text });
  if (ctx.endTurn && st.phase === 'play') endTurnNow(st);
}
function targetsOf(st, ctx, spec, label, opt) {
  // 반환: 슬롯 배열 (선택이 필요하면 ask)
  if (!spec) return [];
  if (spec[0] === '$') { const s = slotOf(st, ctx.svars[spec.slice(1)]); return s ? [s] : []; }
  const m = spec.match(/^(D|A|MA|OA|OB|O|M|MB|X)(\d+)?(\*)?(?:\[(.+)\])?$/);
  if (!m) return [];
  const [, base, nStr, all, filt] = m; const p = ctx.p, o = 1 - p, P = st.players[p], O = st.players[o];
  const A = ctx.src ? slotOf(st, ctx.src) : null;
  let pool;
  switch (base) {
    case 'D': case 'OA': return O.active ? [O.active] : [];
    case 'A': return A ? [A] : [];
    case 'MA': return P.active ? [P.active] : [];
    case 'OB': pool = O.bench.slice(); break;
    case 'O': pool = allSlots(st, o); break;
    case 'M': pool = allSlots(st, p); break;
    case 'MB': pool = P.bench.slice(); break;
    case 'X': pool = allSlots(st, p).concat(allSlots(st, o)); break;
  }
  pool = pool.filter(s => matchSlot(st, s, filt, ctx));
  if (opt && opt.filter) pool = pool.filter(opt.filter);
  if (all) return pool;
  if (!pool.length) return [];
  const n = nStr ? +nStr : 1;
  const min = opt && opt.optional ? 0 : Math.min(n, pool.length);
  if (pool.length === 1 && min === 1 && n === 1 && !(opt && opt.always)) return pool;
  const sel = needIn(st, ctx, 'slots:' + spec + ':' + (opt && opt.k || ''), { kind: 'slots', label: label || '대상을 고르세요', options: pool.map(s => s.sid), min, max: n });
  return sel.map(sid => slotOf(st, sid)).filter(Boolean);
}
function moveToZone(st, iid, to, who) {
  const p = who === undefined ? ownerOf(iid) : who; const P = st.players[ownerOf(iid)];
  detach(st, iid);
  if (to === 'hand') P.hand.push(iid); else if (to === 'discard') P.discard.push(iid); else if (to === 'deckTop') P.deck.unshift(iid);
  else if (to === 'deckBottom') P.deck.push(iid); else if (to === 'deck') P.deck.push(iid); else if (to === 'lost') P.lost.push(iid); else if (to === 'prize') P.prizes.push(iid);
}
function cardsIn(st, ctx, from, who) {
  const p = who, P = st.players[p], O = st.players[1 - p];
  let m;
  if (from === 'deck') return P.deck.slice();
  if (from === 'discard') return P.discard.slice();
  if (from === 'hand') return P.hand.filter(i => i !== ctx.self);
  if (from === 'ohand') return O.hand.slice();
  if (from === 'odiscard') return O.discard.slice();
  if ((m = from.match(/^top(\d+)$/))) return P.deck.slice(0, +m[1]);
  if ((m = from.match(/^bot(\d+)$/))) return P.deck.slice(-m[1]);
  return [];
}
function execStep(st, ctx, s) {
  const p = ctx.p, o = 1 - p, P = st.players[p], O = st.players[o], a = s.args || [];
  const A = ctx.src ? slotOf(st, ctx.src) : null;
  const num = x => evalNum(st, ctx, x);
  const nm = sl => cname(topCard(st, sl));
  const opt = k => a.find(x => x === k || x.startsWith(k + ':'));
  switch (s.op) {
    case 'nop': case 'req': case 'firstok': return;
    case 'note': ctx.note = true; return;
    case 'draw': { if (a[0].startsWith('to:')) { const n = num(a[0].slice(3)); draw(st, p, Math.max(0, n - P.hand.length)); } else draw(st, p, num(a[0])); return; }
    case 'odraw': draw(st, o, num(a[0])); return;
    case 'drawBottom': { const n = Math.min(num(a[0]), P.deck.length); for (let i = 0; i < n; i++) P.hand.push(P.deck.pop()); log(st, p, `${P.name}: 덱 아래에서 ${n}장 드로우`); return; }
    case 'shuf': shuffle(P.deck); return;
    case 'oshuf': shuffle(O.deck); return;
    case 'hand': case 'ohand': {
      const Q = s.op === 'hand' ? P : O, h = Q.hand.splice(0);
      if (a[0] === 'discard') Q.discard.push(...h); else if (a[0] === 'bottom') { shuffle(h); Q.deck.push(...h); } else { Q.deck.push(...h); shuffle(Q.deck); }
      log(st, s.op === 'hand' ? p : o, `${Q.name}: 패 ${h.length}장 → ${{ discard: '트래시', bottom: '덱 아래', deck: '덱에 섞음' }[a[0]]}`); return;
    }
    case 'ohandcount': ctx.vars.x = O.hand.length; return;
    case 'get': case 'oget': return opGet(st, ctx, s, s.op === 'oget');
    case 'odiscto': case 'discto': {
      const q = s.op === 'odiscto' ? o : p, Q = st.players[q], k = Q.hand.length - num(a[0]); if (k <= 0) return;
      const sel = needIn(st, ctx, 'dt', { kind: 'cards', p: q, label: `패를 ${k}장 트래시하세요`, from: Q.hand.slice(), sel: Q.hand.slice(), min: k, max: k });
      for (const i of sel) moveToZone(st, i, 'discard'); log(st, q, `${Q.name}: 패 ${sel.length}장 트래시`); return;
    }
    case 'boost': st.boost.push({ p, n: num(a[0]), def: a[1] || 'any', atk: a[2] || '', turn: st.turn }); log(st, p, `이 차례 기술 데미지 +${a[0]}`); return;
    case 'boostA': if (A) A.fx.tb = { n: num(a[0]), turn: st.turn }; return;
    case 'prizebonus': st.flags.prizeBonus = num(a[0]); return;
    case 'teamshield': P.tsh = { n: num(a[0]), f: a[1] || '', until: st.turn + 1 }; log(st, p, `상대의 다음 차례 동안 받는 데미지 -${a[0]}`); return;
    case 'itemlock': O.itemLock = st.turn + 1; log(st, o, `${O.name}: 다음 차례에 아이템 사용 불가`); return;
    case 'coin': {
      let n, r = '';
      if (a[0] === 'until') { while (flip()) r += 'H'; r += 'T'; }
      else { n = num(a[0]); for (let i = 0; i < n; i++) r += flip() ? 'H' : 'T'; }
      const h = (r.match(/H/g) || []).length;
      markFx(st, ctx, 'flipped');
      ctx.vars.h = h; ctx.vars.n = r.length; ctx.vars.t = r.length - h;
      log(st, p, `🪙 동전 ${r.length}번 → ${r.split('').map(x => x === 'H' ? '앞' : '뒤').join(' ') || '없음'} (앞면 ${h})`, 'coin', { r: r || 'T' }); return;
    }
    case 'askn': { const v = needIn(st, ctx, 'n', { kind: 'number', label: '몇 개로 할까요?', min: num(a[0]), max: num(a[1]) }); const as = opt('as'); ctx.vars[as ? as.slice(3) : 'x'] = v; return; }
    case 'heal': {
      const ts = targetsOf(st, ctx, a[1], '회복할 포켓몬을 고르세요', { k: 'heal' });
      const mul = stadHas(st, /^healx2$/).length ? 2 : 1;
      for (const t of ts) { if (!canHeal(st, t)) { log(st, sideOf(st, t.sid), `${nm(t)}: 회복할 수 없음`); continue; } const before = t.dmg; t.dmg = a[0] === 'all' ? 0 : Math.max(0, t.dmg - num(a[0]) * mul); if (before > t.dmg) { ctx.healed.push(t.sid); t.healedTurn = st.turn; log(st, sideOf(st, t.sid), `💚 ${nm(t)}: HP ${before - t.dmg} 회복`); } }
      return;
    }
    case 'healDealt': if (A && canHeal(st, A)) { const b = A.dmg; A.dmg = Math.max(0, A.dmg - ctx.dealt); log(st, p, `💚 ${nm(A)}: HP ${b - A.dmg} 회복`); } return;
    case 'cond': {
      const k = a[0]; const ts = targetsOf(st, ctx, a[1], '대상을 고르세요');
      for (const t of ts) applyCond(st, t, k, ctx);
      return;
    }
    case 'cure': for (const t of targetsOf(st, ctx, a[0])) { t.cond = {}; log(st, sideOf(st, t.sid), `${nm(t)}: 특수상태 회복`); } return;
    case 'gust': {
      const ts = targetsOf(st, ctx, a[0] || 'OB', '배틀필드로 끌어낼 상대의 벤치 포켓몬을 고르세요', { k: 'gust', always: true });
      if (!ts.length) return; swapIn(st, o, ts[0]); ctx.svars.gusted = ts[0].sid; return;
    }
    case 'switch': {
      if (!P.bench.length) return;
      const ts = targetsOf(st, ctx, a[0] || 'MB', '배틀필드로 낼 벤치 포켓몬을 고르세요', { k: 'sw', always: true });
      if (!ts.length) return; ctx.svars.old = P.active && P.active.sid; swapIn(st, p, ts[0]); return;
    }
    case 'oswitch': {
      if (!O.bench.length) return;
      const sel = needIn(st, ctx, 'osw', { kind: 'slots', p: o, label: '배틀필드로 낼 벤치 포켓몬을 고르세요', options: O.bench.map(x => x.sid), min: 1, max: 1 });
      swapIn(st, o, slotOf(st, sel[0])); return;
    }
    case 'swapA': {
      if (!A || P.active !== A || !P.bench.length) return;
      const optional = a.includes('opt');
      const ts = targetsOf(st, ctx, a.find(x => /^MB/.test(x)) || 'MB', '교체할 벤치 포켓몬을 고르세요', { k: 'swa', optional, always: true });
      if (!ts.length) return; swapIn(st, p, ts[0]); return;
    }
    case 'swapT': { if (!A || P.active === A) return; swapIn(st, p, A); return; }
    case 'benchSelf': return;
    case 'discE': case 'eToHand': case 'eToDeck': return opEnergyOut(st, ctx, s);
    case 'moveE': return opMoveE(st, ctx, s);
    case 'moveC': {
      if ([0, 1].some(r => allSlots(st, r).some(b => rawAbKeys(st, b).includes('nomovec') && abilityActive(st, b)))) { log(st, p, '데미지 카운터를 옮길 수 없음 (특성)'); return; }
      const n = num(a[0]); const from = targetsOf(st, ctx, a[1], '데미지 카운터를 옮길 포켓몬을 고르세요', { k: 'mcf', filter: x => x.dmg > 0 })[0]; if (!from) return;
      const to = targetsOf(st, ctx, a[2], '데미지 카운터를 받을 포켓몬을 고르세요', { k: 'mct', filter: x => x !== from })[0]; if (!to) return;
      const maxc = Math.min(n, from.dmg / 10);
      const k = n >= 99 ? maxc : needIn(st, ctx, 'mcn', { kind: 'number', label: '옮길 데미지 카운터 수', min: 0, max: maxc });
      from.dmg -= k * 10; to.dmg += k * 10; log(st, p, `데미지 카운터 ${k}개: ${nm(from)} → ${nm(to)}`); return;
    }
    case 'discT': {
      const ts = targetsOf(st, ctx, a[0], '도구를 트래시할 포켓몬을 고르세요', { filter: x => x.tl.length > 0 });
      for (const t of ts) for (const i of t.tl.slice()) { moveToZone(st, i, 'discard'); log(st, sideOf(st, t.sid), `${cname(card(st, i))} 트래시`); }
      return;
    }
    case 'discStad': if (st.stadium) { const i = st.stadium.iid; st.stadium = null; st.players[ownerOf(i)].discard.push(i); log(st, p, `스타디움 ${cname(card(st, i))} 트래시`); } return;
    case 'cnt': { const n = num(a[0]); for (const t of targetsOf(st, ctx, a[1], `데미지 카운터 ${n}개를 올릴 포켓몬을 고르세요`)) placeCounters(st, ctx, t, n); return; }
    case 'dmg': case 'dmgx': { const n = num(a[0]); for (const t of targetsOf(st, ctx, a[1], `${n} 데미지를 줄 포켓몬을 고르세요`)) applyDamage(st, ctx, t, n, { wr: s.op === 'dmg' && t === O.active && ctx.kind === 'atk', fromAtk: ctx.kind === 'atk' }); return; }
    case 'dmgPerCnt': { const t = targetsOf(st, ctx, a[1], '대상을 고르세요')[0]; if (t) applyDamage(st, ctx, t, num(a[0]) * t.dmg / 10, { fromAtk: true }); return; }
    case 'spread': case 'spreadDmg': {
      const isD = s.op === 'spreadDmg'; const total = num(a[0]), unit = isD ? num(a[1]) : 10; const set = targetsOf(st, ctx, a[isD ? 2 : 1]);
      if (!set.length) return;
      const dist = needIn(st, ctx, 'spread', { kind: 'spread', label: isD ? `${total}번 고르세요 (1번에 ${unit} 데미지)` : `데미지 카운터 ${total}개를 나누어 올리세요`, options: set.map(x => x.sid), total });
      for (const sid in dist) { const t = slotOf(st, sid); if (!t || !dist[sid]) continue; if (isD) applyDamage(st, ctx, t, unit * dist[sid], { fromAtk: true }); else placeCounters(st, ctx, t, dist[sid]); }
      return;
    }
    case 'coinEach': { for (const t of targetsOf(st, ctx, a[1])) { const h = flip(); log(st, p, `🪙 ${nm(t)}: ${h ? '앞면' : '뒷면'}`, 'coin', { r: h ? 'H' : 'T' }); if (h) applyDamage(st, ctx, t, num(a[0]), { fromAtk: true, wr: t === O.active }); } return; }
    case 'hpTo': { const n = num(a[0]); for (const t of targetsOf(st, ctx, a[1])) { const rem = maxHp(st, t) - t.dmg; if (rem > n) placeCounters(st, ctx, t, (rem - n) / 10); } return; }
    case 'doubleCnt': for (const t of targetsOf(st, ctx, a[0])) { log(st, o, `${nm(t)}: 데미지 카운터 2배`); t.dmg *= 2; } return;
    case 'self': if (A) { const n = num(a[0]); A.dmg += n; log(st, p, `${nm(A)}: 자신에게 ${n} 데미지`); } return;
    case 'koD': if (O.active) { O.active.dmg = maxHp(st, O.active); log(st, o, `${nm(O.active)} 기절 효과`); } return;
    case 'koT': for (const t of targetsOf(st, ctx, a[0], '기절시킬 포켓몬을 고르세요')) t.dmg = maxHp(st, t); return;
    case 'koSelf': if (A) A.dmg = maxHp(st, A); return;
    case 'koBoth': for (const t of [P.active, O.active]) if (t) t.dmg = maxHp(st, t); return;
    case 'base': ctx.dmg = num(a[0]); return;
    case 'plus': ctx.dmg += num(a[0]); return;
    case 'minus': ctx.dmg = Math.max(0, ctx.dmg - num(a[0])); return;
    case 'nowr': ctx.nowr = true; return;
    case 'nores': ctx.nores = true; return;
    case 'ignoreDfx': ctx.ignoreDfx = true; return;
    case 'stop': ctx.stopped = true; ctx.dmg = 0; log(st, p, '기술이 실패했다'); return;
    case 'shield': { const t = targetsOf(st, ctx, a[1])[0]; if (t) t.fx.sh = { n: num(a[0]), until: st.turn + 1, f: a[2] || '' }; return; }
    case 'immune': { const t = targetsOf(st, ctx, a[0])[0]; if (t) { if (a[0] === 'A' && ctx.kind === 'atk') t.fx.immSrc = true; t.fx.imm = { until: st.turn + 1, f: a[1] || '' }; log(st, sideOf(st, t.sid), `${nm(t)}: 상대의 다음 차례에 데미지를 받지 않음${a[1] ? '(조건부)' : ''}`); } return; }
    case 'weaken': { const t = O.active; if (t) t.fx.wk = { n: num(a[0]), until: st.turn + 1 }; return; }
    case 'vuln': { const t = O.active; if (t) t.fx.vu = { n: num(a[0]), until: st.turn + 2 }; return; }
    case 'noretD': if (O.active && !fxImmune(st, ctx, O.active)) O.active.fx.nr = st.turn + 1; return;
    case 'noatkD': if (O.active && !fxImmune(st, ctx, O.active)) O.active.fx.na = st.turn + 1; return;
    case 'selfto': { if (ctx.self && P.discard.includes(ctx.self)) { moveToZone(st, ctx.self, a[0] === 'hand' ? 'hand' : 'deck'); if (a[0] !== 'hand') shuffle(P.deck); log(st, p, `${cname(card(st, ctx.self))} → ${a[0] === 'hand' ? '패' : '덱(섞음)'}`); } return; }
    case 'eotHand': (st.eot = st.eot || []).push({ turn: st.turn, p, k: 'hand', n: num(a[0]) }); log(st, p, `이 차례가 끝날 때 패가 ${a[0]}장 이상이면 모두 트래시`); return;
    case 'eotKoD': case 'eotCntD': case 'eotDiscD': if (O.active && !fxImmune(st, ctx, O.active)) { (st.eot = st.eot || []).push({ turn: st.turn + 1, p, k: s.op, sid: O.active.sid, n: num(a[0] || '0') }); log(st, o, `${nm(O.active)}: 상대의 다음 차례가 끝날 때 효과 발동 예정`); } return;
    case 'suplock': O.supLock = st.turn + 1; log(st, o, `${O.name}: 다음 차례에 서포트 사용 불가`); return;
    case 'stadlock': O.stadLock = st.turn + 1; log(st, o, `${O.name}: 다음 차례에 스타디움 사용 불가`); return;
    case 'evolock': O.evoLock = st.turn + 1; log(st, o, `${O.name}: 다음 차례에 패에서 진화 불가`); return;
    case 'psnNoRet': O.psnNoRet = st.turn + 1; log(st, o, `${O.name}: 다음 차례에 독 상태 포켓몬은 후퇴 불가`); return;
    case 'trCoinLock': O.trCoin = st.turn + 1; log(st, o, `${O.name}: 다음 차례에 트레이너스를 쓸 때 동전 (뒷면이면 효과 없이 트래시)`); return;
    case 'lowElock': O.lowE = st.turn + 1; log(st, o, `${O.name}: 다음 차례에 에너지 2개 이하 포켓몬은 기술 사용 불가`); return;
    case 'noED': if (O.active && !fxImmune(st, ctx, O.active)) { O.active.fx.noE = st.turn + 1; log(st, o, `${nm(O.active)}: 다음 차례에 패에서 에너지를 붙일 수 없음`); } return;
    case 'eCntD': if (O.active && !fxImmune(st, ctx, O.active)) O.active.fx.eCnt = { n: num(a[0]), until: st.turn + 1 }; return;
    case 'eEndD': if (O.active && !fxImmune(st, ctx, O.active)) O.active.fx.eEnd = st.turn + 1; return;
    case 'atkCoinD': if (O.active && !fxImmune(st, ctx, O.active)) O.active.fx.ac = { n: num(a[0]), until: st.turn + 1 }; return;
    case 'costUpD': if (O.active && !fxImmune(st, ctx, O.active)) { O.active.fx.cu = st.turn + 1; log(st, o, `${nm(O.active)}: 다음 차례에 기술 비용·후퇴 비용 무색 +1`); } return;
    case 'futImm': if (A) P.futImm = { until: st.turn + 1, sid: A.sid }; return;
    case 'noretA': if (A) A.fx.nr = st.turn + 2; return;
    case 'wchD': if (O.active && !fxImmune(st, ctx, O.active)) { O.active.fx.wch = { t: a[0], v: a[1] || '', until: st.turn + 2 }; log(st, o, `${nm(O.active)}: 약점이 ${TYPE_KO[a[0]]}(으)로 바뀜`); } return;
    case 'thrA': if (A) A.fx.thr = { n: num(a[0]), until: st.turn + 1 }; return;
    case 'pbD': if (O.active) O.active.fx.pb = { n: num(a[0]), turn: st.turn + 2 }; return;
    case 'koLowest': {
      const all = allSlots(st, p).concat(allSlots(st, o)).filter(x => x !== A); if (!all.length) return;
      const rem = x => maxHp(st, x) - x.dmg; const mn = Math.min(...all.map(rem)); const c = all.filter(x => rem(x) === mn);
      let t = c[0]; if (c.length > 1) { const sel = needIn(st, ctx, 'kol', { kind: 'slots', label: '기절시킬 포켓몬을 고르세요 (남은 HP가 가장 적음)', options: c.map(x => x.sid), min: 1, max: 1 }); t = slotOf(st, sel[0]) || c[0]; }
      t.dmg = maxHp(st, t); log(st, sideOf(st, t.sid), `${nm(t)}: 기절 효과`); return;
    }
    case 'lockDAtk': {
      const D = O.active; if (!D || fxImmune(st, ctx, D)) return; const at = topCard(st, D).at || []; if (!at.length) return;
      const i = at.length === 1 ? 0 : needIn(st, ctx, 'lda', { kind: 'choose', label: '봉인할 상대의 기술을 고르세요', options: at.map(x => atkName(x)) });
      D.fx.la = { name: at[i][0], until: st.turn + 1 }; log(st, o, `${nm(D)}: 다음 차례에 「${atkName(at[i])}」 사용 불가`); return;
    }
    case 'peekOTop': if (O.deck.length) { markFx(st, ctx, 'looked'); needIn(st, ctx, 'pot', { kind: 'show', label: '상대의 덱 맨 위 카드', cids: [st.cards[O.deck[0]]] }); } return;
    case 'altcost': return;
    case 'lockA': if (A) A.fx.na = st.turn + 2; return;
    case 'lockAtk': if (A) A.fx.la = { name: ctx.atkEn, until: st.turn + 2 }; return;
    case 'lockAtkUntilLeave': if (A) A.fx.la = { name: ctx.atkEn, until: 1e9, leave: true }; return;
    case 'lockAll': P.lockAll = st.turn + 2; return;
    case 'nextboost': if (A) A.fx.nb = { n: num(a[0]), name: (a[1] || '').replace(/_/g, ' '), turn: st.turn + 2 }; return;
    case 'counter': if (A) A.fx.ctr = { n: num(a[0]), until: st.turn + 1 }; return;
    case 'counterEq': if (A) A.fx.ctrEq = st.turn + 1; return;
    case 'noweakA': if (A) A.fx.nw = st.turn + 1; return;
    case 'endturn': ctx.endTurn = true; return;
    case 'candy': return opCandy(st, ctx);
    case 'salv': return opSalv(st, ctx);
    case 'crispin': return opCrispin(st, ctx);
    case 'devolve': { const t = targetsOf(st, ctx, a[0], '퇴화시킬 포켓몬을 고르세요', { filter: x => x.pk.length > 1 })[0]; if (!t) return; while (t.pk.length > 1) P.hand.push(t.pk.pop()); t.cond = {}; t.evo = st.turn; log(st, p, `${nm(t)}(으)로 퇴화`); return; }
    case 'odevolve': { const t = targetsOf(st, ctx, a[0], '퇴화시킬 상대 포켓몬을 고르세요', { filter: x => x.pk.length > 1 })[0]; if (!t) return; const top = t.pk.pop(); O.hand.push(top); t.cond = {}; log(st, o, `${cname(card(st, top))} → 패 (퇴화)`); return; }
    case 'odevolveAll': for (const t of allSlots(st, o)) if (t.pk.length > 1) { const top = t.pk.pop(); if (a[0] === 'deck') { O.deck.push(top); } else O.hand.push(top); t.cond = {}; } if (a[0] === 'deck') shuffle(O.deck); log(st, o, `${O.name}: 진화 포켓몬 전원 퇴화`); return;
    case 'scoop': case 'scoopA': case 'slotToDeck': case 'oslotToDeck': case 'slotToDiscard': case 'oslotToDiscard': case 'pkToHand': {
      const spec = s.op === 'scoopA' ? 'A' : a[0];
      for (const t of targetsOf(st, ctx, spec, '대상 포켓몬을 고르세요')) {
        const q = sideOf(st, t.sid), Q = st.players[q], name = nm(t), all = slotCards(t); removeSlot(st, t.sid);
        for (const c of all) {
          const W = st.players[ownerOf(c)];
          if (/^scoop/.test(s.op)) W.hand.push(c);
          else if (/ToDeck$/.test(s.op)) W.deck.push(c);
          else if (s.op === 'pkToHand') (isPk(card(st, c)) ? W.hand : W.discard).push(c);
          else W.discard.push(c);
        }
        if (/ToDeck$/.test(s.op)) shuffle(Q.deck);
        log(st, q, `${name}과(와) 붙은 카드 → ${/^scoop|pkToHand/.test(s.op) ? '패' : /ToDeck$/.test(s.op) ? '덱' : '트래시'}`);
      }
      return;
    }
    case 'reprize': { const n = P.prizes.length; const pr = P.prizes.splice(0); shuffle(pr); P.deck.push(...pr); P.prizes = P.deck.splice(0, n); log(st, p, `${P.name}: 프라이즈 ${n}장 교체`); return; }
    case 'revohand': log(st, o, `👁 ${O.name}의 패 공개: ${O.hand.map(i => cname(card(st, i))).join(', ') || '없음'}`, 'reveal'); return;
    case 'ohandRandDeck': case 'ohandRandDiscard': {
      const n = Math.min(num(a[0]), O.hand.length); const picked = [];
      for (let i = 0; i < n; i++) { const k = rnd(O.hand.length); const c = O.hand.splice(k, 1)[0]; picked.push(c); if (s.op === 'ohandRandDeck') O.deck.push(c); else O.discard.push(c); }
      if (s.op === 'ohandRandDeck') shuffle(O.deck);
      if (n) log(st, o, `${O.name}의 패에서 무작위 ${n}장 (${picked.map(i => cname(card(st, i))).join(', ')}) → ${s.op === 'ohandRandDeck' ? '덱' : '트래시'}`); return;
    }
    case 'ohandRandTo': { const n = num(a[0]); while (O.hand.length > n) { const c = O.hand.splice(rnd(O.hand.length), 1)[0]; O.discard.push(c); } log(st, o, `${O.name}: 패를 ${n}장까지 무작위 트래시`); return; }
    case 'mill': case 'omill': {
      const Q = s.op === 'mill' ? P : O; const n = Math.min(num(a[0]), Q.deck.length); const f = a[1] && !a[1].startsWith('as:') ? a[1] : null;
      const m = Q.deck.splice(0, n); Q.discard.push(...m);
      const k = f ? m.filter(i => matchCard(st, card(st, i), f, ctx)).length : m.length; const as = opt('as'); if (as) ctx.vars[as.slice(3)] = k;
      log(st, s.op === 'mill' ? p : o, `${Q.name}: 덱 위 ${n}장 트래시 (${m.map(i => cname(card(st, i))).join(', ')})`); return;
    }
    case 'revealTopCount': { const n = num(a[0]); const top = P.deck.slice(0, n); const hit = top.filter(i => matchCard(st, card(st, i), a[1], ctx)); for (const i of hit) moveToZone(st, i, 'discard'); shuffle(P.deck); ctx.vars.x = hit.length; log(st, p, `덱 위 ${n}장 공개: ${top.map(i => cname(card(st, i))).join(', ')}`); return; }
    case 'millcopy': {
      const t = P.deck.shift(); if (!t) return; P.discard.push(t); const c = card(st, t);
      log(st, p, `덱 위 카드 트래시: ${cname(c)}`);
      if (!(c.s === 'P' && !isEx(c) && !has(c, 'MEGA')) || !(c.at || []).length) { ctx.stopped = true; ctx.dmg = 0; return; }
      return copyAttack(st, ctx, c);
    }
    case 'copyatk': {
      const ts = a[0] === 'D' ? (O.active ? [O.active] : []) : targetsOf(st, ctx, a[0], '기술을 빌려올 포켓몬을 고르세요', { filter: x => (topCard(st, x).at || []).some(t => !/copyatk|millcopy/.test(fxOfAtk(t))) });
      if (!ts.length) return; return copyAttack(st, ctx, topCard(st, ts[0]));
    }
    case 'evoFromDeck': {
      for (const t of targetsOf(st, ctx, a[0], '진화시킬 포켓몬을 고르세요', { filter: x => P.deck.some(i => card(st, i).f === topCard(st, x).n) })) {
        const cands = P.deck.filter(i => card(st, i).f === topCard(st, t).n);
        if (!cands.length) continue;
        const sel = needIn(st, ctx, 'evo:' + t.sid, { kind: 'cards', label: `${nm(t)}에서 진화할 카드를 고르세요`, from: P.deck.slice(), sel: cands, min: 0, max: 1 });
        if (sel[0]) { const before = nm(t); detach(st, sel[0]); t.pk.push(sel[0]); t.evo = st.turn; t.cond = {}; log(st, p, `${before} → ${cname(card(st, sel[0]))} 진화 (덱에서)`); }
      }
      shuffle(P.deck); return;
    }
    case 'takePrize': P.pend += num(a[0]); log(st, p, `프라이즈를 ${a[0]}장 가져갑니다`); return;
    case 'winGame': win(st, p, '특수 승리 조건'); return;
    case 'peekPrize': if (O.prizes.length) markFx(st, ctx, 'looked'); if (O.prizes.length) needIn(st, ctx, 'peek', { kind: 'show', label: '상대의 프라이즈 1장', cids: [st.cards[O.prizes[rnd(O.prizes.length)]]] }); return;
    case 'pick': { const ts = targetsOf(st, ctx, a[0], '대상 포켓몬을 고르세요'); const as = opt('as'); if (ts[0]) ctx.svars[as ? as.slice(3) : 't'] = ts[0].sid; return; }
    case 'choose': {
      const i = needIn(st, ctx, 'choose', { kind: 'choose', label: '하나를 고르세요', options: s.opts.map(x => x.label) });
      const br = s.opts[i]; if (!br) return;
      const inj = br.steps.map(x => Object.assign({}, x, { after: x.after || s.after }));
      ctx.steps = ctx.steps.slice(0, ctx.pc + 1).concat(inj, ctx.steps.slice(ctx.pc + 1));
      return;
    }
    case 'fossil': return;
    default: log(st, p, `(자동 처리 안 되는 효과: ${s.op})`, 'adj');
  }
}
function swapIn(st, q, slot) {
  const Q = st.players[q]; const f = findSlot(st, slot.sid); if (!f || f.where !== 'bench') return;
  const old = Q.active; Q.bench.splice(f.idx, 1); if (old) { old.cond = {}; if (old.fx.la && old.fx.la.leave) delete old.fx.la; Q.bench.splice(f.idx, 0, old); }
  Q.active = slot; slot.moved = st.turn;
  log(st, q, `${Q.name}: ${cname(topCard(st, slot))}이(가) 배틀필드로${old ? ` (${cname(topCard(st, old))}은(는) 벤치로)` : ''}`);
  onToBench(st, q, old, slot);
}
function canHeal(st, t) {
  const q = sideOf(st, t.sid); if (q < 0 || st.players[q].active !== t) return true;
  return !allSlots(st, 1 - q).some(b => rawAbKeys(st, b).includes('onoheal') && abilityActive(st, b));
}
function fxImmune(st, ctx, t) {
  if (!ctx || !t) return false; const q = sideOf(st, t.sid); if (q === ctx.p) return false;
  const c = topCard(st, t);
  if (ctx.kind === 'atk') {
    for (const e of t.en) { const n = card(st, e).n; if (n === 'Mist Energy') return true; if (n === 'Rocky Fighting Energy' && slotTypes(st, t).includes('F')) return true; }
    for (const x of abPass(st, t)) { if (x.key === 'pnofx') return true; if (x.key.startsWith('pnofx:') && matchCard(st, c, x.key.slice(6), {}, t)) return true; }
    for (const x of teamAbPass(st, q, /^mnofx:/)) if (matchCard(st, c, x.key.slice(6), {}, t)) return true;
    const A = ctx.src && slotOf(st, ctx.src);
    if (A) for (const x of abPass(st, t)) if (x.key === 'pimmSE' && A.en.some(e => !isBasicEnergy(card(st, e)))) return true;
  }
  if (ctx.kind === 'ab') for (const x of abPass(st, t)) if (x.key === 'pnofxAb' || x.key === 'pnofx2') return true;
  if (ctx.kind === 'atk') for (const x of abPass(st, t)) if (x.key === 'pnofx2') return true;
  return false;
}
function applyCond(st, t, k, ctx) {
  const q = sideOf(st, t.sid); const c = topCard(st, t);
  if (fxImmune(st, ctx, t)) { log(st, q, `${cname(c)}: 효과를 받지 않음`); return; }
  if (t.en.some(e => card(st, e).n === 'Bubbly Water Energy') && slotTypes(st, t).includes('W')) { log(st, q, `${cname(c)}: 특수상태가 되지 않음 (버블리 워터 에너지)`); return; }
  for (const x of stadHas(st, /^nocond/)) if (matchCard(st, c, x.key.split(':')[1], {}, t)) { log(st, q, `${cname(c)}: 특수상태가 되지 않음`); return; }
  for (const x of toolPass(st, t)) if (x.key === 'hp+60:ancient' && has(c, 'Ancient')) return;
  if (isFossil(c)) return;
  const base = k.replace(/\d+$/, ''), mul = +(k.match(/\d+$/) || [0])[0];
  for (const x of abPass(st, t)) if (x.key.startsWith('selfnocond') && (!x.key.includes(':') || x.key.split(':')[1].split('/').includes(base))) { log(st, q, `${cname(c)}: 특성으로 ${COND_KO[base] || base}이(가) 되지 않음`); return; }
  if (['slp', 'par', 'cnf'].includes(base)) { delete t.cond.slp; delete t.cond.par; delete t.cond.cnf; }
  t.cond[base] = base === 'par' ? st.turn : true;
  if (base === 'psn' && mul) t.cond.psnX = mul;
  if (base === 'cnf' && mul) t.cond.cnfX = mul;
  log(st, q, `${cname(c)}: ${COND_KO[base]} 상태`);
}
function placeCounters(st, ctx, t, n) {
  if (!n) return;
  const q = sideOf(st, t.sid);
  if (ctx && q !== ctx.p && (ctx.kind === 'atk' || ctx.kind === 'ab')) {
    if (fxImmune(st, ctx, t)) { log(st, q, `${cname(topCard(st, t))}: 효과를 받지 않음`); return; }
    if (stadHas(st, /^cage$/).length && st.players[q].active !== t) { log(st, q, `${cname(topCard(st, t))}: 배틀 케이지로 벤치에 데미지 카운터가 올라가지 않음`); return; }
  }
  t.dmg += n * 10; log(st, sideOf(st, t.sid), `${cname(topCard(st, t))}에게 데미지 카운터 ${n}개`);
}
function benchProtected(st, t, attackerSide) {
  const q = sideOf(st, t.sid); const c = topCard(st, t);
  if (st.players[q].active === t) return false;
  if (has(c, 'Tera')) return true;
  if (abPass(st, t).some(x => x.key === 'benchimm')) return true;
  for (const x of teamAbPass(st, q, /^benchguard:/)) { const f = x.key.slice(11); if (f === 'any' || matchCard(st, c, f, {}, t)) if (q !== attackerSide) return true; }
  if (t.en.some(e => card(st, e).n === 'Shadowy Darkness Energy') && c.t && c.t.includes('D') && q !== attackerSide) return true;
  return false;
}
function applyDamage(st, ctx, t, n, o = {}) {
  const p = ctx.p, q = sideOf(st, t.sid), A = ctx.src ? slotOf(st, ctx.src) : null, ac = A && topCard(st, A), tc = topCard(st, t);
  const fromAtk = o.fromAtk !== false && ctx.kind === 'atk';
  if (fromAtk && benchProtected(st, t, p)) { log(st, q, `${cname(tc)}: 벤치에서 데미지를 받지 않음`); return 0; }
  const igD = ctx.ignoreDfx || (A && abPass(st, A).some(x => x.key === 'pignoreDfx'));
  if (fromAtk && q !== p && t.fx.imm && t.fx.imm.until >= st.turn && !igD && (!t.fx.imm.f || matchCard(st, ac, t.fx.imm.f, ctx, A))) { log(st, q, `${cname(tc)}: 효과로 데미지를 받지 않음`); return 0; }
  if (fromAtk && q !== p && A) {
    const Q = st.players[q];
    if (Q.futImm && Q.futImm.until >= st.turn && has(tc, 'Future') && isEx(ac) && Q.active && Q.active.sid === Q.futImm.sid) { log(st, q, `${cname(tc)}: 효과로 데미지를 받지 않음`); return 0; }
    if (abPass(st, t).some(x => x.key === 'pimmSE') && A.en.some(e => !isBasicEnergy(card(st, e)))) { log(st, q, `${cname(tc)}: 특성으로 데미지를 받지 않음`); return 0; }
    if (Q.bench.some(b => rawAbKeys(st, b).includes('mimmLowE') && abilityActive(st, b)) && countEnergy(st, A) <= 2) { log(st, q, `${cname(tc)}: 특성으로 데미지를 받지 않음`); return 0; }
  }
  if (o.main && A) {
    for (const b of st.boost) if (b.p === p && b.turn === st.turn && matchCard(st, tc, b.def, ctx, t) && (!b.atk || matchCard(st, ac, b.atk, ctx, A))) n += b.n;
    for (const x of toolPass(st, A).concat(energyPass(st, A))) { const m = x.key.match(/^atk\+(\d+):([^:]+)(?::(.+))?$/); if (m && matchCard(st, tc, m[2], ctx, t) && (!m[3] || matchCard(st, ac, m[3], ctx, A))) n += +m[1]; }
    for (const x of abPass(st, A)) {
      let m = x.key.match(/^patk\+(\d+):(.+)$/); if (m && evalCond(st, Object.assign({}, ctx, { src: A.sid }), m[2])) n += +m[1];
      m = x.key.match(/^patkPer:(\d+):(\w+)$/); if (m) n += +m[1] * countWord(st, ctx, m[2]);
    }
    for (const x of teamAbPass(st, p, /^matk\+/)) { const m = x.key.match(/^matk\+(\d+)(?::(.+))?$/); if (!m[2] || matchCard(st, ac, m[2], ctx, A)) n += +m[1]; }
    for (const x of stadHas(st, /^satk\+/)) { const m = x.key.match(/^satk\+(\d+):(.+)$/); if (m && matchCard(st, ac, m[2], ctx, A)) n += +m[1]; }
    for (const x of teamAbPass(st, p, /^matkD\+/)) { const m = x.key.match(/^matkD\+(\d+):(.+)$/); if (m && matchCard(st, tc, m[2], ctx, t)) n += +m[1]; }
    if (q !== p) for (const x of teamAbPass(st, q, /^oatk-/)) { const m = x.key.match(/^oatk-(\d+)(?::(.+))?$/); if (!m) continue; const f = m[2]; if ((f === 'act' && st.players[q].active === x.src) || (f === 'tool' && A.tl.length) || !f) n -= +m[1]; }
    if (A.fx.nb && A.fx.nb.turn === st.turn && (!A.fx.nb.name || A.fx.nb.name === ctx.atkEn)) n += A.fx.nb.n;
    if (A.fx.tb && A.fx.tb.turn === st.turn) n += A.fx.tb.n;
    if (A.fx.wk && A.fx.wk.until >= st.turn) n -= A.fx.wk.n;
    n = Math.max(0, n);
  }
  if (o.wr && n > 0 && ac && st.players[q].active === t && q !== p) {
    let w = tc.w, wr = tc.w && tc.w[1];
    if (tc.t && tc.t.includes('N') && teamAbPass(st, 1 - q, /^weakP:N/).length) w = ['P', '×2'];
    if (t.fx.wch && t.fx.wch.until >= st.turn) w = [t.fx.wch.t, t.fx.wch.v || (w && w[1]) || '×2'];
    const at = slotTypes(st, A);
    if (w && !(t.fx.nw >= st.turn) && at.includes(w[0])) { let v = w[1] || '×2';
      if ((v[0] === '×' || v[0] === 'x') && [0, 1].some(r => allSlots(st, r).some(b => rawAbKeys(st, b).includes('wx3') && abilityActive(st, b)) && allSlots(st, r).some(b => topCard(st, b).n === 'Volbeat'))) v = '×3'; n = (v[0] === '×' || v[0] === 'x') ? n * (parseInt(v.slice(1)) || 2) : n + (parseInt(v) || 0); log(st, q, `약점 ${v}`, 'adj'); }
    if (tc.r && !ctx.nores && at.includes(tc.r[0])) { n = Math.max(0, n + (parseInt(tc.r[1]) || -30)); log(st, q, `저항력 ${tc.r[1]}`, 'adj'); }
  }
  if (fromAtk && q !== p && !igD) {
    if (t.fx.sh && t.fx.sh.until >= st.turn && (!t.fx.sh.f || matchCard(st, ac, t.fx.sh.f, ctx, A))) n -= t.fx.sh.n;
    if (t.fx.vu && t.fx.vu.until >= st.turn) n += t.fx.vu.n;
    for (const x of toolPass(st, t)) { const m = x.key.match(/^def-(\d+)(?::([A-Z]+|mega|hasab))?(?::once)?$/); if (m && (!m[2] || (m[2] === 'mega' ? has(ac, 'MEGA') && !has(tc, 'MEGA') : m[2] === 'hasab' ? !!(ac && ac.ab && ac.ab.length) : ac && ac.t && m[2].split('').some(c => slotTypes(st, A).includes(c))))) { n -= +m[1]; if (x.key.endsWith(':once') && n > -999) { moveToZone(st, x.iid, 'discard'); log(st, q, `${cname(card(st, x.iid))} 발동 후 트래시`); } } }
    for (const x of abPass(st, t)) { const m = x.key.match(/^pdef-(\d+)(?::(.+))?$/); if (!m) continue; const f = m[2]; let ok = !f; if (f) { if (f === 'full') ok = t.dmg === 0; else if (/^[A-Z]+$/.test(f)) ok = !!(ac && ac.t && f.split('').some(c => ac.t.includes(c))); else if (/^eA/.test(f)) ok = evalCond(st, { p: q, src: t.sid, vars: {} }, f); else ok = matchCard(st, ac, f, ctx, A); } if (ok) n -= +m[1]; }
    for (const x of teamAbPass(st, q, /^mdef-/)) { const m = x.key.match(/^mdef-(\d+)(?::(.+))?$/); const f = m[2]; if (!f || (/^e[A-Z]$/.test(f) ? countEnergy(st, t, f[1]) > 0 : matchCard(st, tc, f, {}, t))) n -= +m[1]; }
    for (const x of stadHas(st, /^sdef-/)) { const m = x.key.match(/^sdef-(\d+):([^:]+)(?::(.+))?$/); if (m && matchCard(st, tc, m[2], {}, t) && (!m[3] || matchCard(st, ac, m[3], ctx, A))) n -= +m[1]; }
    const Q = st.players[q]; if (Q.tsh && Q.tsh.until >= st.turn && (!Q.tsh.f || matchCard(st, tc, Q.tsh.f, {}, t))) n -= Q.tsh.n;
    const uq = {}; for (const x of teamAbPass(st, q, /^mdefU-/)) { const m = x.key.match(/^mdefU-(\d+):(.+)$/); if (m && !uq[x.key] && matchCard(st, tc, m[2], {}, t) && (!x.prog || evalCond(st, { p: q, src: x.src.sid, vars: {} }, x.prog))) { uq[x.key] = 1; n -= +m[1]; } }
  }
  n = Math.max(0, n);
  if (fromAtk && q !== p && n > 0) {
    if (t.fx.thr && t.fx.thr.until >= st.turn && n <= t.fx.thr.n) { log(st, q, `${cname(tc)}: ${t.fx.thr.n} 이하의 데미지를 받지 않음`); n = 0; }
    for (const x of abPass(st, t)) {
      const m = x.key.match(/^pimmGE:(\d+)$/); if (m && n >= +m[1]) { log(st, q, `${cname(tc)}: 특성으로 ${m[1]} 이상의 데미지를 받지 않음`); n = 0; }
      if (n > 0 && x.key === 'pcoinimm' && (!x.prog || evalCond(st, { p: q, src: t.sid, vars: {} }, x.prog))) { const h = flip(); log(st, q, `🪙 ${cname(tc)} 특성 동전: ${h ? '앞면 — 데미지를 받지 않음' : '뒷면'}`, 'coin', { r: h ? 'H' : 'T' }); if (h) n = 0; }
    }
  }
  const hp = maxHp(st, t), rem = hp - t.dmg;
  if (fromAtk && n >= rem && rem > 0) {
    const sturdyTool = toolPass(st, t).find(x => x.key === 'sturdy');
    if (t.dmg === 0 && (sturdyTool || abPass(st, t).some(x => x.key === 'sturdy'))) { n = rem - 10; log(st, q, `${cname(tc)}: 버텨냈다! (HP 10)`); if (sturdyTool) moveToZone(st, sturdyTool.iid, 'discard'); }
    else if (abPass(st, t).some(x => x.key === 'coinsurvive')) { const h = flip(); log(st, q, `🪙 버티기 동전: ${h ? '앞면 — HP 10으로 버팀' : '뒷면'}`, 'coin', { r: h ? 'H' : 'T' }); if (h) n = rem - 10; }
  }
  t.dmg += n; if (o.main) ctx.dealt += n;
  if (n > 0) t.lastHit = { turn: st.turn, n };
  log(st, q, `${cname(tc)}에게 ${n} 데미지`, n ? 'dmg' : 'adj');
  if (fromAtk && n > 0 && A && st.players[q].active === t && q !== p) {
    for (const x of toolPass(st, t).concat(energyPass(st, t), abPass(st, t))) {
      let m = x.key.match(/^hitback:(\d+)(:once)?$/); if (m) { A.dmg += +m[1] * 10; log(st, p, `반격! ${cname(ac)}에게 데미지 카운터 ${m[1]}개`); if (m[2] && x.iid) moveToZone(st, x.iid, 'discard'); }
      m = x.key.match(/^hitdraw:(\d+)$/); if (m) draw(st, q, +m[1]);
      if (x.key === 'hitpsn') applyCond(st, A, 'psn'); if (x.key === 'hitbrn') applyCond(st, A, 'brn');
    }
    const at2 = slotTypes(st, A);
    for (const x of toolPass(st, t)) {
      let m = x.key.match(/^hitslp(?::(.+))?$/); if (m && (!m[1] || matchCard(st, tc, m[1], {}, t))) applyCond(st, A, 'slp');
      if (x.key === 'hitdrawW' && tc.w && at2.includes(tc.w[0])) { log(st, q, `${cname(card(st, x.iid))}: 카드 3장 드로우`); draw(st, q, 3); }
      if (x.key === 'bomb' && !has(tc, 'MEGA') && has(ac, 'MEGA') && isEx(ac) && n >= 240) { A.dmg += 120; log(st, p, `💣 ${cname(card(st, x.iid))}: ${cname(ac)}에게 데미지 카운터 12개`); moveToZone(st, x.iid, 'discard'); }
      if (x.key === 'hitfan' && A.en.length && st.players[p].bench.length) { const e = A.en[A.en.length - 1]; const b = st.players[p].bench[0]; detach(st, e); b.en.push(e); log(st, q, `${cname(card(st, x.iid))}: ${cname(ac)}의 ${cname(card(st, e))} → ${cname(topCard(st, b))}`); }
    }
    for (const x of abPass(st, t)) {
      let m = x.key.match(/^hitbackE:(\d+):([A-Z])$/); if (m) { const k = +m[1] * countEnergy(st, t, m[2]); if (k) { A.dmg += k * 10; log(st, p, `반격! ${cname(ac)}에게 데미지 카운터 ${k}개`); } }
      if (x.key === 'hitdiscE' && A.en.length) { const e = A.en[A.en.length - 1]; moveToZone(st, e, 'discard'); log(st, p, `${cname(tc)}의 특성: ${cname(ac)}의 ${cname(card(st, e))} 트래시`); }
    }
    for (const x of teamAbPass(st, q, /^mhitback:/)) { const m = x.key.match(/^mhitback:(\d+):(.+)$/); if (m && matchCard(st, tc, m[2], {}, t)) { A.dmg += +m[1] * 10; log(st, p, `반격! ${cname(ac)}에게 데미지 카운터 ${m[1]}개`); } }
    if (t.fx.ctr && t.fx.ctr.until >= st.turn) { A.dmg += t.fx.ctr.n * 10; log(st, p, `반격! ${cname(ac)}에게 데미지 카운터 ${t.fx.ctr.n}개`); }
    if (t.fx.ctrEq && t.fx.ctrEq >= st.turn) { A.dmg += n; log(st, p, `반격! ${cname(ac)}에게 ${n} 데미지만큼 카운터`); }
  }
  return n;
}
function attackDamage(st, ctx) {
  const O = st.players[1 - ctx.p];
  if (ctx.stopped || !O.active) return;
  if (ctx.dmg > 0) applyDamage(st, ctx, O.active, ctx.dmg, { main: true, wr: !ctx.nowr });
}
function copyAttack(st, ctx, c) {
  const list = (c.at || []).filter(x => !/copyatk|millcopy/.test(fxOfAtk(x))); if (!list.length) { log(st, ctx.p, `${cname(c)}: 빌려올 수 있는 기술이 없어요`); return; }
  const i = list.length === 1 ? 0 : needIn(st, ctx, 'copy:' + c.i, { kind: 'choose', label: `${cname(c)}의 기술을 고르세요`, options: list.map(x => `${atkName(x)} ${x[2] || ''}`) });
  const at = list[i]; const prog = parseProg(fxOfAtk(at));
  ctx.dmg = parseInt(at[2]) || 0; ctx.atkEn = at[0]; ctx.title = atkName(at); ctx.text = koOfAtk(at);
  log(st, ctx.p, `→ [${atkName(at)}] 사용`);
  if (prog.manual) { ctx.note = true; return; }
  if (prog.note) ctx.note = true;
  ctx.steps = ctx.steps.slice(0, ctx.pc + 1).concat(prog.steps.map(x => Object.assign({}, x)), ctx.steps.slice(ctx.pc + 1));
}
function opGet(st, ctx, s, byOpp) {
  const a = s.args; const chooser = byOpp ? 1 - ctx.p : ctx.p; const P = st.players[chooser];
  const from = a[0], F = a[1], min0 = evalNum(st, ctx, a[2]), max0 = evalNum(st, ctx, a[3]), dest = a[4] || 'hand';
  const flags = a.slice(5); const fl = k => flags.find(x => x === k || x.startsWith(k + ':'));
  const zone = cardsIn(st, ctx, from, chooser);
  const slotsF = F.includes('&') ? F.split('&') : null;
  const okc = i => { const c = card(st, i); return slotsF ? slotsF.some(f => matchCard(st, c, f, ctx)) : matchCard(st, c, F, ctx); };
  let cand = zone.filter(okc);
  let max = Math.min(max0, slotsF ? slotsF.length : 99, cand.length);
  let room = 99;
  if (dest === 'bench' || dest === 'obench') { const q = dest === 'obench' ? 1 - chooser : chooser; room = benchMaxOf(st, q) - st.players[q].bench.length; max = Math.min(max, room); }
  // 덱(비공개 영역)을 살펴보는 것 자체가 효과로 인정됨 → 사용 가능 판정·취소 시 덱 섞기에 사용
  if ((from === 'deck' || from.startsWith('top')) && zone.length && max0 > 0 && room > 0) markFx(st, ctx, 'looked');
  const min = Math.min(min0, max);
  let sel = [];
  if (max > 0 || (from.startsWith('top') && fl('rest') === 'rest:top')) {
    const label = getLabel(F, min, max, dest, from);
    if (max === min && cand.length === max && (from === 'discard' && max === 99)) sel = cand.slice(0, max);
    else sel = needIn(st, ctx, 'get', { kind: 'cards', p: chooser, label, from: zone, sel: cand, min, max, slots: slotsF, diff: F.includes('difftype'), order: from.startsWith('top') && fl('rest') === 'rest:top' });
  }
  // 부착 대상
  const atts = [];
  if (dest.startsWith('attach:')) {
    const spec = dest.slice(7); const used = [];
    let one = null;
    for (let k = 0; k < sel.length; k++) {
      if (fl('one') && one) { atts.push(one); continue; }
      const ts = targetsOf(st, ctx, spec, josa(`${cname(card(st, sel[k]))}을(를) 붙일 포켓몬을 고르세요`), { k: 'att' + k, filter: x => !fl('uniq') || !used.includes(x.sid), always: true });
      const t = ts[0] ? ts[0].sid : null; atts.push(t); if (t) used.push(t); one = t;
    }
  }
  // 실행
  const names = sel.map(i => cname(card(st, i)));
  const pub = fl('rev') || !['hand'].includes(dest) || from === 'discard' || from === 'ohand';
  const zoneKo = { deck: '덱', discard: '트래시', hand: '패', ohand: '상대의 패', odiscard: '상대의 트래시' }[from] || '덱 위';
  sel.forEach((i, k) => {
    if (dest === 'bench' || dest === 'obench') { const q = dest === 'obench' ? 1 - chooser : chooser; detach(st, i); const ns = newSlot(st, i); st.players[q].bench.push(ns); ctx.svars.new = ns.sid; riskyCheck(st, q, ns); }
    else if (dest.startsWith('attach:')) { const t = atts[k] && slotOf(st, atts[k]); if (!t) { moveToZone(st, i, 'discard'); return; } detach(st, i); (isTool(card(st, i)) ? t.tl : t.en).push(i); ctx.svars.att = t.sid; if (t === st.players[chooser].active) ctx.svars.attMA = true; }
    else if (dest === 'ontop') { detach(st, i); }
    else if (dest === 'deck') moveToZone(st, i, 'deck');
    else moveToZone(st, i, dest);
  });
  if (dest === 'ontop') { shuffle(P.deck); P.deck.unshift(...sel); }
  if (dest === 'deck') shuffle(from === 'ohand' || from === 'odiscard' ? st.players[1 - chooser].deck : P.deck);
  // 나머지 (덱 위 N장)
  const rest = fl('rest'); const m = from.match(/^(top|bot)(\d+)$/);
  if (m) {
    const seen = zone.filter(i => !sel.includes(i) && P.deck.includes(i));
    if (rest === 'rest:discard') for (const i of seen) moveToZone(st, i, 'discard');
    else if (rest === 'rest:bottom') { for (const i of seen) detach(st, i); shuffle(seen); P.deck.push(...seen); }
    else if (rest === 'rest:top') { const ordered = (ctx.ans[ctx.pc + ':' + ctx.phase + ':order'] || seen).filter(i => seen.includes(i)); for (const i of seen) detach(st, i); P.deck.unshift(...ordered); }
    else if (rest === 'rest:deck') shuffle(P.deck);
  }
  if (fl('shuf')) shuffle(P.deck);
  const as = fl('as'); ctx.vars[as ? as.slice(3) : 'x'] = sel.length;
  if (sel.length) ctx.lastPicked = card(st, sel[sel.length - 1]);
  const destKo = { hand: '패', bench: '벤치', discard: '트래시', deckTop: '덱 위', deckBottom: '덱 아래', deck: '덱', lost: '로스트존', ontop: '덱 위', obench: '상대 벤치' }[dest] || '포켓몬에게 붙임';
  if (sel.length || from.startsWith('top')) log(st, chooser, `${st.players[chooser].name}: ${zoneKo}에서 ${pub ? names.join(', ') || '0장' : `카드 ${sel.length}장`} → ${destKo}`);
}
function getLabel(F, min, max, dest, from) {
  const z = { deck: '덱', discard: '트래시', hand: '패', ohand: '상대의 패', odiscard: '상대의 트래시' }[from] || '덱 위 카드';
  const d = { hand: '패에 넣을', bench: '벤치에 낼', discard: '트래시할', deckTop: '덱 위에 놓을', deckBottom: '덱 아래에 놓을', deck: '덱에 넣을', ontop: '덱 위에 놓을', obench: '상대 벤치에 낼' }[dest] || '붙일';
  return `${z}에서 ${d} 카드를 고르세요 (${min === max ? max : `${min}~${max}`}장)`;
}
function opEnergyOut(st, ctx, s) {
  const a = s.args; const nraw = a[0]; const spec = a[1]; const f = a.slice(2).find(x => !['opt'].includes(x) && !x.startsWith('as:')); const optional = a.includes('opt');
  const ts = targetsOf(st, ctx, spec, '에너지를 고를 포켓몬을 고르세요', { k: 'es', filter: x => x.en.some(e => energyOk(st, e, f, x)) && !fxImmune(st, ctx, x) });
  const pool = ts.flatMap(t => t.en.filter(e => energyOk(st, e, f, t)));
  let sel;
  const n = nraw === 'all' ? 99 : evalNum(st, ctx, nraw);
  if (nraw === 'all' || pool.length <= n && !optional) sel = pool.slice(0, n);
  else sel = needIn(st, ctx, 'en', { kind: 'cards', label: `에너지를 ${optional ? '0~' : ''}${Math.min(n, pool.length)}개 고르세요`, from: pool, sel: pool, min: optional ? 0 : Math.min(n, pool.length), max: Math.min(n, pool.length) });
  const Asl = ctx.kind === 'atk' && ctx.src ? slotOf(st, ctx.src) : null;
  for (const e of sel) { if (Asl && s.op === 'discE' && Asl.en.includes(e) && /^(Boomerang|Nitro Fire) Energy$/.test(card(st, e).n)) (ctx.retE = ctx.retE || []).push(e); moveToZone(st, e, s.op === 'discE' ? 'discard' : s.op === 'eToHand' ? 'hand' : 'deck'); }
  if (s.op === 'eToDeck') for (const q of [0, 1]) shuffle(st.players[q].deck);
  const as = a.find(x => x.startsWith('as:')); ctx.vars[as ? as.slice(3) : 'x'] = sel.length;
  if (sel.length) log(st, ctx.p, `에너지 ${sel.length}개 (${sel.map(e => cname(card(st, e))).join(', ')}) → ${{ discE: '트래시', eToHand: '패', eToDeck: '덱' }[s.op]}`);
}
function energyOk(st, e, f, slot) {
  if (!f) return true; const c = card(st, e);
  if (f === 'sE') return !isBasicEnergy(c);
  if (f === 'bE') return isBasicEnergy(c);
  if (f.startsWith('bE:')) return isBasicEnergy(c) && c.t === f.slice(3);
  if (f.startsWith('type:')) return energyProvides(st, e, sideOf(st, slot.sid)).split('').some(t => t === f.slice(5) || t === '*');
  if (f.startsWith('name:')) return c.n === f.slice(5).replace(/_/g, ' ');
  return true;
}
function opMoveE(st, ctx, s) {
  const a = s.args; const nraw = a[0]; const f = a.slice(3).find(x => !['opt', 'each'].includes(x));
  const n = (nraw === 'all' || nraw === '99') ? 99 : evalNum(st, ctx, nraw);
  const optional = a.includes('opt') || n === 99;
  const fromSet = targetsOf(st, ctx, a[1], '에너지를 옮길(출발) 포켓몬을 고르세요', { k: 'mef', filter: x => x.en.some(e => energyOk(st, e, f, x)) });
  if (!fromSet.length) return;
  const pool = fromSet.flatMap(t => t.en.filter(e => energyOk(st, e, f, t)));
  let sel = nraw === 'all' ? pool : needIn(st, ctx, 'mee', { kind: 'cards', label: `옮길 에너지를 고르세요 (최대 ${Math.min(n, pool.length)}개)`, from: pool, sel: pool, min: optional ? 0 : Math.min(n, pool.length, 1), max: Math.min(n, pool.length) });
  if (!sel.length) return;
  const srcSids = fromSet.map(x => x.sid);
  const pickTo = k => targetsOf(st, ctx, a[2], '에너지를 받을 포켓몬을 고르세요', { k: 'met' + k, always: true, filter: x => !(fromSet.length === 1 && x.sid === srcSids[0]) })[0];
  if (a.includes('each')) sel.forEach((e, k) => { const t = pickTo(k); if (t) { detach(st, e); t.en.push(e); } });
  else { const t = pickTo(''); if (!t) return; for (const e of sel) { detach(st, e); t.en.push(e); } log(st, ctx.p, `에너지 ${sel.length}개 → ${cname(topCard(st, t))}`); }
}
// 하솔: 덱에서 타입이 다른 기본 에너지를 2장까지 고르고, 그중 1장은 패로, 나머지 1장은 자신의 포켓몬에게 붙임
function opCrispin(st, ctx) {
  const p = ctx.p, P = st.players[p];
  const zone = P.deck.slice(), cand = zone.filter(i => isBasicEnergy(card(st, i)));
  if (zone.length) markFx(st, ctx, 'looked');
  const types = new Set(cand.map(i => card(st, i).t));
  const max = Math.min(2, types.size);
  let pick = max ? needIn(st, ctx, 'crispin', { kind: 'cards', label: '타입이 다른 기본 에너지를 2장까지 고르세요 (1장은 패에 넣고, 1장은 포켓몬에게 붙여요)', from: zone, sel: cand, min: 0, max, diff: true }) : [];
  const seenT = new Set(); pick = pick.filter(i => cand.includes(i) && !seenT.has(card(st, i).t) && seenT.add(card(st, i).t)).slice(0, 2);
  let toHand = pick[0], toAtt = null;
  if (pick.length === 2) {
    const h = needIn(st, ctx, 'crispinH', { kind: 'cards', label: '패에 넣을 에너지를 고르세요 (남은 1장은 포켓몬에게 붙여요)', from: pick.slice(), sel: pick.slice(), min: 1, max: 1 });
    toHand = pick.includes(h[0]) ? h[0] : pick[0]; toAtt = pick.find(i => i !== toHand);
  }
  let tgt = null;
  if (toAtt) { const ts = targetsOf(st, ctx, 'M', josa(`${cname(card(st, toAtt))}을(를) 붙일 포켓몬을 고르세요`), { k: 'crispinT', always: true }); tgt = ts[0] ? slotOf(st, ts[0].sid) : null; }
  if (toHand) moveToZone(st, toHand, 'hand');
  if (toAtt) { if (tgt) { detach(st, toAtt); tgt.en.push(toAtt); ctx.svars.att = tgt.sid; if (tgt === P.active) ctx.svars.attMA = true; } else moveToZone(st, toAtt, 'discard'); }
  shuffle(P.deck);
  if (pick.length) log(st, p, `${P.name}: 덱에서 ${cname(card(st, toHand))} → 패${toAtt ? `, ${cname(card(st, toAtt))} → ${tgt ? cname(topCard(st, tgt)) + '에게 붙임' : '트래시'}` : ''}`);
  else log(st, p, `${P.name}: 덱에서 가져온 에너지 없음`);
}
function opSalv(st, ctx) {
  const p = ctx.p, P = st.players[p];
  const fits = (s, i) => { const c = card(st, i); return c && c.s === 'P' && !(c.ab && c.ab.length) && c.f && c.f === topCard(st, s).n; };
  const ok = s => P.deck.some(i => fits(s, i));
  const t = targetsOf(st, ctx, 'M', '세이지: 진화시킬 포켓몬을 고르세요', { filter: ok, always: true })[0];
  if (!t) { log(st, p, '세이지: 덱에 진화시킬 수 있는 카드가 없어요', 'warn'); shuffle(P.deck); return; }
  const cands = P.deck.filter(i => fits(t, i));
  const sel = needIn(st, ctx, 'salv', { kind: 'cards', label: '진화 카드를 고르세요', from: P.deck.slice(), sel: cands, min: 1, max: 1 });
  if (!sel.length) return;
  const before = cname(topCard(st, t)); detach(st, sel[0]); t.pk.push(sel[0]); t.evo = st.turn; t.cond = {};
  shuffle(P.deck);
  log(st, p, `🔍 ${before} → ${cname(card(st, sel[0]))} 진화!`);
  afterEvolve(st, p, t);
}
// 자기 특성으로 "낸 차례·첫 차례에도 진화"할 수 있는지 (조건부 특성은 조건 확인)
function fastSelf(st, p, slot) { return abPass(st, slot).some(x => x.key === 'fastevoSelf' && (!x.prog || evalCond(st, { p, src: slot.sid, vars: {}, svars: {} }, x.prog))); }
function opCandy(st, ctx) {
  const p = ctx.p, P = st.players[p];
  if (st.turn === 1 || (st.turn === 2 && p !== st.first)) { log(st, p, '이상한사탕: 자신의 첫 번째 차례에는 사용할 수 없어요', 'warn'); return; }
  const okBasic = s => isBasicPk(topCard(st, s)) && s.played < st.turn && P.hand.some(i => stage2Fits(topCard(st, s), card(st, i)));
  const t = targetsOf(st, ctx, 'M', '이상한사탕: 진화시킬 기본 포켓몬을 고르세요', { filter: okBasic, always: true })[0];
  if (!t) { log(st, p, '이상한사탕: 진화시킬 수 있는 조합이 없어요', 'warn'); return; }
  const cands = P.hand.filter(i => stage2Fits(topCard(st, t), card(st, i)));
  const sel = needIn(st, ctx, 'candy', { kind: 'cards', label: '2진화 카드를 고르세요', from: P.hand.slice(), sel: cands, min: 1, max: 1 });
  const before = cname(topCard(st, t)); detach(st, sel[0]); t.pk.push(sel[0]); t.evo = st.turn; t.cond = {};
  log(st, p, `🍬 ${before} → ${cname(card(st, sel[0]))} 진화!`);
  afterEvolve(st, p, t);
}
function stage2Fits(basic, c) {
  if (!c || !has(c, 'Stage 2') || !c.f) return false;
  const mids = Object.values(DB).filter(x => x.n === c.f && x.f);
  return mids.some(m => m.f === basic.n);
}
function riskyCheck(st, q, s) {
  if (st.phase !== 'play' || st.cur !== q) return;
  if (stadHas(st, /^risky$/).length) { const c = topCard(st, s); if (isBasicPk(c) && !(c.t || '').includes('D')) { s.dmg += 20; log(st, q, `위험한 유적: ${cname(c)}에게 데미지 카운터 2개`); } }
}
function afterEvolve(st, p, slot) {
  const c = topCard(st, slot); if (!abilityActive(st, slot)) return;
  (c.ab || []).forEach((ab, idx) => { const pr = parseProg(fxOfAb(ab)); if (pr.trig === 'evo') queueTrig(st, p, slot.sid, idx); });
}
function afterBench(st, p, slot) {
  const c = topCard(st, slot); if (!c.ab || !abilityActive(st, slot)) return;
  c.ab.forEach((ab, idx) => { const pr = parseProg(fxOfAb(ab)); if (pr.trig === 'bench') queueTrig(st, p, slot.sid, idx); });
}
function queueTrig(st, p, sid, idx) {
  const s = slotOf(st, sid), ab = topCard(st, s).ab[idx];
  (st.trigQ = st.trigQ || []).push({ kind: 'trig', p, sid, idx, label: josa(`특성 「${abName(ab)}」을(를) 사용할까요?`), text: koOfAb(ab) });
}
function flushTrig(st) {
  if (st.prompt || st.fx || !st.trigQ || !st.trigQ.length || st.phase !== 'play') return;
  while (st.trigQ.length) { const t = st.trigQ.shift(); if (slotOf(st, t.sid)) { st.prompt = Object.assign(t, { id: ++st.pseq }); return; } }
}
/* 효과 시작 */
function startFx(st, o) {
  const prog = parseProg(o.fx);
  const ctx = newCtx(st, Object.assign({}, o, { steps: prog.steps.map(x => Object.assign({}, x)), note: prog.note, manual: prog.manual }));
  st.fx = ctx; runFx(st);
}
function reqsFail(st, p, fx, src, self) {
  const prog = parseProg(fx); const ctx = { p, src, vars: {}, svars: {}, self };
  for (const s of prog.steps) if (s.op === 'req' && !s.conds.length) { if (!evalCond(st, ctx, s.args[0].replace(/^hand/, 'hand'))) return reqKo(s.args[0]); }
  return null;
}
function reqKo(c) {
  const m = { koLast: '상대의 바로 전 차례에 자신의 포켓몬이 기절했을 때만 쓸 수 있어요.', 'hand=0': '패의 마지막 1장일 때만 쓸 수 있어요.', Aactive: '배틀필드에 있을 때만 쓸 수 있어요.', Abench: '벤치에 있을 때만 쓸 수 있어요.', supused: '이 차례에 해당 서포트를 사용해야 쓸 수 있어요.', '!myfirst': '자신의 첫 번째 차례에는 쓸 수 없어요.', secondfirst: '후공의 첫 차례에만 쓸 수 있어요.', myfirst: '자신의 첫 차례에만 쓸 수 있어요.' };
  if (m[c]) return m[c];
  if (/^supused:/.test(c)) return '이 차례에 패에서 해당 서포트를 사용해야 쓸 수 있어요.';
  if (/^!usedLastAny:/.test(c)) return '자신의 바로 전 차례에 이 기술(또는 지정된 기술)을 사용했다면 쓸 수 없어요.';
  if (/inplay:/.test(c)) return '필요한 포켓몬이 자신의 필드에 있어야 쓸 수 있어요.';
  if (/^MA:/.test(c)) return '자신의 배틀 포켓몬이 조건을 만족해야 쓸 수 있어요.';
  if (c === 'Amoved' || c === 'MAmoved') return '이번 차례에 벤치에서 배틀필드로 나왔을 때만 쓸 수 있어요.';
  if (c === 'Abenched') return '이번 차례에 배틀필드에서 벤치로 이동했을 때만 쓸 수 있어요.';
  let mm = c.match(/^hand>=(\d+)$/); if (mm) return `패를 ${mm[1]}장 트래시해야 해서, 이 카드 말고 패가 ${mm[1]}장 이상 필요해요.`;
  mm = c.match(/^oprz(<=|=)(\d+)$/); if (mm) return `상대의 남은 프라이즈가 ${mm[2]}장${mm[1] === '<=' ? ' 이하' : ''}일 때만 쓸 수 있어요.`;
  return `사용 조건을 만족하지 않아요 (${c}).`;
}

/* ===== 기절 / 턴 ===== */
function checkKO(st, depth = 0) {
  if (st.phase !== 'play') return;
  let again = false;
  for (let p = 0; p < 2; p++) {
    for (const s of allSlots(st, p).slice()) {
      const hp = maxHp(st, s);
      if (hp > 0 && s.dmg >= hp) {
        const top = topCard(st, s); let val = prizeValue(st, s);
        const wasActive = st.players[p].active === s;
        const K = st.koByAtk && st.koByAtk.p === 1 - p ? st.koByAtk : null; const KA = K && slotOf(st, K.sid); const kc = KA && topCard(st, KA);
        if (wasActive && st.flags.prizeBonus && st.cur === 1 - p && st.flags.attacked) { val += st.flags.prizeBonus; st.flags.prizeBonus = 0; }
        if (wasActive && s.fx.pb && s.fx.pb.turn === st.turn && st.cur === 1 - p) val += s.fx.pb.n;
        const ap = abPass(st, s); const kp = { p, src: s.sid, vars: {} };
        if (K) {
          if (kc && isEx(kc) && ap.some(x => x.key === 'noprizeEx')) { val = 0; log(st, p, `${cname(top)}: 특성으로 상대는 프라이즈를 가져갈 수 없음`); }
          for (const x of ap) if (x.key === 'prize-1if' && evalCond(st, kp, x.prog)) val -= 1;
          if (kc && isEx(kc) && slotTypes(st, s).includes('D') && teamAbPass(st, p, /^mprize-1D$/).length) val -= 1;
          if (KA) for (const x of abPass(st, KA)) { const m = x.key.match(/^prize\+1:(.+)$/); if (m && matchCard(st, top, m[1], {}, s)) val += 1; }
          if (wasActive && ap.some(x => x.key === 'kocnt6') && KA) { KA.dmg += 60; again = true; log(st, 1 - p, `${cname(top)}의 특성: ${cname(kc)}에게 데미지 카운터 6개`); }
          if (ap.some(x => x.key === 'kocoinko') && KA) { const h = flip(); log(st, p, `🪙 ${cname(top)}의 특성: ${h ? '앞면 — 공격한 포켓몬 기절' : '뒷면'}`, 'coin', { r: h ? 'H' : 'T' }); if (h) { KA.dmg = maxHp(st, KA); again = true; } }
          if (wasActive) for (const x of ap.concat(toolPass(st, s))) { const m = x.key.match(/^komoveE:([A-Z]|any):(\d+)(:rc4)?$/); if (!m) continue; if (m[3] && (topCard(st, s).rc || 0) !== 4) continue; const b = st.players[p].bench[0]; if (!b) continue; const es = s.en.filter(e => isBasicEnergy(card(st, e)) && (m[1] === 'any' || card(st, e).t === m[1])).slice(0, +m[2]); for (const e of es) { detach(st, e); b.en.push(e); } if (es.length) log(st, p, `${cname(top)}: 기본 에너지 ${es.length}개 → ${cname(topCard(st, b))}`); }
        }
        if (wasActive && st.cur === 1 - p) { const tg = teamAbPass(st, 1 - p, /^koflip$/); if (tg.length) { const h = flip(); log(st, 1 - p, `🪙 ${cname(topCard(st, tg[0].src))}의 특성: ${h ? '앞면 — 프라이즈 1장 더' : '뒷면'}`, 'coin', { r: h ? 'H' : 'T' }); if (h) val += 1; } }
        val = Math.max(0, val);
        log(st, p, `💥 ${cname(top)} 기절! ${st.players[1 - p].name}은(는) 프라이즈 ${val}장을 가져갑니다.`, 'sys');
        const toHand = K && ap.some(x => x.key === 'kohand') ? s.pk[s.pk.length - 1] : null;
        for (const c of slotCards(s)) (c === toHand ? st.players[ownerOf(c)].hand : st.players[ownerOf(c)].discard).push(c);
        if (toHand) log(st, p, `${cname(top)}: 트래시 대신 패로`);
        removeSlot(st, s.sid);
        st.players[1 - p].pend += val; st.players[p].koTurn = st.turn;
        if (wasActive) st.players[p].active = null;
      }
    }
  }
  if (again && depth < 3) return checkKO(st, depth + 1);
  for (let p = 0; p < 2; p++) { const P = st.players[p]; if (P.pend > P.prizes.length) P.pend = P.prizes.length; }
  const empty = [0, 1].map(p => !st.players[p].active && st.players[p].bench.length === 0);
  if (empty[0] && empty[1]) return win(st, -1, '양쪽 모두 필드에 포켓몬 없음');
  if (empty[0]) return win(st, 1, '상대 필드에 포켓몬 없음');
  if (empty[1]) return win(st, 0, '상대 필드에 포켓몬 없음');
}
function startTurn(st, p) {
  st.cur = p; st.turn += 1; st.flags = {}; st.boost = st.boost.filter(b => b.turn >= st.turn);
  log(st, p, `── ${st.turn}턴: ${st.players[p].name}의 차례 ──`, 'turn');
  const P = st.players[p];
  if (!P.deck.length) return win(st, 1 - p, `${P.name}의 덱이 비어 드로우 불가`);
  draw(st, p, 1);
}
function checkup(st) {
  for (let p = 0; p < 2; p++) {
    const s = st.players[p].active; if (!s) continue;
    const nm = cname(topCard(st, s)), c = s.cond;
    if (c.psn) {
      let k = c.psnX || 1;
      if (stadHas(st, /^jungle$/).length && !(topCard(st, s).t || '').includes('D')) k += 2;
      const oA = st.players[1 - p].active; if (oA && abPass(st, oA).some(x => x.key.startsWith('psnplus'))) k += 5;
      s.dmg += 10 * k; log(st, p, `☠ ${nm}: 독 데미지 ${10 * k}`);
    }
    if (c.brn) { const ex = teamAbPass(st, 1 - p, /^brnplus:/).reduce((n, x) => n + +x.key.slice(8), 0); if (ex) { s.dmg += ex * 10; log(st, p, `🔥 ${nm}: 화상 데미지 카운터 +${ex}`); } }
    if (c.brn) { s.dmg += 20; const h = flip(); log(st, p, `🔥 ${nm}: 화상 20 — 동전 ${h ? '앞면, 화상 회복' : '뒷면'}`, 'coin', { r: h ? 'H' : 'T' }); if (h) delete c.brn; }
    if (c.slp) { const h = flip(); log(st, p, `💤 ${nm}: 잠듦 — 동전 ${h ? '앞면, 깨어남' : '뒷면, 계속 잠듦'}`, 'coin', { r: h ? 'H' : 'T' }); if (h) delete c.slp; else if (abPass(st, s).some(x => x.key === 'slpheal') && s.dmg) { s.dmg = 0; log(st, p, `💚 ${nm}: 잠든 채로 데미지 모두 회복`); } }
    if (c.par && p === st.cur && c.par !== st.turn) { delete c.par; log(st, p, `⚡ ${nm}: 마비 회복`); }
  }
  for (let p = 0; p < 2; p++) for (const src of allSlots(st, p)) {
    if (!abilityActive(st, src)) continue; const ks = abPass(st, src).map(x => x.key); const sn = cname(topCard(st, src));
    if (ks.includes('chkFroslass')) { for (let r = 0; r < 2; r++) for (const t of allSlots(st, r)) { const tc = topCard(st, t); if (tc.ab && tc.ab.length && tc.n !== 'Froslass') t.dmg += 10; } log(st, p, `${sn}의 특성: 특성을 가진 포켓몬에게 데미지 카운터 1개씩`); }
    if (ks.includes('chkBasic2') && st.players[p].active === src) { for (const t of allSlots(st, 1 - p)) if (isBasicPk(topCard(st, t))) t.dmg += 20; log(st, p, `${sn}의 특성: 상대의 기본 포켓몬에게 데미지 카운터 2개씩`); }
  }
  checkKO(st);
}
function endTurnNow(st) {
  const cp = st.cur, CP = st.players[cp];
  // 차례 끝 효과
  for (const s of allSlots(st, cp)) {
    if (CP.active === s) for (const x of toolPass(st, s)) if (x.key === 'powerglass') { const e = CP.discard.find(i => isBasicEnergy(card(st, i)) && slotTypes(st, s).includes(card(st, i).t)) || CP.discard.find(i => isBasicEnergy(card(st, i))); if (e) { detach(st, e); s.en.push(e); log(st, cp, `${cname(card(st, x.iid))}: 트래시의 ${cname(card(st, e))}을(를) ${cname(topCard(st, s))}에게 붙임`); } }
    for (const e of s.en.slice()) if (card(st, e).n === 'Ignition Energy') { moveToZone(st, e, 'discard'); log(st, cp, `이그니션 에너지 트래시 (차례 끝)`); }
    for (const t of s.tl.slice()) if (/^Technical Machine/.test(card(st, t).n) && passivesOf(fxOfCard(card(st, t))).some(x => x.key === 'tmEot')) { moveToZone(st, t, 'discard'); log(st, cp, `${cname(card(st, t))} 트래시 (차례 끝)`); }
  }
  for (const ev of (st.eot || []).filter(e => e.turn === st.turn)) {
    if (ev.k === 'hand') { const Q = st.players[ev.p]; if (Q.hand.length >= ev.n) { const h = Q.hand.splice(0); Q.discard.push(...h); log(st, ev.p, `${Q.name}: 차례 끝 — 패 ${h.length}장 모두 트래시`); } continue; }
    const t = slotOf(st, ev.sid); if (!t) continue; const q = sideOf(st, t.sid); if (st.players[q].active !== t) continue;
    if (ev.k === 'eotKoD') { t.dmg = maxHp(st, t); log(st, q, `${cname(topCard(st, t))}: 지난 기술의 효과로 기절`); }
    if (ev.k === 'eotCntD') { t.dmg += ev.n * 10; log(st, q, `${cname(topCard(st, t))}: 지난 기술의 효과로 데미지 카운터 ${ev.n}개`); }
    if (ev.k === 'eotDiscD') { const nm = cname(topCard(st, t)); const all = slotCards(t); removeSlot(st, t.sid); for (const c of all) st.players[ownerOf(c)].discard.push(c); log(st, q, `${nm}: 지난 기술의 효과로 붙은 카드째 트래시`); }
  }
  if (st.eot) st.eot = st.eot.filter(e => e.turn > st.turn);
  checkKO(st); if (st.phase !== 'play') return;
  log(st, st.cur, `${st.players[st.cur].name} 차례 종료`, 'sys');
  checkup(st);
  if (st.phase === 'play') startTurn(st, 1 - st.cur);
}

/* ===== 액션 적용 ===== */
function markFx(st, ctx, k) { if (ctx) ctx[k] = true; if (st.fxMark) st.fxMark[k] = true; }
// 효과 판정용 상태 요약 (덱 순서·로그·사용한 카드 위치 등은 무시)
function stSig(st, ex) {
  const sl = s => s && Object.assign({}, s, { sid: 0, en: s.en.slice().sort(), abUsed: 0 });
  const P = st.players.map(Q => Object.assign({}, Q, {
    deck: Q.deck.slice().sort(), hand: Q.hand.filter(i => i !== ex).sort(), discard: Q.discard.filter(i => i !== ex).sort(),
    lost: (Q.lost || []).slice().sort(), prizes: Q.prizes.slice().sort(), active: sl(Q.active),
    bench: Q.bench.map(sl).map(x => JSON.stringify(x)).sort()
  }));
  const f = {}; for (const k in st.flags) if (!/^(supporter|supName|supCid|stad\d|ab:)/.test(k)) f[k] = st.flags[k];
  return JSON.stringify({ P, f, stad: st.stadium && st.stadium.iid, boost: st.boost, eot: st.eot || [], ph: st.phase, cur: st.cur, w: st.winner });
}
// 이 행동(트레이너스/특성/스타디움 효과)이 실제로 무언가를 하는지 미리 돌려 본다
function fxUseful(st0, a, ex) {
  const base = stSig(st0, ex);
  const auto = s => {
    const pr = s.prompt;
    if (pr.kind === 'trig') return { type: 'trig', yes: true };
    let v;
    if (pr.kind === 'cards') v = pr.sel.slice(0, Math.max(pr.min, Math.min(pr.max, pr.sel.length)));
    else if (pr.kind === 'slots') v = pr.options.slice(0, Math.max(pr.min, Math.min(pr.max, 1)));
    else if (pr.kind === 'number') v = pr.max;
    else if (pr.kind === 'spread') { v = {}; if (pr.options[0]) v[pr.options[0]] = pr.total; }
    else if (pr.kind === 'show') v = 1; else v = 0;
    return { type: 'answer', id: pr.id, v };
  };
  const go = (s, depth) => {
    for (let g = 0; g < 40 && s.prompt; g++) {
      if (s.fxMark.looked || s.fxMark.flipped) return true;
      const pr = s.prompt;
      if (pr.kind === 'choose' && depth < 3) {
        for (let i = 0; i < pr.options.length; i++) { const r = apply(s, null, { type: 'answer', id: pr.id, v: i }); if (r.err) return true; if (go(r.st, depth + 1)) return true; }
        return false;
      }
      const r = apply(s, null, auto(s)); if (r.err) return true; s = r.st;
    }
    if (s.prompt) return true;
    if (s.fxMark.looked || s.fxMark.flipped) return true;
    return stSig(s, ex) !== base;
  };
  const s1 = JSON.parse(JSON.stringify(st0)); s1.fxMark = {};
  const r = apply(s1, null, Object.assign({}, a, { force: true, dry: true }));
  if (r.err) return true;
  return go(r.st, 0);
}
 /* 상대 배틀 포켓몬이 가진 잠금 특성 */
function oppLock(st, p, key) { const O = st.players[1 - p]; return [O.active].filter(Boolean).concat(key.startsWith('any') ? O.bench : []).some(s => abPass(st, s).some(x => x.key === key && (!x.prog || evalCond(st, { p: 1 - p, src: s.sid, vars: {} }, x.prog)))); }
function abHandLock(st, p, c) { if (!(c && c.s === 'P' && c.ab && c.ab.length) || c.n.startsWith("Team Rocket's")) return false; const O = st.players[1 - p]; return !!O.active && abPass(st, O.active).some(x => x.key === 'oablock'); }
/* 배틀 포켓몬이 자신의 차례에 벤치로 이동했을 때 */
function onToBench(st, q, old, nw) {
  if (!old) return; old.toBench = st.turn;
  if (st.cur !== q || st.phase !== 'play') return;
  const o = 1 - q;
  for (const src of allSlots(st, o)) for (const x of abPass(st, src)) {
    if (x.key === 'obenchBrn' && nw) { log(st, o, `${cname(topCard(st, src))}의 특성`); applyCond(st, nw, 'brn'); }
    if (x.key === 'obenchCnf' && nw && st.players[o].active === src) { log(st, o, `${cname(topCard(st, src))}의 특성`); applyCond(st, nw, 'cnf'); }
    if (x.key === 'obenchCnt2') { old.dmg += 20; log(st, o, `${cname(topCard(st, src))}의 특성: ${cname(topCard(st, old))}에게 데미지 카운터 2개`); }
  }
}
 /* 축제 장단: 축제회장이 있으면 기술을 2번 */
function twiceReady(st, p) {
  const A = st.players[p].active; if (!A || !st.flags.attacked || (st.flags.atkN || 0) >= 2 || st.flags.atkSid !== A.sid) return false;
  if (!st.stadium || card(st, st.stadium.iid).n !== 'Festival Grounds') return false;
  return abPass(st, A).some(x => x.key === 'twice');
}
function canAttackAgain(st, p) { return twiceReady(st, p) && !st.fx && !!st.players[1 - p].active && !st.players[p].pend && !st.players[1 - p].pend; }
const USELESS = '지금은 이 카드의 효과로 할 수 있는 것이 없어서 사용할 수 없어요.';
function apply(st0, actor, a) {
  const st = JSON.parse(JSON.stringify(st0));
  const F = !!a.force;
  const fail = (m, canForce = true) => ({ err: josa(m), force: canForce });
  const mine = p => actor === null || actor === undefined || actor === p;
  const P = p => st.players[p];
  const turnOK = p => st.phase === 'setup' || (st.phase === 'play' && st.cur === p);
  const FREE = ['answer', 'chat', 'coin', 'concede', 'note', 'cancelFx', 'trig', 'revealHand'];
  if (st.prompt && !FREE.includes(a.type)) return fail('먼저 진행 중인 효과의 선택을 끝내 주세요.', false);

  switch (a.type) {
    case 'answer': {
      const pr = st.prompt; if (!pr || pr.id !== a.id) return fail('이미 처리된 선택이에요.', false);
      if (!mine(pr.p)) return fail('상대가 선택할 차례예요.', false);
      if (pr.kind === 'trig') return fail('잘못된 응답', false);
      const ctx = st.fx; if (!ctx) { st.prompt = null; break; }
      let v = a.v;
      if (pr.kind === 'cards' || pr.kind === 'slots') { if (!Array.isArray(v)) return fail('잘못된 선택', false); const allowed = pr.kind === 'cards' ? pr.sel : pr.options; v = v.filter(x => allowed.includes(x)); if (v.length < pr.min || v.length > pr.max) return fail(`${pr.min === pr.max ? pr.max : `${pr.min}~${pr.max}`}개를 골라 주세요.`, false); }
      ctx.ans[pr.key] = v;
      if (pr.kind === 'cards' && pr.order && a.order) ctx.ans[pr.key.replace(/:get$/, ':order')] = a.order;
      st.prompt = null; runFx(st);
      break;
    }
    case 'cancelFx': {
      if (!st.prompt) break;
      if (!mine(st.prompt.p)) return fail('권한 없음', false);
      const ctx = st.fx;
      if (ctx && ctx.snap) {
        if (ctx.flipped) return fail('동전을 던진 뒤에는 취소할 수 없어요. 효과를 끝까지 진행해 주세요.', false);
        const back = JSON.parse(ctx.snap); back.log = st.log; if (back.prompt && back.prompt.kind === 'trig') { back.prompt = null; back.fx = null; } back.pseq = st.pseq; back.seq = Math.max(back.seq || 0, st.seq || 0);
        if (ctx.looked) { const q = st.prompt.p === undefined ? ctx.p : ctx.p; shuffle(back.players[q].deck); }
        log(back, ctx.p, `↩ ${ctx.title || '효과'} 사용을 취소했어요${ctx.kind === 'tr' ? ' (카드는 패로 돌아갑니다)' : ''}${ctx.looked ? ' · 덱을 섞었어요' : ''}`, 'warn');
        return { st: back };
      }
      st.prompt = null; st.fx = null;
      log(st, ctx ? ctx.p : -1, '효과 처리를 중단했어요 (남은 부분은 직접 처리)', 'warn');
      if (ctx && ctx.kind === 'atk' && ctx.phase === 'pre') { attackDamage(st, ctx); }
      checkKO(st); st.koByAtk = null; break;
    }
    case 'trig': {
      const pr = st.prompt; if (!pr || pr.kind !== 'trig') return fail('없는 선택', false);
      if (!mine(pr.p)) return fail('권한 없음', false);
      st.prompt = null;
      if (a.yes) { const s = slotOf(st, pr.sid); if (!s) break; const ab = topCard(st, s).ab[pr.idx]; useAbility(st, pr.p, s, pr.idx, ab, true); }
      break;
    }
    case 'chooseFirst': {
      if (st.phase !== 'toss') return fail('이미 시작됨', false);
      if (!mine(st.tossWinner)) return fail('동전 던지기에서 이긴 쪽이 선택합니다.', false);
      st.first = a.first; log(st, -1, `${P(a.first).name} 선공으로 결정`, 'sys');
      for (let p = 0; p < 2; p++) {
        const Q = P(p);
        for (let k = 0; k < 30; k++) {
          draw(st, p, 7, true);
          if (Q.hand.some(i => isBasicPk(card(st, i)) && card(st, i).s === 'P')) break;
          Q.mull++; log(st, p, `${Q.name}: 기본 포켓몬이 없어 멀리건 [${Q.hand.map(i => cname(card(st, i))).join(', ')}]`, 'warn');
          Q.deck.push(...Q.hand.splice(0)); shuffle(Q.deck);
        }
      }
      P(0).bonus = P(1).mull; P(1).bonus = P(0).mull;
      for (let p = 0; p < 2; p++) if (P(p).bonus) log(st, p, `${P(p).name}: 상대 멀리건 ${P(p).bonus}회 → 원하면 최대 ${P(p).bonus}장 추가 드로우 가능`, 'sys');
      st.phase = 'setup'; log(st, -1, '준비: 패에서 기본 포켓몬을 배틀필드에 1장, 벤치에 원하는 만큼 놓고 [준비 완료]를 누르세요.', 'sys');
      break;
    }
    case 'bonusDraw': { const p = a.p; if (!mine(p)) return fail('권한 없음', false); if (P(p).bonus <= 0 && !F) return fail('추가 드로우 가능 횟수가 없습니다.'); P(p).bonus = Math.max(0, P(p).bonus - 1); draw(st, p, 1); break; }
    case 'ready': {
      const p = a.p; if (!mine(p)) return fail('권한 없음', false);
      if (!P(p).active) return fail('배틀필드에 기본 포켓몬을 1장 놓아야 합니다.', false);
      P(p).ready = true; P(p).bonus = 0; log(st, p, `${P(p).name} 준비 완료`, 'sys');
      if (P(0).ready && P(1).ready) { for (let q = 0; q < 2; q++) P(q).prizes = P(q).deck.splice(0, 6); st.phase = 'play'; log(st, -1, '양쪽 프라이즈 6장 배치, 포켓몬 공개! 게임 시작', 'sys'); startTurn(st, st.first); }
      break;
    }
    case 'toActive': case 'toBench': {
      const c = card(st, a.iid), p = ownerOf(a.iid); if (!mine(p)) return fail('내 카드가 아닙니다.', false);
      const L = locate(st, a.iid); if (!L || L.z === 'slot') return fail('필드로 낼 수 없는 위치입니다.', false);
      if (!F) {
        if (!(isBasicPk(c) && c.s === 'P')) return fail('기본 포켓몬만 바로 낼 수 있습니다.');
        if (st.phase === 'play' && !turnOK(p)) return fail('내 차례가 아닙니다.');
        if (st.phase === 'setup' && P(p).ready) return fail('이미 준비 완료했습니다.');
        if (st.phase === 'play' && L.z === 'hand' && abHandLock(st, p, c)) return fail('상대 배틀 포켓몬의 특성으로 특성을 가진 포켓몬을 패에서 낼 수 없어요.');
      }
      let ns;
      if (a.type === 'toActive') { if (P(p).active) return fail('배틀필드에 이미 포켓몬이 있습니다.', false); detach(st, a.iid); ns = P(p).active = newSlot(st, a.iid); }
      else { if (P(p).bench.length >= benchMaxOf(st, p) && !F) return fail(`벤치가 가득 찼습니다 (최대 ${benchMaxOf(st, p)}).`); detach(st, a.iid); ns = newSlot(st, a.iid); P(p).bench.push(ns); }
      if (st.phase === 'play') { log(st, p, `${cname(c)}을(를) ${a.type === 'toActive' ? '배틀필드' : '벤치'}에 냄`); riskyCheck(st, p, ns); checkKO(st); if (L.z === 'hand' && st.phase === 'play') afterBench(st, p, ns); }
      break;
    }
    case 'evolve': {
      const c = card(st, a.iid), p = ownerOf(a.iid), f = findSlot(st, a.sid);
      if (!f || !mine(p) || f.p !== p) return fail('대상이 올바르지 않습니다.', false);
      const top = topCard(st, f.slot);
      const self = fastSelf(st, p, f.slot);
      // 활력의 숲 같은 스타디움: 낸 차례에도 진화 가능 (단, 이상한사탕은 카드 자체 규칙상 이번 차례에 나온 포켓몬에 못 씀)
      const fast = (!a.candy && stadHas(st, /^fastevo:/).some(x => matchCard(st, c, x.key.slice(8), {}) && matchCard(st, top, x.key.slice(8), {}))) || self;
      if (!F) {
        if (!isPk(c)) return fail('포켓몬 카드가 아닙니다.');
        if (st.phase !== 'play' || st.cur !== p) return fail('내 차례에만 진화할 수 있습니다.');
        const first = st.turn === 1 || (st.turn === 2 && p !== st.first);
        if (first && !self) return fail('각 플레이어의 첫 차례에는 진화할 수 없습니다.');
        if (f.slot.played === st.turn && !fast) return fail('이번 차례에 나온 포켓몬은 진화할 수 없습니다.');
        if (f.slot.evo === st.turn && !fast) return fail('이번 차례에 이미 진화한 포켓몬입니다.');
        const eeveeOK = abPass(st, f.slot).some(x => x.key === 'eeveeex') && isEx(c) && c.f === 'Eevee';
        if (a.candy) { if (!isBasicPk(top) || !has(c, 'Stage 2')) return fail('이상한사탕: 기본 포켓몬 → 2진화만 가능합니다.'); }
        else if (c.f !== top.n && !eeveeOK) return fail(`${cname(c)}은(는) ${cname(top)}에서 진화하지 않습니다.`);
        if ((locate(st, a.iid) || {}).z === 'hand') {
          if (P(p).evoLock >= st.turn) return fail('상대 기술의 효과로 이번 차례에는 패에서 진화할 수 없어요.');
          if (abHandLock(st, p, c)) return fail('상대 배틀 포켓몬의 특성으로 특성을 가진 포켓몬을 패에서 낼 수 없어요.');
        }
      }
      if (a.candy) { const candy = P(p).hand.find(i => card(st, i).n === 'Rare Candy'); if (candy) { detach(st, candy); P(p).discard.push(candy); } log(st, p, '이상한사탕 사용'); }
      const fromHand = (locate(st, a.iid) || {}).z === 'hand';
      const keepCnf = f.slot.cond.cnf && stadHas(st, /^keepcnf$/).length;
      detach(st, a.iid); f.slot.pk.push(a.iid); f.slot.evo = st.turn; f.slot.cond = keepCnf ? { cnf: true } : {};
      log(st, p, `${cname(top)} → ${cname(c)} 진화!`);
      if (fromHand && st.phase === 'play' && teamAbPass(st, 1 - p, /^oevoCnt4$/).length) { f.slot.dmg += 40; log(st, 1 - p, `${cname(topCard(st, teamAbPass(st, 1 - p, /^oevoCnt4$/)[0].src))}의 특성: ${cname(c)}에게 데미지 카운터 4개`); checkKO(st); }
      if (fromHand) afterEvolve(st, p, f.slot);
      break;
    }
    case 'attachEnergy': case 'attachTool': {
      const c = card(st, a.iid), p = ownerOf(a.iid), f = findSlot(st, a.sid);
      if (!f || !mine(p)) return fail('대상이 올바르지 않습니다.', false);
      const L = locate(st, a.iid); const fromHand = L && L.z === 'hand';
      if (!F) {
        if (a.type === 'attachEnergy' && !isEnergy(c)) return fail('에너지 카드가 아닙니다.');
        if (a.type === 'attachTool' && !isTool(c)) return fail('포켓몬의 도구가 아닙니다.');
        if (fromHand && st.phase === 'play' && st.cur !== p) return fail('내 차례가 아닙니다.');
        if (fromHand && a.type === 'attachEnergy' && st.flags.energy) return fail('이번 차례에 이미 손에서 에너지를 붙였습니다.');
        const tmax = (topCard(st, f.slot).n.includes('Rotom') && teamAbPass(st, f.p, /^rotom2$/).length) ? 2 : 1;
        if (a.type === 'attachTool' && f.slot.tl.length >= tmax) return fail('이 포켓몬에는 이미 도구가 붙어 있습니다.');
        if (a.type === 'attachTool' && P(p).itemLock >= st.turn) return fail('이번 차례에는 아이템·도구를 사용할 수 없습니다.');
        if (a.type === 'attachTool' && fromHand && oppLock(st, p, 'otoollock')) return fail('상대 배틀 포켓몬의 특성으로 이번 차례에는 포켓몬의 도구를 낼 수 없어요.');
        if (a.type === 'attachTool' && fromHand && has(c, 'ACE SPEC') && oppLock(st, p, 'anyAcelock')) return fail('상대 포켓몬의 특성으로 ACE SPEC 카드를 낼 수 없어요.');
        if (a.type === 'attachEnergy' && fromHand && f.slot.fx.noE >= st.turn) return fail('상대 기술의 효과로 이번 차례에는 이 포켓몬에게 패에서 에너지를 붙일 수 없어요.');
        if (st.phase !== 'play') return fail('게임 시작 후에 붙일 수 있습니다.');
      }
      detach(st, a.iid); f.slot[a.type === 'attachEnergy' ? 'en' : 'tl'].push(a.iid);
      if (fromHand && a.type === 'attachEnergy') st.flags.energy = true;
      log(st, p, `${cname(c)} → ${cname(topCard(st, f.slot))}에 붙임${fromHand ? '' : ' (이동)'}`);
      if (a.type === 'attachEnergy' && c.n === 'Bubbly Water Energy' && slotTypes(st, f.slot).includes('W') && Object.keys(f.slot.cond).length) { f.slot.cond = {}; log(st, p, `${cname(topCard(st, f.slot))}: 특수상태 회복`); }
      let endNow = false;
      if (fromHand && a.type === 'attachEnergy' && st.phase === 'play') {
        const S = f.slot, nmS = cname(topCard(st, S));
        for (const x of teamAbPass(st, 1 - p, /^oattachCnt2$/)) { S.dmg += 20; log(st, 1 - p, `${cname(topCard(st, x.src))}의 특성: ${nmS}에게 데미지 카운터 2개`); }
        if (S.fx.eCnt && S.fx.eCnt.until >= st.turn) { S.dmg += S.fx.eCnt.n * 10; log(st, p, `지난 기술의 효과: ${nmS}에게 데미지 카운터 ${S.fx.eCnt.n}개`); }
        if (S.fx.eEnd >= st.turn) { log(st, p, '지난 기술의 효과: 에너지를 붙였으므로 차례가 끝납니다', 'warn'); endNow = true; }
        if (P(p).active && abPass(st, P(p).active).some(x => x.key === 'attachheal90') && S.dmg > 0) { const b = S.dmg; S.dmg = Math.max(0, S.dmg - 90); log(st, p, `💚 ${nmS}: HP ${b - S.dmg} 회복 (특성)`); }
      }
      if (fromHand && a.type === 'attachEnergy' && !isBasicEnergy(c)) {
        for (const x of passivesOf(fxOfCard(c))) if (x.key.startsWith('onattach')) {
          const fl = x.key.slice(9);
          if (fl === 'bench' ? f.where === 'bench' : (!fl || matchSlot(st, f.slot, fl, {}))) startFx(st, { p, chooser: p, kind: 'en', src: f.slot.sid, fx: x.prog || (fl === 'bench' ? 'swapT' : ''), title: cname(c), cid: st.cards[a.iid], text: koOfCard(c) });
        }
      }
      checkKO(st);
      if (endNow && st.phase === 'play' && !st.fx) endTurnNow(st);
      break;
    }
    case 'trainer': {
      const c = card(st, a.iid), p = ownerOf(a.iid); if (!mine(p)) return fail('내 카드가 아닙니다.', false);
      const fx = fxOfCard(c); const prog = parseProg(fx);
      const first = prog.steps.some(s => s.op === 'firstok');
      if (!F) {
        if (c.s !== 'T') return fail('트레이너스 카드가 아닙니다.');
        if (st.phase !== 'play' || st.cur !== p) return fail('내 차례에만 사용할 수 있습니다.');
        if (isSupporter(c) && st.flags.supporter) return fail('서포트는 차례마다 1장만 사용할 수 있습니다.');
        if (isSupporter(c) && st.turn === 1 && !first) return fail('선공 플레이어는 첫 차례에 서포트를 사용할 수 없습니다.');
        if (isItem(c) && P(p).itemLock >= st.turn) return fail('상대 효과로 이번 차례에는 아이템을 사용할 수 없습니다.');
        if (isItem(c) && (oppLock(st, p, 'oitemlock') || oppLock(st, p, 'otoollock'))) return fail('상대 배틀 포켓몬의 특성으로 이번 차례에는 아이템을 사용할 수 없어요.');
        if (isSupporter(c) && P(p).supLock >= st.turn) return fail('상대 기술의 효과로 이번 차례에는 서포트를 사용할 수 없어요.');
        if (has(c, 'ACE SPEC') && oppLock(st, p, 'anyAcelock')) return fail('상대 포켓몬의 특성으로 ACE SPEC 카드를 낼 수 없어요.');
        if (isStadium(c) && (P(p).stadLock >= st.turn || oppLock(st, p, 'ostadlock'))) return fail('상대의 효과로 이번 차례에는 스타디움을 낼 수 없어요.');
        const r = reqsFail(st, p, fx, null, a.iid); if (r) return fail(r);
        if (!isStadium(c) && !isFossil(c) && !prog.manual && !prog.note && !a.dry && !fxUseful(st0, a, a.iid)) return fail(USELESS);
      }
      if (isStadium(c)) return apply(st0, actor, Object.assign({}, a, { type: 'stadium' }));
      if (isFossil(c)) { if (P(p).bench.length >= benchMaxOf(st, p) && !F) return fail('벤치가 가득 찼습니다.'); detach(st, a.iid); const ns = newSlot(st, a.iid); if (!P(p).active) P(p).active = ns; else P(p).bench.push(ns); log(st, p, `${cname(c)}을(를) 포켓몬으로 냄`); break; }
      if (P(p).trCoin >= st.turn && !a.dry) {
        const h = flip(); log(st, p, `🪙 트레이너스 사용 동전: ${h ? '앞면 — 사용 가능' : '뒷면 — 효과 없이 트래시'}`, 'coin', { r: h ? 'H' : 'T' });
        if (!h) { detach(st, a.iid); P(p).discard.push(a.iid); if (isSupporter(c)) st.flags.supporter = true; break; }
      }
      detach(st, a.iid); P(p).discard.push(a.iid);
      if (isSupporter(c)) { st.flags.supporter = true; st.flags.supName = c.n; st.flags.supCid = st.cards[a.iid]; }
      log(st, p, `${isSupporter(c) ? '서포트' : '아이템'} 사용: ${cname(c)}`, 'play', { cid: st.cards[a.iid] });
      startFx(st, { p, chooser: p, kind: 'tr', fx, title: cname(c), cid: st.cards[a.iid], text: koOfCard(c), self: a.iid });
      break;
    }
    case 'stadium': {
      const c = card(st, a.iid), p = ownerOf(a.iid); if (!mine(p)) return fail('내 카드가 아닙니다.', false);
      if (!F) {
        if (!isStadium(c)) return fail('스타디움 카드가 아닙니다.');
        if (st.phase !== 'play' || st.cur !== p) return fail('내 차례에만 사용할 수 있습니다.');
        if (st.flags.stadium) return fail('스타디움은 차례마다 1장만 낼 수 있습니다.');
        if (P(p).stadLock >= st.turn || oppLock(st, p, 'ostadlock')) return fail('상대의 효과로 이번 차례에는 스타디움을 낼 수 없어요.');
        if (st.stadium && card(st, st.stadium.iid).n === c.n) return fail('같은 이름의 스타디움이 이미 나와 있습니다.');
      }
      if (st.stadium) { const o = st.stadium.iid; P(ownerOf(o)).discard.push(o); }
      detach(st, a.iid); st.stadium = { iid: a.iid }; st.flags.stadium = true;
      log(st, p, `스타디움: ${cname(c)}`, 'play', { cid: st.cards[a.iid] });
      break;
    }
    case 'stadiumUse': {
      const p = a.p; if (!mine(p)) return fail('권한 없음', false); if (!st.stadium) return fail('스타디움이 없어요', false);
      const c = card(st, st.stadium.iid); const fx = fxOfCard(c); const prog = parseProg(fx);
      if (!F) { if (st.phase !== 'play' || st.cur !== p) return fail('내 차례에만 사용할 수 있습니다.'); if (st.flags['stad' + p]) return fail('이번 차례에 이미 스타디움 효과를 사용했습니다.'); const r = reqsFail(st, p, fx, null); if (r) return fail(r); if (!prog.manual && !a.dry && prog.steps.length && !fxUseful(st0, a, null)) return fail('지금은 스타디움 효과로 할 수 있는 것이 없어서 사용할 수 없어요.'); }
      st.flags['stad' + p] = true; log(st, p, `스타디움 효과 사용: ${cname(c)}`, 'play', { cid: st.cards[st.stadium.iid] });
      if (prog.trig === 'once') startFx(st, { p, chooser: p, kind: 'stad', fx: prog.steps.length ? fx : 'M', title: cname(c), cid: st.cards[st.stadium.iid], text: koOfCard(c) });
      if (prog.steps.some(s => s.op === 'endturn')) {} // endturn은 startFx 내부에서 처리
      break;
    }
    case 'retreat': {
      const p = a.p; if (!mine(p)) return fail('권한 없음', false);
      const A = P(p).active, f = findSlot(st, a.sid);
      if (!A || !f || f.where !== 'bench' || f.p !== p) return fail('교체할 벤치 포켓몬을 고르세요.', false);
      if (!F) {
        if (st.phase !== 'play' || st.cur !== p) return fail('내 차례에만 후퇴할 수 있습니다.');
        if (st.flags.retreat) return fail('후퇴는 차례마다 1번만 할 수 있습니다.');
        if (A.cond.slp || A.cond.par) return fail('잠듦/마비 상태에서는 후퇴할 수 없습니다.');
        if (A.fx.nr >= st.turn) return fail('효과로 이번 차례에는 후퇴할 수 없습니다.');
        if (A.cond.psn && P(p).psnNoRet >= st.turn) return fail('상대 효과로 이번 차례에는 독 상태인 포켓몬이 후퇴할 수 없어요.');
        const rc = retreatCost(st, A); if ((a.discard || []).length < rc) return fail(`후퇴 비용이 부족합니다 (에너지 ${rc}개 필요).`);
      }
      if (!a.dry && allSlots(st, 1 - p).some(b => rawAbKeys(st, b).includes('goodra') && abilityActive(st, b))) {
        const h = flip(); log(st, p, `🪙 상대 특성 — 후퇴 동전: ${h ? '앞면, 후퇴 진행' : '뒷면, 에너지를 트래시하지 않고 후퇴 실패'}`, 'coin', { r: h ? 'H' : 'T' });
        if (!h) { st.flags.retreat = true; break; }
      }
      for (const e of a.discard || []) { detach(st, e); P(ownerOf(e)).discard.push(e); }
      A.cond = {}; if (A.fx.la && A.fx.la.leave) delete A.fx.la;
      P(p).bench.splice(f.idx, 1, A); P(p).active = f.slot; f.slot.moved = st.turn; st.flags.retreat = true;
      log(st, p, `${cname(topCard(st, A))} 후퇴 → ${cname(topCard(st, f.slot))} 배틀필드로`);
      onToBench(st, p, A, f.slot); checkKO(st);
      break;
    }
    case 'swap': {
      const f = findSlot(st, a.sid); if (!f || f.where !== 'bench') return fail('벤치 포켓몬이 아닙니다.', false);
      if (!mine(f.p)) return fail('권한 없음', false);
      swapIn(st, f.p, f.slot); break;
    }
    case 'attack': {
      const p = a.p; if (!mine(p)) return fail('권한 없음', false);
      const A = P(p).active; if (!A) return fail('배틀 포켓몬이 없습니다.', false);
      let srcCard = topCard(st, A);
      if (a.from) {
        const fs = slotOf(st, a.from);
        if (!fs || !P(p).bench.includes(fs) || !abPass(st, A).some(x => x.key === 'copybench')) return fail('벤치 포켓몬의 기술은 그 기술을 쓸 수 있게 하는 특성이 있을 때만 쓸 수 있어요.', false);
        srcCard = topCard(st, fs);
        if (/copyatk|millcopy/.test(fxOfAtk((srcCard.at || [])[a.idx] || ['', '', '']))) return fail('이 기술은 빌려 쓸 수 없어요.');
      }
      const atk = (srcCard.at || [])[a.idx]; if (!atk) return fail('기술이 없습니다.', false);
      const fx = fxOfAtk(atk); const prog = parseProg(fx);
      if (!F) {
        if (st.phase !== 'play' || st.cur !== p) return fail('내 차례에만 공격할 수 있습니다.');
        if (st.flags.attacked && !canAttackAgain(st, p)) return fail(twiceReady(st, p) && !P(1 - p).active ? '상대가 새 배틀 포켓몬을 낸 뒤에 다시 공격할 수 있어요.' : twiceReady(st, p) && P(p).pend > 0 ? '프라이즈를 먼저 가져간 뒤 다시 공격할 수 있어요.' : '이번 차례에 이미 공격했습니다.');
        const firstOk = prog.steps.some(s => s.op === 'firstok') || abPass(st, A).some(x => x.key === 'firstatk');
        if (st.turn === 1 && !firstOk) return fail('선공 플레이어는 첫 차례에 공격할 수 없습니다.');
        if (A.cond.slp || A.cond.par) return fail('잠듦/마비 상태에서는 공격할 수 없습니다.');
        if (A.fx.na >= st.turn) return fail('효과로 이번 차례에는 기술을 사용할 수 없습니다.');
        if (P(p).lockAll >= st.turn) return fail('효과로 이번 차례에는 포켓몬이 기술을 사용할 수 없습니다.');
        if (A.fx.la && A.fx.la.until >= st.turn && A.fx.la.name === atk[0]) return fail(`효과로 「${atkName(atk)}」은(는) 지금 사용할 수 없습니다.`);
        for (const x of abPass(st, A)) if (x.key === 'pnoatk' && evalCond(st, { p, src: A.sid, vars: {} }, x.prog)) return fail('특성의 조건을 만족하지 않아 기술을 사용할 수 없어요.');
        if (P(p).lowE >= st.turn && countEnergy(st, A) <= 2) return fail('상대 기술의 효과로 에너지가 2개 이하인 포켓몬은 기술을 사용할 수 없어요.');
        if (!canPay(st, A, atk[1], atk)) return fail(`에너지가 부족합니다 (필요: ${atk[1].split('').map(x => TYPE_KO[x]).join(' ') || '없음'}).`);
        const r = reqsFail(st, p, fx, A.sid); if (r) return fail(r);
      }
      if (st.flags.attacked) log(st, p, `🎉 ${cname(topCard(st, A))}: 특성 「축제 장단」 — 두 번째 공격!`, 'sys');
      st.flags.attacked = true; st.flags.atkN = (st.flags.atkN || 0) + 1; st.flags.atkSid = A.sid; st.koByAtk = { p, sid: A.sid };
      log(st, p, `⚔ ${cname(topCard(st, A))}의 [${atkName(atk)}]${a.from && slotOf(st, a.from) ? ` (벤치 ${cname(topCard(st, slotOf(st, a.from)))}의 기술)` : ''}`, 'atk', { cid: a.from && slotOf(st, a.from) ? st.cards[slotOf(st, a.from).pk.slice(-1)[0]] : st.cards[A.pk[A.pk.length - 1]], ai: a.idx, from: a.from || null });
      if (A.cond.cnf) {
        const h = flip(); log(st, p, `😵 혼란 — 동전 ${h ? '앞면, 공격 가능' : '뒷면, 공격 실패 + 자신에게 데미지 30'}`, 'coin', { r: h ? 'H' : 'T' });
        if (!h) { A.dmg += (A.cond.cnfX || 3) * 10; st.koByAtk = null; checkKO(st); break; }
      }
      if (A.fx.ac && A.fx.ac.until >= st.turn) {
        let r = ''; for (let i = 0; i < A.fx.ac.n; i++) r += flip() ? 'H' : 'T';
        log(st, p, `🪙 지난 기술의 효과 — 동전 ${r.split('').map(x => x === 'H' ? '앞' : '뒤').join(' ')}${r.includes('T') ? ': 기술이 실패했다' : ''}`, 'coin', { r });
        if (r.includes('T')) { st.koByAtk = null; break; }
      }
      const base = parseInt(atk[2]) || 0;
      if (prog.manual) {
        const ctx = newCtx(st, { p, chooser: p, kind: 'atk', src: A.sid, atkEn: atk[0], title: atkName(atk), text: koOfAtk(atk), cid: srcCard.i, manual: true });
        ctx.dmg = a.dmg !== undefined ? a.dmg : base; ctx.nowr = a.wr === false;
        attackDamage(st, ctx); finishFx(st, ctx); st.koByAtk = null; break;
      }
      startFx(st, { p, chooser: p, kind: 'atk', src: A.sid, fx, atkEn: atk[0], title: atkName(atk), text: koOfAtk(atk), cid: srcCard.i, dmg: base, base });
      break;
    }
    case 'ability': {
      const f = findSlot(st, a.sid); if (!f) return fail('대상 없음', false); if (!mine(f.p)) return fail('권한 없음', false);
      const c = topCard(st, f.slot), ab = c.ab && c.ab[a.idx]; if (!ab) return fail('특성이 없습니다.', false);
      const prog = parseProg(fxOfAb(ab));
      if (!F) {
        if (st.phase !== 'play' || st.cur !== f.p) return fail('내 차례에만 특성을 사용할 수 있습니다.');
        if (!abilityActive(st, f.slot)) return fail('지금은 특성이 없어진 상태예요 (상대 포켓몬의 특성·스타디움 등의 효과).');
        if (prog.trig === 'evo' || prog.trig === 'bench') return fail('이 특성은 패에서 내어 진화/벤치에 냈을 때만 사용할 수 있어요.');
        if (prog.trig === 'once' && f.slot.abUsed === st.turn + ':' + a.idx) return fail('이 특성은 이번 차례에 이미 사용했습니다.');
        if (prog.global && st.flags['ab:' + ab[0]]) return fail('같은 이름의 특성은 차례마다 1번만 사용할 수 있습니다.');
        if (!prog.trig && !prog.manual && !prog.steps.length) return fail('자동으로 적용되는 특성이에요. 따로 사용할 필요가 없어요.', true);
        const r = reqsFail(st, f.p, fxOfAb(ab), f.slot.sid); if (r) return fail(r);
        if (!prog.manual && !prog.note && !a.dry && prog.steps.length && !fxUseful(st0, a, null)) return fail('지금은 이 특성으로 할 수 있는 것이 없어서 사용할 수 없어요.');
      }
      useAbility(st, f.p, f.slot, a.idx, ab, false);
      break;
    }
    case 'abilityHand': {
      const c = card(st, a.iid), p = ownerOf(a.iid); if (!mine(p)) return fail('권한 없음', false);
      const ab = (c.ab || [])[a.idx]; const fx = fxOfAb(ab);
      if (!F) { if (st.phase !== 'play' || st.cur !== p) return fail('내 차례에만 사용할 수 있습니다.'); const r = reqsFail(st, p, fx, null); if (r) return fail(r); if (P(p).bench.length >= benchMaxOf(st, p)) return fail('벤치가 가득 찼습니다.'); }
      detach(st, a.iid); const ns = newSlot(st, a.iid); P(p).bench.push(ns); log(st, p, `✨ 특성 「${abName(ab)}」: ${cname(c)}을(를) 벤치에 냄`);
      break;
    }
    case 'endTurn': {
      if (st.phase !== 'play') return fail('게임 중이 아닙니다.', false);
      if (!mine(st.cur)) return fail('내 차례가 아닙니다.', false);
      if (!F) {
        const pp = [0, 1].find(p => P(p).pend > 0); if (pp !== undefined) return fail(`${P(pp).name}이(가) 프라이즈를 먼저 가져가야 합니다.`);
        const np = [0, 1].find(p => !P(p).active && P(p).bench.length); if (np !== undefined) return fail(`${P(np).name}이(가) 배틀필드에 새 포켓몬을 내야 합니다.`);
      }
      endTurnNow(st); break;
    }
    case 'takePrize': {
      const p = a.p; if (!mine(p)) return fail('권한 없음', false);
      const Q = P(p); const iid = Q.prizes[a.idx]; if (!iid) return fail('프라이즈 없음', false);
      if (Q.pend <= 0 && !F) return fail('지금은 가져갈 프라이즈가 없어요. (효과로 가져가야 한다면 프라이즈 카드 메뉴에서 패로 옮기세요)', false);
      Q.prizes.splice(a.idx, 1); Q.hand.push(iid); Q.pend = Math.max(0, Q.pend - 1);
      Q.lastTaken = Q.lastTaken && Q.lastTaken.turn === st.turn ? { turn: st.turn, n: Q.lastTaken.n + 1 } : { turn: st.turn, n: 1 };
      log(st, p, `${Q.name}: 프라이즈 1장 획득 (남은 ${Q.prizes.length}장)`);
      if (Q.prizes.length === 0 && st.phase === 'play') win(st, p, '프라이즈를 모두 가져감');
      break;
    }
    case 'promote': {
      const f = findSlot(st, a.sid); if (!f || f.where !== 'bench' || !mine(f.p)) return fail('벤치 포켓몬을 고르세요.', false);
      if (P(f.p).active) return fail('배틀필드에 이미 포켓몬이 있습니다.', false);
      P(f.p).bench.splice(f.idx, 1); P(f.p).active = f.slot; f.slot.moved = st.turn;
      log(st, f.p, `${cname(topCard(st, f.slot))}을(를) 배틀필드로`); break;
    }
    case 'move': {
      const p = ownerOf(a.iid); if (!mine(p)) return fail('내 카드만 옮길 수 있습니다.', false);
      const c = card(st, a.iid); const L = detach(st, a.iid); if (!L) return fail('카드를 찾을 수 없습니다.', false);
      const Q = P(p), to = a.to;
      if (to === 'hand') Q.hand.push(a.iid); else if (to === 'deckTop') Q.deck.unshift(a.iid); else if (to === 'deckBottom') Q.deck.push(a.iid);
      else if (to === 'deckShuffle') { Q.deck.push(a.iid); shuffle(Q.deck); } else if (to === 'discard') Q.discard.push(a.iid); else if (to === 'lost') Q.lost.push(a.iid); else if (to === 'prize') Q.prizes.push(a.iid);
      const ZK = { hand: '패', deck: '덱', discard: '트래시', lost: '로스트존', prizes: '프라이즈', slot: '필드', stadium: '스타디움' };
      const TK = { hand: '패', deckTop: '덱 위', deckBottom: '덱 아래', deckShuffle: '덱(섞음)', discard: '트래시', lost: '로스트존', prize: '프라이즈' };
      const hidden = (L.z === 'deck' || L.z === 'prizes' || L.z === 'hand') && (to === 'hand' || to.startsWith('deck') || to === 'prize');
      log(st, p, `${hidden ? '카드 1장' : cname(c)}: ${ZK[L.z] || L.z} → ${TK[to] || to}`);
      checkKO(st); break;
    }
    case 'slotTo': {
      const f = findSlot(st, a.sid); if (!f || !mine(f.p)) return fail('권한 없음', false);
      const nm = cname(topCard(st, f.slot)); const all = slotCards(f.slot); removeSlot(st, a.sid);
      for (const c of all) { const Q = P(ownerOf(c)); if (a.to === 'hand') Q.hand.push(c); else if (a.to === 'deckBottom') Q.deck.push(c); else if (a.to === 'deckShuffle') Q.deck.push(c); else Q.discard.push(c); }
      if (a.to === 'deckShuffle') shuffle(P(f.p).deck);
      log(st, f.p, `${nm}과(와) 붙은 카드 → ${{ hand: '패', deckBottom: '덱 아래', deckShuffle: '덱(섞음)', discard: '트래시' }[a.to]}`);
      checkKO(st); break;
    }
    case 'devolve': { const f = findSlot(st, a.sid); if (!f || !mine(f.p)) return fail('권한 없음', false); if (f.slot.pk.length < 2) return fail('진화하지 않은 포켓몬입니다.', false); const top = f.slot.pk.pop(); P(f.p).hand.push(top); f.slot.cond = {}; log(st, f.p, `${cname(card(st, top))} 퇴화 → 패로`); break; }
    case 'dmg': { const f = findSlot(st, a.sid); if (!f) return fail('대상 없음', false); const before = f.slot.dmg; f.slot.dmg = Math.max(0, a.set !== undefined ? a.set : f.slot.dmg + a.d); log(st, f.p, `${cname(topCard(st, f.slot))}: 데미지 ${before} → ${f.slot.dmg}`, 'adj'); checkKO(st); break; }
    case 'hpMod': { const f = findSlot(st, a.sid); if (!f) return fail('대상 없음', false); f.slot.hpMod = a.v | 0; log(st, f.p, `${cname(topCard(st, f.slot))}: 최대 HP 보정 ${a.v >= 0 ? '+' : ''}${a.v}`, 'adj'); checkKO(st); break; }
    case 'cond': {
      const f = findSlot(st, a.sid); if (!f) return fail('대상 없음', false); const C = f.slot.cond;
      if (a.k === 'clear') { f.slot.cond = {}; log(st, f.p, `${cname(topCard(st, f.slot))}: 특수상태 모두 회복`, 'adj'); break; }
      if (a.on) { if (['slp', 'par', 'cnf'].includes(a.k)) { delete C.slp; delete C.par; delete C.cnf; } C[a.k] = a.k === 'par' ? st.turn : true; } else { delete C[a.k]; if (a.k === 'psn') delete C.psnX; }
      log(st, f.p, `${cname(topCard(st, f.slot))}: ${COND_KO[a.k]} ${a.on ? '부여' : '해제'}`, 'adj'); break;
    }
    case 'shuffle': { if (!mine(a.p)) return fail('권한 없음', false); shuffle(P(a.p).deck); log(st, a.p, `${P(a.p).name}: 덱 섞기`); break; }
    case 'draw': { if (!mine(a.p)) return fail('권한 없음', false); draw(st, a.p, a.n || 1); break; }
    case 'handTo': {
      if (!mine(a.p)) return fail('권한 없음', false);
      const Q = P(a.p), h = Q.hand.splice(0);
      if (a.to === 'discard') Q.discard.push(...h); else if (a.to === 'deckBottom') { shuffle(h); Q.deck.push(...h); } else { Q.deck.push(...h); shuffle(Q.deck); }
      log(st, a.p, `${Q.name}: 패 ${h.length}장 → ${{ discard: '트래시', deckBottom: '덱 아래', deckShuffle: '덱에 섞음' }[a.to]}`);
      if (a.n) draw(st, a.p, a.n); break;
    }
    case 'benchMax': { if (!mine(a.p)) return fail('권한 없음', false); P(a.p).benchMax = a.n; log(st, a.p, `${P(a.p).name}: 벤치 최대 ${a.n}마리`, 'adj'); break; }
    case 'coin': { const n = a.n || 1, r = []; for (let i = 0; i < n; i++) r.push(flip() ? 'H' : 'T'); const h = r.filter(x => x === 'H').length; log(st, a.p, `🪙 ${st.players[a.p].name}: 동전 ${n}번 → ${r.map(x => x === 'H' ? '앞' : '뒤').join(' ')} (앞면 ${h})`, 'coin', { r: r.join('') }); break; }
    case 'reveal': { const p = ownerOf(a.iid); if (!mine(p)) return fail('권한 없음', false); log(st, p, `👁 ${P(p).name} 공개: ${cname(card(st, a.iid))}`, 'reveal', { cid: st.cards[a.iid] }); break; }
    case 'revealHand': { if (!mine(a.p)) return fail('권한 없음', false); P(a.p).showHand = !!a.on; log(st, a.p, `${P(a.p).name}: 패 ${a.on ? '공개' : '비공개'}`, 'adj'); break; }
    case 'concede': { if (!mine(a.p)) return fail('권한 없음', false); win(st, 1 - a.p, `${P(a.p).name} 기권`); break; }
    case 'chat': { log(st, a.p, a.text.slice(0, 200), 'chat'); break; }
    case 'note': { log(st, a.p, a.text.slice(0, 200), 'adj'); break; }
    default: return fail('알 수 없는 동작: ' + a.type, false);
  }
  if (st.fx && !st.fx.snap && st.prompt && ['trainer', 'ability', 'stadiumUse', 'trig'].includes(a.type) && !a.dry) { const s0 = JSON.parse(JSON.stringify(st0)); s0.log = []; st.fx.snap = JSON.stringify(s0); }
  flushTrig(st);
  return { st };
}
function useAbility(st, p, slot, idx, ab, fromTrig) {
  const prog = parseProg(fxOfAb(ab));
  slot.abUsed = st.turn + ':' + idx; if (prog.global) st.flags['ab:' + ab[0]] = true;
  log(st, p, `✨ 특성 사용: ${cname(topCard(st, slot))}의 「${abName(ab)}」`, 'play', { cid: st.cards[slot.pk[slot.pk.length - 1]], abi: idx });
  startFx(st, { p, chooser: p, kind: 'ab', src: slot.sid, fx: prog.manual ? 'M' : fxOfAb(ab), title: abName(ab), text: koOfAb(ab), cid: topCard(st, slot).i });
}

if (typeof module !== 'undefined') module.exports = { josa, initDB, DB, newGame, apply, card, cname, canPay, topCard, maxHp, findSlot, locate, isBasicPk, parseProg, fxOfAtk, fxOfAb, fxOfCard, retreatCost, canAttackAgain, TXref: () => TX };
