/* ===== AI 상대 =====
   레벨: 1 초급 · 2 중급 · 3 상급 · 4 최상급
   aiAction(st, p, lvl) → 지금 AI가 할 행동 1개 (없으면 null)
   - 초급: 규칙만 지키며 대체로 무작위로 둔다.
   - 중급: 덱 운영 계획(AI_PLANS·덱 분석) + 이득 계산으로 둔다. 서치·드로우는 써 봤을 때 패/필드가 좋아지는지,
           공격 준비(게스트·교체·에너지·데미지 특성)는 이번 공격 결과(프라이즈·데미지)가 좋아지는지 엔진으로 직접 시뮬레이션해 고른다.
   - 상급: 후보 행동을 하나씩 시뮬레이션하고, 남은 차례를 중급 방식으로 끝까지 진행해 본 뒤 국면을 평가해 고른다.
   - 최상급: 상급 + 숨은 정보(덱 순서·프라이즈·상대 패)를 여러 번 무작위로 가정해 평균을 내고,
            상위 후보를 다시 검증하며, 효과 선택도 시뮬레이션으로 고른다.
   AI는 상대의 패·덱 순서·자신의 프라이즈를 보지 않는다(시뮬레이션 때 무작위로 섞어서 가정). */
const AI_LEVELS = { 1: '초급', 2: '중급', 3: '상급', 4: '최상급' };
const AI = { cache: {}, est: {}, prof: {} };

function aiRand(n) { return Math.floor(Math.random() * n); }
function aiPick(arr) { return arr[aiRand(arr.length)]; }
function aiShuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = aiRand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function aiTry(st, p, a) { const r = apply(st, p, a); return r.err ? null : r.st; }
const aiOps = fx => (fx || '').split(/[;=|,]/).map(s => s.trim().replace(/^\?[^:]*:/, '').replace(/^@\S+\s*/, '').split(/\s+/)[0]).filter(Boolean);

/* ---------- 카드·필드 분석 ---------- */
function aiTopType(st, s) { return (topCard(st, s).t || 'C'); }
function aiEnergyTypes(st, s) { // 붙은 에너지가 주는 타입(대략)
  const out = [];
  for (const e of s.en) { const c = card(st, e); if (isBasicEnergy(c)) out.push(c.t || 'C'); else out.push('*'); }
  return out;
}
// 공격에 부족한 에너지 개수(대략, 타입 고려)
function aiDeficit(st, s, cost, extra) {
  if (canPay(st, s, cost) && !extra) return 0;
  const have = aiEnergyTypes(st, s).concat(extra ? [extra] : []);
  const need = cost.split('');
  let miss = 0; const pool = have.slice();
  for (const t of need.filter(x => x !== 'C')) { const i = pool.findIndex(x => x === t || x === '*'); if (i >= 0) pool.splice(i, 1); else miss++; }
  const c = need.filter(x => x === 'C').length; miss += Math.max(0, c - pool.length);
  return miss;
}
function aiAtkBase(atk) { return parseInt(atk[2]) || 0; }
// 예상 데미지: 약점/저항 반영. 효과 대미지(plus 등)는 기본값만 셈.
function aiCopyPool(st, att, fx) {
  const m = fx.match(/copyatk (\S+)/); if (!m) return null;
  const spec = m[1], q = sideOf(st, att.sid), O = st.players[1 - q], P = st.players[q];
  const f = (spec.match(/\[(.+)\]/) || [])[1];
  let pool = spec.startsWith('D') ? (O.active ? [O.active] : []) : spec.startsWith('MB') ? P.bench.slice() : spec.startsWith('O') ? allSlots(st, 1 - q) : [];
  if (f) pool = pool.filter(s => matchSlot(st, s, f, {}));
  return pool.flatMap(s => (topCard(st, s).at || []).filter(a => !/copyatk/.test(fxOfAtk(a))));
}
function aiEstDmg(st, att, def, atk) {
  const ac = topCard(st, att), dc = topCard(st, def);
  const e = AI.est[ac.i + '|' + atk[0]];
  if (e) {
    if (e.def === dc.i) return e.d;
    let d = e.raw; if (d <= 0) return 0;
    const at = ac.t || '';
    if (dc.w && at.includes(dc.w[0])) d *= 2;
    if (dc.r && at.includes(dc.r[0])) d -= 30;
    return Math.max(0, d);
  }
  let d = aiAtkBase(atk);
  const fx = fxOfAtk(atk);
  if (/copyatk/.test(fx)) { const pool = aiCopyPool(st, att, fx) || []; d = Math.max(0, ...pool.map(aiAtkBase)); }
  if (/(^|;)\s*plus \d+/.test(fx) && !/\*/.test((fx.match(/plus (\S+)/) || [])[1] || '') && !/^\?/.test(fx.split(';').find(x => x.includes('plus')) || '')) d += +(fx.match(/plus (\d+)/) || [0, 0])[1];
  if (d <= 0) return 0;
  const at = ac.t || '';
  if (dc.w && at.includes(dc.w[0])) d *= 2;
  if (dc.r && at.includes(dc.r[0])) d -= 30;
  return Math.max(0, d);
}
function aiHpLeft(st, s) { return maxHp(st, s) - s.dmg; }
// 이 슬롯이 (에너지 extra개 더 있으면) 쓸 수 있는 최고 공격 데미지
function aiBestAtk(st, att, def, extraN) {
  const c = topCard(st, att); let best = { d: 0, idx: -1 };
  (c.at || []).forEach((atk, i) => {
    const ok = extraN ? (aiDeficit(st, att, atk[1]) <= extraN) : canPay(st, att, atk[1], atk);
    if (!ok) return;
    const d = def ? aiEstDmg(st, att, def, atk) : aiAtkBase(atk);
    if (d > best.d) best = { d, idx: i };
  });
  return best;
}
function aiMaxPotential(c) { return Math.max(0, ...(c.at || []).map(a => /copyatk/.test(fxOfAtk(a)) ? 120 : aiAtkBase(a))); }
function aiCardKind(c) {
  if (c.s === 'P') return 'pk';
  if (c.s === 'E') return isBasicEnergy(c) ? 'bE' : 'sE';
  if (isSupporter(c)) return 'sup'; if (isStadium(c)) return 'stad'; if (isTool(c)) return 'tool'; return 'item';
}
function aiTrClass(c) {
  const ops = aiOps(fxOfCard(c));
  const has = o => ops.includes(o);
  return { draw: has('draw') || has('hand') || has('drawBottom'), search: ops.includes('get'), gust: has('gust'), switch: has('switch') || has('swapA'),
    heal: has('heal') || has('cure'), discE: has('discE') || has('discT'), boost: has('boost') || has('boostA'), candy: has('candy'), manual: fxOfCard(c).trim() === 'M' };
}
/* ---------- 메타 덱별 운영 계획 ----------
   key: 덱에 이 카드가 있으면 적용 (위에서부터 먼저 맞는 것)
   main: 주력 공격수(에너지·전개 우선)  bench: 일찍 깔아 두면 좋은 지원 포켓몬
   avoid: 필요할 때만 꺼낼 포켓몬(프라이즈 2장짜리 지원 ex 등)  lead: 시작 포켓몬으로 좋은 것 */
const AI_PLANS = [
  { key: ['Talonflame ex', 'Dusknoir'], main: ['Talonflame ex', 'Dusknoir', 'Mega Kangaskhan ex'], bench: ['Latias ex'], avoid: ['Fezandipiti ex', 'Bloodmoon Ursaluna ex', 'Meowth ex'], lead: ['Latias ex', 'Duskull', 'Mega Kangaskhan ex'] },
  { key: ['Mega Lopunny ex'], main: ['Mega Lopunny ex', 'Dusknoir', 'Mega Kangaskhan ex'], bench: ['Latias ex'], avoid: ['Bloodmoon Ursaluna ex', 'Meowth ex', 'Mew ex'], lead: ['Buneary', 'Latias ex', 'Duskull'] },
  { key: ['Alakazam', 'Dusknoir'], main: ['Alakazam', 'Dusknoir'], bench: ['Shaymin'], avoid: ['Fezandipiti ex'], lead: ['Budew', 'Abra', 'Duskull'] },
  { key: ['Alakazam'], main: ['Alakazam', 'Dudunsparce'], bench: ['Genesect'], avoid: ['Fezandipiti ex', "Lillie's Clefairy ex"], lead: ['Dunsparce', 'Abra', 'Elgyem'] },
  { key: ['Dragapult ex'], main: ['Dragapult ex', 'Dudunsparce ex', 'Munkidori'], bench: ['Munkidori'], avoid: ['Fezandipiti ex', 'Meowth ex'], lead: ['Budew', 'Dreepy', 'Dunsparce'] },
  { key: ['Slowking'], main: ['Slowking', 'Mega Kangaskhan ex'], bench: ['Latias ex'], avoid: ['Fezandipiti ex', 'Meowth ex', "Lillie's Clefairy ex", 'Mew ex'], lead: ['Slowpoke', 'Latias ex'] },
  { key: ["N's Zoroark ex"], main: ["N's Zoroark ex", "N's Zekrom", 'Pecharunt ex'], bench: ['Munkidori'], avoid: ['Fezandipiti ex', 'Meowth ex'], lead: ['Budew', "N's Zorua"] },
  { key: ['Mega Excadrill ex'], main: ['Mega Excadrill ex', 'Metagross', 'Genesect ex'], bench: ['Genesect ex', 'Shaymin'], avoid: ['Fezandipiti ex'], lead: ['Drilbur', 'Beldum'] },
  { key: ['Hydrapple ex'], main: ['Hydrapple ex', 'Teal Mask Ogerpon ex', 'Meganium'], bench: ['Teal Mask Ogerpon ex'], avoid: ['Fezandipiti ex', 'Meowth ex'], lead: ['Celebi', 'Applin', 'Chikorita'] },
  { key: ['Crustle'], main: ['Crustle', 'Mega Kangaskhan ex'], bench: [], avoid: [], lead: ['Dwebble', 'Azurill'] },
  { key: ['Festival Grounds', 'Thwackey'], main: ['Dipplin', 'Seaking', 'Thwackey'], bench: ['Shaymin'], avoid: [], lead: ['Grookey', 'Applin', 'Goldeen'] },
  { key: ['Mega Rayquaza ex'], main: ['Mega Rayquaza ex', "Ethan's Ho-Oh ex", 'Talonflame ex', 'Mega Kangaskhan ex'], bench: ['Latias ex'], avoid: ['Fezandipiti ex', 'Meowth ex', 'Iron Thorns ex'], lead: ['Latias ex', 'Mega Kangaskhan ex'] },
  { key: ["Team Rocket's Honchkrow"], main: ["Team Rocket's Honchkrow", "Team Rocket's Articuno", "Team Rocket's Porygon2"], bench: [], avoid: [], lead: ["Team Rocket's Murkrow", "Team Rocket's Porygon"] },
  { key: ['Mega Venusaur ex'], main: ['Mega Venusaur ex', 'Teal Mask Ogerpon ex', 'Tapu Bulu'], bench: ['Teal Mask Ogerpon ex'], avoid: ['Fezandipiti ex', 'Meowth ex', 'Regigigas'], lead: ['Celebi', 'Bulbasaur', 'Teal Mask Ogerpon ex'] },
  { key: ["Cynthia's Garchomp ex"], main: ["Cynthia's Garchomp ex", "Cynthia's Roserade"], bench: [], avoid: ['Psyduck', "Cynthia's Spiritomb"], lead: ['Budew', "Cynthia's Gible"] },
  { key: ['Mega Sharpedo ex'], main: ['Mega Sharpedo ex', 'Pecharunt ex', 'Toxtricity'], bench: ['Munkidori', 'Tatsugiri'], avoid: ['Fezandipiti ex'], lead: ['Toxel', 'Tatsugiri', 'Carvanha'] },
  { key: ['Dhelmise', 'Banette'], main: ['Dhelmise', 'Banette', 'Dudunsparce ex', 'Sinistcha'], bench: [], avoid: ['Latias ex', 'Bloodmoon Ursaluna ex', "Lillie's Clefairy ex"], lead: ['Dunsparce', 'Shuppet', 'Poltchageist'] },
  { key: ['Mega Lucario ex'], main: ['Mega Lucario ex', 'Hariyama', 'Solrock'], bench: ['Lunatone', 'Solrock'], avoid: ['Meowth ex'], lead: ['Riolu', 'Makuhita', 'Shaymin'] },
  { key: ["Ethan's Typhlosion"], main: ["Ethan's Typhlosion"], bench: ['Victini', 'Shaymin'], avoid: ['Fezandipiti ex'], lead: ["Ethan's Cyndaquil", 'Victini'] },
  { key: ['Mega Kangaskhan ex', 'Teal Mask Ogerpon ex'], main: ['Mega Kangaskhan ex', 'Teal Mask Ogerpon ex', 'Raging Bolt ex', 'Iron Leaves ex', 'Talonflame ex'], bench: ['Latias ex', 'Teal Mask Ogerpon ex'], avoid: ['Fezandipiti ex', 'Meowth ex', 'Wellspring Mask Ogerpon ex', 'Chien-Pao', 'Iron Leaves ex', 'Passimian'], lead: ['Latias ex', 'Teal Mask Ogerpon ex'] },
];
/* ---------- 덱 분석: 덱 리스트 전체로 진화 라인·주력 공격수·지원 포켓몬을 파악 ---------- */
function aiProf(st, p) {
  const pre = p ? 'b' : 'a', ids = [];
  for (let i = 0; i < 90; i++) { const c = st.cards[pre + i]; if (c === undefined) break; ids.push(c); }
  const sig = ids.join(',');
  if (AI.prof[sig]) return AI.prof[sig];
  const cs = ids.map(i => DB[i]).filter(Boolean);
  const cnt = {}; for (const c of cs) cnt[c.n] = (cnt[c.n] || 0) + 1;
  const byName = {}; for (const c of cs) if (c.s === 'P') byName[c.n] = c;
  const evos = {}; for (const c of Object.values(byName)) if (c.f) (evos[c.f] = evos[c.f] || []).push(c.n);
  const rootOf = n => { let c = byName[n], k = 0; while (c && c.f && byName[c.f] && k++ < 3) c = byName[c.f]; return c ? c.n : n; };
  const lines = {};
  for (const c of Object.values(byName)) if (isBasicPk(c) && evos[c.n]) {
    const finals = []; let depth = 0;
    const go = (m, k) => { depth = Math.max(depth, k); const e = evos[m]; if (!e || !e.length) finals.push(m); else for (const x of e) go(x, k + 1); };
    go(c.n, 0);
    lines[c.n] = { depth, finals, finalCnt: finals.reduce((a, f) => a + (cnt[f] || 0), 0) };
  }
  const pot = c => Math.max(0, ...(c.at || []).map(a => aiAtkBase(a) + (/[×x*]/i.test(a[2] || '') ? 70 : 0) + (/\+/.test(a[2] || '') ? 40 : 0)));
  const att = Object.values(byName).filter(c => !(evos[c.n] || []).length)
    .map(c => ({ n: c.n, v: pot(c) * Math.min(cnt[c.n], 3) * (rootOf(c.n) !== c.n ? 1.25 : 1) })).sort((a, b) => b.v - a.v);
  let mains = new Set(att.slice(0, 2).filter(x => x.v > 0).map(x => x.n));
  const hasCandy = cs.some(c => c.s === 'T' && aiOps(fxOfCard(c)).includes('candy'));
  const plan = AI_PLANS.find(pl => pl.key.every(k => cnt[k]));
  if (plan) mains = new Set(plan.main.filter(n => cnt[n]));
  const prof = { cnt, evos, lines, mains, rootOf, hasCandy, byName, plan, bench: new Set(plan ? plan.bench : []), avoid: new Set(plan ? plan.avoid : []), lead: plan ? plan.lead : [] };
  AI.prof[sig] = prof; return prof;
}
// 기본 포켓몬을 지금 벤치에 낼 가치
function aiBenchVal(st, p, c) {
  const P = st.players[p], prof = aiProf(st, p), mine = allSlots(st, p);
  const roots = mine.map(s => prof.rootOf(card(st, s.pk[0]).n));
  const same = roots.filter(n => n === c.n).length;
  const hand = P.hand.map(i => card(st, i));
  let v;
  const L = prof.lines[c.n];
  const lineMain = L && (L.finals.some(f => prof.mains.has(f)) || prof.plan && L.finals.some(f => prof.bench.has(f)) || [...(prof.evos[c.n] || [])].some(e => prof.mains.has(e)));
  if (L && (!prof.plan || lineMain)) {
    const want = Math.min(L.depth >= 2 ? 3 : 2, Math.max(1, L.finalCnt));
    v = same < want ? 54 + L.depth * 8 - same * 9 : 6 - same * 4;
    if (hand.some(h => h.f === c.n)) v += 12;
    if (lineMain) v += 8;
  } else if (prof.mains.has(c.n)) {
    v = same < Math.min(2, prof.cnt[c.n] || 1) ? 48 - same * 14 : 4;
  } else if (prof.bench.has(c.n)) {
    v = same ? 2 : 34;
  } else if (prof.avoid.has(c.n)) {
    v = same ? -10 : 3;
    const abs = (c.ab || []).map(ab => parseProg(fxOfAb(ab)));
    if (abs.some(pr => pr.trig === 'bench') && /get deck sup/.test((c.ab || []).map(fxOfAb).join(';')) && !hand.some(h => isSupporter(h))) v = 30;
  } else if (L) {
    v = same ? 2 : 22;
  } else {
    const abs = (c.ab || []).map(ab => parseProg(fxOfAb(ab)));
    const benchTrig = abs.some(pr => pr.trig === 'bench');
    const onceAb = abs.some(pr => (pr.trig === 'once' || pr.trig === 'act') && pr.steps.length);
    const passive = (c.ab || []).length && !benchTrig && !onceAb;
    v = same ? 0 : benchTrig ? 26 : onceAb ? 24 : passive ? 18 : 12;
    if (isEx(c) && !benchTrig && !onceAb) v -= 10;
    if (benchTrig && /get deck sup/.test((c.ab || []).map(fxOfAb).join(';')) && hand.some(h => isSupporter(h))) v -= 16;
  }
  if (mine.length <= 1) v += 45; else if (mine.length === 2) v += 14;
  return v;
}
function aiBenchThreshold(st, p) { const free = benchMaxOf(st, p) - st.players[p].bench.length; return free >= 4 ? 12 : free === 3 ? 20 : free === 2 ? 30 : 44; }
// 내 필드/패 기준 카드 1장의 가치 (서치·드로우 대상 고를 때, 버릴 카드 고를 때)
function aiCardValue(st, p, iid) {
  const c = card(st, iid), P = st.players[p], mine = allSlots(st, p);
  const tops = mine.map(s => topCard(st, s));
  const handC = P.hand.filter(i => i !== iid).map(i => card(st, i));
  const k = aiCardKind(c);
  const prof = aiProf(st, p);
  if (k === 'pk') {
    if (isBasicPk(c)) return 8 + Math.max(0, aiBenchVal(st, p, c)) * 0.6 - (P.bench.length >= benchMaxOf(st, p) ? 8 : 0);
    const dup = handC.filter(h => h.n === c.n).length;
    let v = 16 + aiMaxPotential(c) / 14 + (prof.mains.has(c.n) ? 10 : 0);
    if (tops.some(t => t.n === c.f)) v += 26;
    else if (has(c, 'Stage 2') && tops.some(t => isBasicPk(t) && stage2Fits(t, c))) v += handC.some(h => aiTrClass(h).candy) ? 24 : 14;
    else if (mine.some(s => prof.rootOf(card(st, s.pk[0]).n) === prof.rootOf(c.n))) v += 8;
    if (aiCanFromHand(c)) v += 14;
    return v - dup * 12;
  }
  if (k === 'bE' || k === 'sE') {
    const t = c.t || '';
    const need = mine.some(s => (topCard(st, s).at || []).some(a => aiDeficit(st, s, a[1]) > 0 && (k === 'sE' || a[1].includes(t) || a[1].includes('C'))));
    const nE = handC.filter(h => h.s === 'E').length;
    return (need ? 26 : 12) - nE * 3 + (k === 'sE' ? 3 : 0);
  }
  const cl = aiTrClass(c);
  if (k === 'sup') {
    const nS = handC.filter(h => isSupporter(h)).length;
    return 22 + (cl.draw ? 6 : 0) + (cl.search ? 4 : 0) + (cl.gust ? 6 : 0) + (handC.length <= 3 ? 6 : 0) - nS * 5;
  }
  if (k === 'stad') return 9;
  if (k === 'tool') return 11;
  if (cl.candy) {
    if (!prof.hasCandy) return 6;
    const fit = mine.some(s => isBasicPk(topCard(st, s)) && handC.some(h => stage2Fits(topCard(st, s), h)));
    return (fit ? 48 : 26) - handC.filter(h => aiTrClass(h).candy).length * 12;
  }
  return 12 + (cl.search ? 7 : 0) + (cl.draw ? 4 : 0) + (cl.switch ? 3 : 0);
}
function aiCanFromHand(c) { return (c.ab || []).some(ab => parseProg(fxOfAb(ab)).trig === 'fromhand'); }
// 슬롯의 "중요도" (공격 가능성·투자된 에너지·진화 단계)
function aiSlotWorth(st, s) {
  const c = topCard(st, s);
  let ready = 0;
  for (const a of (c.at || [])) { const d = aiDeficit(st, s, a[1]), b = aiAtkBase(a); ready = Math.max(ready, b * (d === 0 ? .32 : d === 1 ? .16 : d === 2 ? .06 : 0)); }
  return 10 + (s.pk.length - 1) * 18 + s.en.length * 5 + s.tl.length * 4 + aiMaxPotential(c) / 8 + (isEx(c) ? 8 : 0) + ready;
}

// 효과로 덱이 얼마나 줄어드나(대략): 드로우 수 - 패를 덱으로 되돌리는 수
function aiNetDraw(st, p, fx) {
  const P = st.players[p]; let d = 0;
  const m = (fx || '').match(/(^|;|:)\s*draw (\d+)/g) || [];
  for (const x of m) d = Math.max(d, +(x.match(/(\d+)$/) || [0, 0])[1]);
  if (/(^|;)\s*hand deck/.test(fx)) d -= P.hand.length;
  return d;
}
function aiDeckSafe(st, p, fx) { const P = st.players[p]; return P.deck.length - aiNetDraw(st, p, fx) >= 10 || P.hand.length <= 1; }


// 이번/다음 차례의 주력 공격수 계획
function aiPlan(st, p, energyLeft) {
  const P = st.players[p], O = st.players[1 - p], D = O.active, A = P.active;
  const handE = P.hand.map(i => card(st, i)).filter(c => c.s === 'E');
  const hasSwitch = P.hand.some(i => { const c = card(st, i); return c.s === 'T' && !isSupporter(c) && aiTrClass(c).switch && !aiTrClass(c).gust; });
  let best = null;
  for (const s of allSlots(st, p)) {
    const c = topCard(st, s);
    (c.at || []).forEach((atk, idx) => {
      const d0 = aiDeficit(st, s, atk[1]);
      let d = d0;
      if (d > 0 && energyLeft && handE.some(e => !isBasicEnergy(e) || atk[1].includes(e.t) || atk[1].includes('C'))) {
        const e = handE.find(e => isBasicEnergy(e) && atk[1].includes(e.t)) || handE[0];
        d = aiDeficit(st, s, atk[1], isBasicEnergy(e) ? e.t : '*');
      }
      const dmg = D ? aiEstDmg(st, s, D, atk) : aiAtkBase(atk);
      const left = D ? aiHpLeft(st, D) : 999;
      const ko = dmg >= left;
      let v = (ko ? 260 + 60 * (D ? prizeValue(st, D) : 1) : Math.min(dmg, left) * 1.1) / (1 + d * 0.9);
      if (s !== A) v -= hasSwitch ? 6 : retreatCost(st, A || s) * 9 + 6;
      else v += 12;
      if (s === A && (A.cond.slp || A.cond.par)) v -= 40;
      v += aiHpLeft(st, s) / 30;
      if (!best || v > best.v) best = { sid: s.sid, idx, d, d0, dmg, ko, v, active: s === A };
    });
  }
  return best;
}


/* ---------- 시뮬레이션 기반 데미지 추정 ----------
   카드 텍스트만으로는 알기 어려운 데미지(패·트래시·벤치 수에 비례, 코인, 조건부 추가 데미지 등)를
   실제 엔진으로 "가정 공격"을 해 보고 측정한다. 결과는 AI.est에 저장해 계획/평가에 쓴다. */
function aiBasicE(t) {
  if (!AI.BE) { AI.BE = {}; for (const id in DB) { const c = DB[id]; if (isBasicEnergy(c) && c.t && !AI.BE[c.t]) AI.BE[c.t] = id; } }
  return AI.BE[t] || AI.BE.C || AI.BE.G || Object.values(AI.BE)[0];
}
// before→after 사이에 p가 상대에게 준 피해와 얻은 프라이즈
function aiOutcome(before, after, p) {
  const q = 1 - p, Pb = before.players[p], Pa = after.players[p];
  let d = 0, dA = 0, self = 0;
  const Db = before.players[q].active;
  for (const s of allSlots(before, q)) {
    const f = findSlot(after, s.sid);
    const x = f && f.p === q ? Math.max(0, f.slot.dmg - s.dmg) : Math.max(0, aiHpLeft(before, s));
    d += x; if (s === Db) dA = x;
  }
  for (const s of allSlots(before, p)) { const f = findSlot(after, s.sid); if (f && f.p === p) self += Math.max(0, f.slot.dmg - s.dmg); }
  const pr = (Pb.prizes.length - Pb.pend) - (Pa.prizes.length - Pa.pend);
  const lost = (before.players[q].prizes.length - before.players[q].pend) - (after.players[q].prizes.length - after.players[q].pend);
  return { d, dA, pr: Math.max(0, pr), lost: Math.max(0, lost), self, win: after.phase === 'over' && after.winner === p };
}
// 슬롯 sid가 (에너지를 다 갖춘 채) 배틀필드에서 idx번 기술을 쓴다고 가정하고 결과 측정
function aiHypoAttack(st, p, sid, idx) {
  try {
    const s0 = JSON.parse(JSON.stringify(st));
    s0.log = []; s0.prompt = null; s0.fx = null; s0.trigQ = []; s0.phase = 'play'; s0.cur = p; s0.flags = {};
    const P = s0.players[p], O = s0.players[1 - p];
    P.pend = 0; O.pend = 0;
    if (!O.active) return null;
    const f = findSlot(s0, sid); if (!f || f.p !== p) return null;
    const s = f.slot;
    if (P.active !== s) { const i = P.bench.indexOf(s); if (i < 0) return null; if (P.active) P.bench[i] = P.active; else P.bench.splice(i, 1); P.active = s; }
    s.cond = {};
    const atk = (topCard(s0, s).at || [])[idx]; if (!atk) return null;
    let k = 0;
    while (!canPay(s0, s, atk[1], atk) && k < 7) {
      const cur = aiDeficit(s0, s, atk[1]);
      const types = Array.from(new Set(atk[1].split('').filter(x => x !== 'C').concat([(topCard(s0, s).t || 'C')[0], 'C'])));
      const t = types.find(x => aiDeficit(s0, s, atk[1], x) < cur) || types[0];
      const iid = (p ? 'b' : 'a') + 'hy' + (k++); s0.cards[iid] = aiBasicE(t); s.en.push(iid);
    }
    if (!canPay(s0, s, atk[1], atk)) return null;
    if (s0.turn < 3) s0.turn = 3;
    if ((s0.turn % 2 === 1) !== (p === s0.first)) s0.turn++;
    const r = apply(s0, p, { type: 'attack', p, idx });
    if (r.err) return null;
    const after = aiSettle(r.st, 12);
    return Object.assign(aiOutcome(s0, after, p), { def: topCard(s0, O.active).i });
  } catch (e) { return null; }
}
// 양쪽 포켓몬의 기술 데미지 추정을 갱신 (상대 쪽은 숨은 정보를 무작위로 가정)
function aiRefreshEst(st, p) {
  if (AI.inSim) return;
  AI.inSim = true;
  try {
    const sides = [[st, p], [aiDeterminize(st, p), 1 - p]];
    for (const [S, q] of sides) {
      const D = S.players[1 - q].active; if (!D) continue;
      const dc = topCard(S, D);
      for (const sl of allSlots(S, q)) {
        const c = topCard(S, sl);
        (c.at || []).forEach((atk, idx) => {
          const o = aiHypoAttack(S, q, sl.sid, idx);
          if (!o) return;
          const at = c.t || '';
          let raw = o.dA;
          if (dc.w && at.includes(dc.w[0])) raw = raw / 2;
          if (dc.r && at.includes(dc.r[0]) && raw > 0) raw += 30;
          AI.est[c.i + '|' + atk[0]] = { d: o.dA, raw: Math.round(raw), def: dc.i, tot: o.d };
        });
      }
    }
  } finally { AI.inSim = false; }
}
// 공격 데미지 연료(트래시할 카드 수 등)를 몇 개 쓸지: 기절에 필요한 만큼만, 안 되면 최대
function aiFuelN(st, p, pr) {
  const f = st.fx; if (!f || f.kind !== 'atk') return pr.max;
  const rest = (f.steps || []).slice(f.pc + 1);
  const m = rest.find(x => (x.op === 'base' || x.op === 'plus') && /\*x\b/.test((x.args || []).join(' ')));
  if (!m) return pr.max;
  const per = parseInt((m.args || [])[0]) || 0; if (!per) return pr.max;
  const O = st.players[1 - p], D = O.active; const A = findSlot(st, f.src);
  if (!D || !A) return pr.max;
  const ac = topCard(st, A.slot), dc = topCard(st, D), at = ac.t || '';
  const mul = dc.w && at.includes(dc.w[0]) ? 2 : 1, res = dc.r && at.includes(dc.r[0]) ? 30 : 0;
  const base = m.op === 'plus' ? (f.dmg || f.base || 0) : 0;
  const need = Math.ceil(Math.max(0, aiHpLeft(st, D) + res - base * mul) / (per * mul));
  if (need <= pr.max) return Math.max(pr.min, need);
  return pr.max;
}

/* ---------- 국면 평가 (p 관점) ---------- */
function aiEval(st, p, deep) {
  if (st.phase === 'over') return st.winner === p ? 1e6 : st.winner === -1 ? 0 : -1e6;
  const P = st.players[p], O = st.players[1 - p];
  let s = ((O.prizes.length - O.pend) - (P.prizes.length - P.pend)) * 200;
  if (P.prizes.length - P.pend <= 0) s += 5e5; if (O.prizes.length - O.pend <= 0) s -= 5e5;
  for (const q of [p, 1 - p]) {
    const sign = q === p ? 1 : -1, Q = st.players[q], R = st.players[1 - q];
    let b = 0;
    if (!Q.active) b -= Q.bench.length ? 25 : 2000;
    for (const sl of allSlots(st, q)) {
      const hp = maxHp(st, sl), frac = Math.min(1, sl.dmg / Math.max(1, hp));
      b += aiSlotWorth(st, sl) * (1 - 0.6 * frac);
      b -= frac * 45 * prizeValue(st, sl);
    }
    if (Q.active) { const c = Q.active.cond; if (c.slp || c.par) b -= 22; if (c.psn) b -= 10; if (c.brn) b -= 10; if (c.cnf) b -= 8; }
    if (!Q.bench.length) b -= 40;
    { const pf = aiProf(st, q); for (const sl of Q.bench) { const c = topCard(st, sl); if (prizeValue(st, sl) >= 2 && !pf.mains.has(c.n) && !pf.bench.has(c.n) && !sl.en.length) b -= 22; } }
    b += q === p ? Math.min(Q.hand.length, 10) * 1 + aiHandQ(st, q) * 0.25 : Math.min(Q.hand.length, 10) * 3;
    if (Q.deck.length < 8) b -= (8 - Q.deck.length) * (Q.deck.length < 3 ? 70 : 14);
    // 공격 준비: 상대 배틀 포켓몬을 다음 차례에 얼마나 때릴 수 있나
    if (R.active) {
      const pl = aiPlan(st, q, true);
      if (pl) { const left = aiHpLeft(st, R.active); const r = pl.ko ? 1 : Math.min(1, pl.dmg / Math.max(1, left)) * 0.6; b += r * (pl.d === 0 ? 70 : pl.d === 1 ? 35 : 8) * (pl.ko ? prizeValue(st, R.active) : 1); }
    }
    s += sign * b;
  }
  return s;
}
/* ---------- 숨은 정보 무작위화 (공정성) ---------- */
function aiDeterminize(st, p) {
  const s = JSON.parse(JSON.stringify(st));
  s.log = s.log.slice(-8);
  const P = s.players[p], O = s.players[1 - p];
  const mp = P.deck.concat(P.prizes); aiShuffle(mp); P.prizes = mp.splice(0, P.prizes.length); P.deck = mp;
  if (!O.showHand) { const op = O.hand.concat(O.deck, O.prizes); aiShuffle(op); O.hand = op.splice(0, O.hand.length); O.prizes = op.splice(0, O.prizes.length); O.deck = op; }
  else { const op = O.deck.concat(O.prizes); aiShuffle(op); O.prizes = op.splice(0, O.prizes.length); O.deck = op; }
  return s;
}

/* ---------- 효과 선택(프롬프트) ---------- */
function aiStepOf(st) { const f = st.fx; return f && f.steps && f.steps[f.pc]; }
function aiPromptAnswers(st, p, lvl) { // 후보 응답 목록 (앞쪽이 휴리스틱 1순위)
  const pr = st.prompt; const f = st.fx; const step = aiStepOf(st) || { op: '', args: [] };
  const owner = f ? f.p : p; const forMe = owner === p;
  const key = pr.key || '';
  const mk = v => ({ type: 'answer', id: pr.id, v });
  if (pr.kind === 'trig') return [{ type: 'trig', yes: true }, { type: 'trig', yes: false }];
  if (pr.kind === 'show') return [mk(1)];
  if (pr.kind === 'choose') return pr.options.map((_, i) => mk(i));
  if (pr.kind === 'number') { const o = []; for (let v = pr.max; v >= pr.min; v--) o.push(mk(v)); return o.slice(0, 6); }
  if (pr.kind === 'spread') return [mk(aiSpread(st, p, pr))];
  if (pr.kind === 'slots') {
    const opts = pr.options.slice();
    const sc = opts.map(sid => ({ sid, v: aiSlotScore(st, p, sid, step, key, forMe) })).sort((a, b) => b.v - a.v);
    const n = Math.max(pr.min, Math.min(pr.max, pr.min > 0 ? pr.max : (sc[0] && sc[0].v > -5 ? pr.max : 0)));
    const out = [mk(sc.slice(0, n).map(x => x.sid))];
    for (let i = 1; i < Math.min(sc.length, 5); i++) if (n === 1) out.push(mk([sc[i].sid]));
    if (pr.min === 0 && n > 0) out.push(mk([]));
    return out;
  }
  if (pr.kind === 'cards') {
    const sel = pr.sel.slice();
    const purpose = aiCardPurpose(st, p, pr, step, key);
    let sc = sel.map(i => ({ i, v: aiCardValue(st, pr.p === p ? p : 1 - p, i) }));
    const takeBest = purpose === 'gain';
    sc.sort((a, b) => takeBest ? b.v - a.v : a.v - b.v);
    if (purpose === 'oppDiscard') sc = sel.map(i => ({ i, v: aiCardValue(st, 1 - p, i) })).sort((a, b) => b.v - a.v);
    let n;
    if (purpose === 'gain' || purpose === 'oppDiscard') n = pr.max;
    else if (purpose === 'cost') n = pr.min;
    else n = pr.min;
    if (purpose === 'dmgFuel') n = aiFuelN(st, p, pr);
    // 같은 이름 중복 피하기(서치일 때)
    let pick = [];
    if (pr.slots && pr.slots.length) {
      for (const flt of pr.slots) { const x = sc.find(o => !pick.includes(o.i) && matchCard(st, card(st, o.i), flt, f || {})); if (x) pick.push(x.i); }
      pick = pick.slice(0, n);
      if (pick.length < pr.min) pick = sc.slice(0, pr.min).map(o => o.i);
    } else if (pr.diff) {
      const seenT = new Set();
      for (const o of sc) { const t = card(st, o.i).t || card(st, o.i).n; if (!seenT.has(t)) { seenT.add(t); pick.push(o.i); } if (pick.length >= n) break; }
    } else if (purpose === 'gain') {
      const names = {};
      for (const o of sc) { const nm = card(st, o.i).n; names[nm] = (names[nm] || 0) + 1; if (names[nm] <= (card(st, o.i).s === 'E' ? 4 : 1) || sc.length <= n) pick.push(o.i); if (pick.length >= n) break; }
      for (const o of sc) { if (pick.length >= n) break; if (!pick.includes(o.i)) pick.push(o.i); }
    } else pick = sc.slice(0, n).map(o => o.i);
    pick = pick.slice(0, pr.max);
    while (pick.length < pr.min) { const x = sel.find(i => !pick.includes(i)); if (!x) break; pick.push(x); }
    const out = [mk(pick)];
    if (purpose === 'dmgFuel' || (pr.min !== pr.max && lvl >= 3)) {
      for (let k = pr.min; k <= Math.min(pr.max, pr.min + 4); k++) if (k !== pick.length) out.push(mk(sc.slice(0, k).map(o => o.i)));
    }
    if (lvl >= 4 && pr.max === 1 && sc.length > 1) for (const o of sc.slice(1, 4)) out.push(mk([o.i]));
    return out;
  }
  return [mk(pr.min !== undefined ? [] : 0)];
}
function aiUsesX(st) { const f = st.fx; return !!(f && (f.steps || []).slice(f.pc + 1).some(x => /\*x\b|\bx\b/.test((x.args || []).join(' ')) && ['base', 'plus', 'dmg', 'cnt'].includes(x.op))); }
function aiCardPurpose(st, p, pr, step, key) {
  const k = key.split(':').slice(2).join(':'); const op = step.op; const a = step.args || [];
  if (k.startsWith('dt')) return 'cost';
  if (k.startsWith('candy') || k.startsWith('evo')) return 'gain';
  if (k.startsWith('en')) { // discE: 공격 비용/데미지 연료인지, 상대 에너지 제거인지
    const tgt = a[1] || ''; if (/^(D|O|OB|OA)/.test(tgt)) return 'oppDiscard';
    return /as:/.test(a.join(' ')) && aiUsesX(st) ? 'dmgFuel' : 'cost';
  }
  if (k.startsWith('mee')) return 'gain';
  if (k.startsWith('get')) {
    const from = a[0] || '', dest = a[4] || 'hand';
    if ((from === 'ohand' || from === 'odiscard') && dest === 'discard') return 'oppDiscard';
    if (from === 'hand' && (dest === 'discard' || dest.startsWith('deck') || dest === 'lost')) return a.some(z => /^as:/.test(z)) && aiUsesX(st) ? 'dmgFuel' : 'cost';
    if (pr.p !== p) return 'cost';
    if (from === 'hand' && dest === 'bench') return 'gain';
    return 'gain';
  }
  return 'gain';
}
function aiSlotScore(st, p, sid, step, key, forMe) {
  const f = findSlot(st, sid); if (!f) return 0; const s = f.slot; const own = f.p === p;
  const op = step.op || ''; const c = topCard(st, s); const left = aiHpLeft(st, s);
  const O = st.players[1 - p], P = st.players[p];
  const spec = (key.match(/slots:([^:]+)/) || [])[1] || '';
  if (!own) {
    // 상대 포켓몬 지목: 기절시킬 수 있거나 프라이즈 많이 주는 쪽
    const my = P.active ? aiBestAtk(st, P.active, s, 0).d : 0;
    let v = (my >= left ? 100 * prizeValue(st, s) : 0) + (300 - Math.min(300, left)) / 6 + aiSlotWorth(st, s) / 2;
    if (op === 'gust' || key.endsWith('osw')) { if (f.where === 'bench' && my < left && s.en.length === 0) v += 15; } // 에너지 없는 포켓몬 묶어두기
    return v;
  }
  // 내 포켓몬
  if (op === 'heal' || op === 'cure') return s.dmg + (s === P.active ? 10 : 0);
  if (op === 'dmg' || op === 'cnt' || op === 'self' || op === 'koSelf' || (!forMe && op !== 'oswitch')) {
    // 데미지/나쁜 효과를 받을 내 포켓몬: 덜 중요한 쪽
    return -aiSlotWorth(st, s) + left / 10;
  }
  if (op === 'switch' || op === 'oswitch' || op === 'swapA' || key.endsWith('osw') || spec.startsWith('MB')) {
    // 배틀필드로 나올 포켓몬: 지금 공격 가능한 강한 포켓몬
    const D = O.active; const b = D ? aiBestAtk(st, s, D, 0) : { d: 0 };
    return b.d + (b.d >= (D ? aiHpLeft(st, D) : 999) ? 80 : 0) + left / 8 - retreatCost(st, s) * 3;
  }
  if (op === 'get' || op === 'moveE' || op === 'eToHand') {
    // 에너지 붙일 대상: 부족분이 있는 공격자, 배틀필드 우선
    const need = Math.min(...(c.at || [['', '']]).map(a => aiDeficit(st, s, a[1]) || 9));
    return (need > 0 && need < 9 ? 30 - need * 4 : 0) + (s === P.active ? 12 : 0) + aiMaxPotential(c) / 10;
  }
  return aiSlotWorth(st, s) / 3 + (s === P.active ? 5 : 0);
}
function aiSpread(st, p, pr) {
  const v = {}; let left = pr.total;
  const opts = pr.options.map(sid => findSlot(st, sid)).filter(Boolean);
  const unit = (pr.label || '').includes('번 고르세요') ? +(pr.label.match(/(\d+) 데미지/) || [0, 10])[1] : 10;
  const enemy = opts.filter(f => f.p !== p).sort((a, b) => aiHpLeft(st, a.slot) - aiHpLeft(st, b.slot));
  const pool = enemy.length ? enemy : opts;
  for (const f of pool) {
    if (left <= 0) break;
    const need = Math.ceil(aiHpLeft(st, f.slot) / unit);
    if (need <= left) { v[f.slot.sid] = need; left -= need; }
  }
  if (left > 0 && pool.length) { const t = pool.find(f => !v[f.slot.sid]) || pool[0]; v[t.slot.sid] = (v[t.slot.sid] || 0) + left; }
  return v;
}

/* ---------- 후보 행동 생성 ---------- */
function aiCandidates(st, p) {
  const P = st.players[p], out = [], seen = new Set();
  const add = a => { const k = JSON.stringify(a); if (!seen.has(k)) { seen.add(k); out.push(a); } };
  const handU = []; const nm = new Set();
  for (const i of P.hand) { const c = card(st, i); if (!nm.has(c.i)) { nm.add(c.i); handU.push(i); } }
  const slots = allSlots(st, p);
  for (const i of handU) {
    const c = card(st, i);
    if (c.s === 'P') {
      if (isBasicPk(c) && P.bench.length < benchMaxOf(st, p)) add({ type: 'toBench', iid: i });
      for (const s of slots) if (topCard(st, s).n === c.f || (c.f === 'Eevee' && abPass(st, s).some(x => x.key === 'eeveeex'))) add({ type: 'evolve', iid: i, sid: s.sid });
      (c.ab || []).forEach((ab, k) => { const pr = parseProg(fxOfAb(ab)); if (pr.trig === 'fromhand') add({ type: 'abilityHand', iid: i, idx: k }); });
    } else if (c.s === 'E') {
      if (!st.flags.energy) for (const s of slots) add({ type: 'attachEnergy', iid: i, sid: s.sid });
    } else if (isTool(c)) {
      for (const s of slots) if (!s.tl.length) add({ type: 'attachTool', iid: i, sid: s.sid });
    } else {
      add({ type: 'trainer', iid: i });
    }
  }
  for (const s of slots) {
    const c = topCard(st, s);
    (c.ab || []).forEach((ab, k) => { const pr = parseProg(fxOfAb(ab)); if ((pr.trig === 'once' || pr.trig === 'act') && !pr.manual && pr.steps.length) add({ type: 'ability', sid: s.sid, idx: k }); });
  }
  if (st.stadium) { const pr = parseProg(fxOfCard(card(st, st.stadium.iid))); if (pr.trig === 'once' && pr.steps.length && !pr.manual) add({ type: 'stadiumUse', p }); }
  if (P.active && !st.flags.retreat && P.bench.length) {
    const rc = retreatCost(st, P.active);
    if (P.active.en.length >= rc) {
      const disc = aiRetreatPay(st, P.active, rc);
      for (const b of P.bench) add({ type: 'retreat', p, sid: b.sid, discard: disc });
    }
  }
  if (P.active) (topCard(st, P.active).at || []).forEach((atk, k) => add({ type: 'attack', p, idx: k }));
  if (P.active && abPass(st, P.active).some(x => x.key === 'copybench')) for (const b of P.bench) (topCard(st, b).at || []).forEach((atk, k) => add({ type: 'attack', p, idx: k, from: b.sid }));
  add({ type: 'endTurn' });
  // 유효성 검사
  const ok = [];
  for (const a of out) { const ns = aiTry(st, p, a); if (ns) ok.push({ a, ns }); }
  return ok;
}
function aiRetreatPay(st, s, rc) {
  // 남겨야 할 에너지: 특수 에너지는 나중에, 기본 에너지 먼저 지불
  const en = s.en.slice().sort((x, y) => (isBasicEnergy(card(st, y)) ? 1 : 0) - (isBasicEnergy(card(st, x)) ? 1 : 0));
  return en.slice(0, rc);
}


/* ---------- 정밀 판단 도구 (중급 이상 최상위 결정에서 사용) ---------- */
// 시뮬레이션 동안 난수를 고정 → 후보끼리 같은 운으로 비교 (공정한 비교)
function aiSeeded(fn, seed) {
  const R = Math.random; let x = (seed || AI.seed || 12345) >>> 0;
  Math.random = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
  try { return fn(); } finally { Math.random = R; }
}
function aiHandQ(st, p) { const v = st.players[p].hand.map(i => aiCardValue(st, p, i)).sort((a, b) => b - a); let q = 0; v.forEach((x, i) => { q += x * (i < 7 ? 1 : 0.35); }); return q; }
function aiFieldQ(st, p) {
  let b = 0;
  for (const sl of allSlots(st, p)) { const hp = maxHp(st, sl), frac = Math.min(1, sl.dmg / Math.max(1, hp)); b += aiSlotWorth(st, sl) * (1 - 0.6 * frac) - frac * 45 * prizeValue(st, sl); }
  const P = st.players[p]; if (P.deck.length < 20) b -= (20 - P.deck.length) * 2.5;
  if (P.deck.length < 8) b -= (8 - P.deck.length) * (P.deck.length < 3 ? 60 : 14);
  return b;
}
function aiPos(st, p) { return aiHandQ(st, p) * 0.8 + aiFieldQ(st, p) * 1.2; }
// 행동 a의 전개 이득 (숨은 정보는 무작위로 가정)
function aiDelta(st, p, a) {
  return aiSeeded(() => {
    const base = aiDeterminize(st, p);
    const ns0 = aiTry(base, p, a); if (!ns0) return -1e9;
    const ns = aiSettle(ns0, 12);
    if (ns.phase === 'over') return ns.winner === p ? 1e6 : -1e6;
    if (ns.cur !== p) return -400;
    const before = aiPos(base, p) - (a.iid && base.cards[a.iid] ? aiCardValue(base, p, a.iid) : 0);
    const O0 = base.players[1 - p], O1 = ns.players[1 - p];
    return aiPos(ns, p) - before + (O0.hand.length - O1.hand.length) * 6;
  });
}
const aiScoreO = o => o.win ? 1e6 : o.pr * 700 + o.d - o.lost * 600 - o.self * 0.3;
// 상태 s에서 이번 차례 공격까지 했을 때의 최선 결과 (root 대비). ev: 아직 안 붙인 에너지를 배틀 포켓몬에 붙이는 경우도 고려
function aiAtkVal(root, s, p, ev) {
  s = aiSettle(s, 12);
  let best = aiScoreO(aiOutcome(root, s, p));
  if (s.phase !== 'play' || s.cur !== p) return best;
  const P = s.players[p]; if (!P.active || s.flags.attacked) return best;
  const tryAtk = s2 => {
    const A = s2.players[p].active; if (!A) return;
    const opts = (topCard(s2, A).at || []).map((_, idx) => ({ type: 'attack', p, idx }));
    if (abPass(s2, A).some(x => x.key === 'copybench')) for (const b of s2.players[p].bench) (topCard(s2, b).at || []).forEach((_, idx) => opts.push({ type: 'attack', p, idx, from: b.sid }));
    for (const a of opts) { const n2 = aiTry(s2, p, a); if (!n2) continue; const v = aiScoreO(aiOutcome(root, aiSettle(n2, 12), p)); if (v > best) best = v; }
  };
  tryAtk(s);
  if (ev && !s.flags.energy) {
    const seen = new Set();
    for (const i of P.hand) { const c = card(s, i); if (c.s !== 'E' || seen.has(c.i)) continue; seen.add(c.i); const n1 = aiTry(s, p, { type: 'attachEnergy', iid: i, sid: P.active.sid }); if (n1) tryAtk(n1); }
  }
  return best;
}
// 준비 행동 x 뒤의 공격 가치 (대상 선택이 있으면 대상별로 펼쳐 봄)
function aiPreVal(st, x, p, ev) {
  let states = [x.ns], answers = [null];
  const pr = x.ns.prompt;
  if (pr && pr.p === p && pr.kind === 'slots' && pr.max >= 1 && pr.min <= 1 && pr.options.length <= 8) {
    states = []; answers = [];
    for (const sid of pr.options) { const ns = aiTry(x.ns, p, { type: 'answer', id: pr.id, v: [sid] }); if (ns) { states.push(ns); answers.push({ opts: pr.options.join(','), label: pr.label, v: [sid] }); } }
  }
  let best = { v: -1e9, ans: null };
  states.forEach((s2, k) => { const v = aiAtkVal(st, s2, p, ev); if (v > best.v) best = { v, ans: answers[k] }; });
  return best;
}
const AI_ATKAB = ['cnt', 'dmg', 'koSelf', 'gust', 'switch', 'swapT', 'swapA', 'moveE', 'discE', 'boost', 'cond', 'heal'];
function aiAbOps(st, x) { const f = findSlot(st, x.a.sid); if (!f) return []; const ab = (topCard(st, f.slot).ab || [])[x.a.idx]; return ab ? aiOps(fxOfAb(ab)) : []; }
function aiToolOk(st, tiid, sl) {
  const ps = passivesOf(fxOfCard(card(st, tiid)));
  for (const x of ps) { const m = x.key.match(/namehas:([^:]+)/); if (m && !matchSlot(st, sl, 'namehas:' + m[1], {})) return false; if (/^(hp|php|shp)\+/.test(x.key) && /:st2|:ex|:mega|:tera/.test(x.key) && !matchSlot(st, sl, x.key.split(':')[1], {})) return false; }
  return true;
}
function aiIsAtkSup(c) { const cl = aiTrClass(c); const ops = aiOps(fxOfCard(c)); return cl.gust || cl.boost || cl.switch || ops.includes('choose'); }
function aiHeuristic(st, p, cands) {
  if (AI.fast) return aiHeuristicFast(st, p, cands);
  try { return aiHeuristicSmart(st, p, cands) || aiHeuristicFast(st, p, cands); }
  catch (e) { return aiHeuristicFast(st, p, cands); }
}
function aiHeuristicSmart(st, p, cands) {
  const P = st.players[p], O = st.players[1 - p], A = P.active, D = O.active;
  const by = t => cands.filter(x => x.a.type === t);
  const cardOf = x => card(st, x.a.iid);
  AI.seed = (st.turn * 7919 + P.hand.length * 31 + P.deck.length) >>> 0;
  // 1) 벤치 전개: 진화 라인·주력 공격수 우선, 쓸모없는 ex는 벤치에 늘어놓지 않음
  { const th = aiBenchThreshold(st, p); let bb = null;
    for (const x of by('toBench').concat(by('abilityHand'))) { const c = cardOf(x); const v = x.a.type === 'abilityHand' ? (aiProf(st, p).mains.has(c.n) ? 50 : 30) : aiBenchVal(st, p, c); if (v >= th && (!bb || v > bb.v)) bb = { x, v }; }
    if (bb) return bb.x; }
  // 2) 이상한사탕 먼저 (1진화로 진화시켜 버리면 사탕을 못 쓰게 되니까), 그다음 진화 (주력 라인 먼저)
  const prof = aiProf(st, p);
  const candy = by('trainer').find(x => aiTrClass(cardOf(x)).candy); if (candy) return candy;
  const evo = by('evolve').map(x => { const c = cardOf(x); return { x, v: aiMaxPotential(c) + (prof.mains.has(c.n) ? 80 : 0) + (c.ab || []).length * 20 }; }).sort((a, b) => b.v - a.v);
  if (evo.length) return evo[0].x;
  // 4) 지금 공격 가치, 게스트/부스트 서포트로 프라이즈를 딸 수 있으면 서포트는 아껴둠
  const cur = aiSeeded(() => aiAtkVal(st, st, p, false));
  let saveSup = !!st.flags.supporter;
  if (!saveSup) for (const x of by('trainer')) { const c = cardOf(x); if (isSupporter(c) && aiIsAtkSup(c)) { const v = aiSeeded(() => aiPreVal(st, x, p, true).v); if (v > cur + 300 || (cur <= 0 && v >= 90)) { saveSup = true; break; } } }
  // 패를 덱으로 되돌리는 서포트(릴리에의 결심 등)는, 후퇴·교체로 이번에 공격할 수 있다면 공격 재료를 잃지 않게 아껴둠
  let atkPot = null;
  const potNow = () => {
    if (atkPot !== null) return atkPot;
    atkPot = cur;
    for (const x of cands) {
      const t = x.a.type; let ok = t === 'retreat';
      if (t === 'trainer') { const c = cardOf(x); ok = !isSupporter(c) && aiTrClass(c).switch && !aiTrClass(c).gust; }
      if (!ok) continue;
      const v = aiSeeded(() => aiPreVal(st, x, p, true).v) - (t === 'retreat' ? (x.a.discard || []).length * 18 : 6);
      if (v > atkPot) atkPot = v;
    }
    return atkPot;
  };
  // 5) 전개: 아이템·특성·스타디움 효과·드로우/서치 서포트 중 이득이 가장 큰 것
  let bestDev = null;
  for (const x of cands) {
    const t = x.a.type; let ok = false, bonus = 0;
    if (t === 'trainer') {
      const c = cardOf(x); const cl = aiTrClass(c);
      if (isSupporter(c)) { ok = !saveSup && !aiIsAtkSup(c); bonus = P.hand.length <= 2 ? 25 : -4; if (ok && /(^|;)\s*hand (deck|discard|bottom)/.test(fxOfCard(c)) && P.hand.length >= 3 && potNow() > cur + 60) ok = false; }
      else ok = !isStadium(c) && !cl.candy && !cl.gust && !cl.boost && !cl.switch && !cl.heal && !cl.discE;
    }
    else if (t === 'ability') ok = !aiAbOps(st, x).some(o => AI_ATKAB.includes(o));
    else if (t === 'stadiumUse') ok = true;
    if (!ok) continue;
    const d = aiDelta(st, p, x.a) + bonus;
    if (d > 3 && (!bestDev || d > bestDev.d)) bestDev = { x, d };
  }
  if (bestDev) return bestDev.x;
  // 7) 공격 준비 행동: 게스트·교체·후퇴·부스트·에너지·도구·데미지 특성·스타디움 — 이번 공격 결과가 좋아지면
  let bp = null;
  for (const x of cands) {
    const t = x.a.type; let cost = 0, ev = true, ok = false;
    if (t === 'attachEnergy') { ok = true; ev = false; }
    else if (t === 'attachTool') { const f = findSlot(st, x.a.sid); ok = f && aiToolOk(st, x.a.iid, f.slot); }
    else if (t === 'retreat') { ok = true; cost = (x.a.discard || []).length * 18 + 6; }
    else if (t === 'trainer') { const c = cardOf(x); const cl = aiTrClass(c); if (isStadium(c)) { ok = true; cost = 4; } else if (isSupporter(c)) { ok = !st.flags.supporter && aiIsAtkSup(c); cost = 25; } else { ok = cl.gust || cl.boost || cl.switch || cl.discE || cl.heal; cost = 6; } }
    else if (t === 'ability') { ok = aiAbOps(st, x).some(o => AI_ATKAB.includes(o)); }
    if (!ok) continue;
    const r = aiSeeded(() => aiPreVal(st, x, p, ev));
    const v = r.v - cost;
    if (v > cur + 15 && (!bp || v > bp.v)) bp = { x, v, ans: r.ans };
  }
  if (bp) { AI.memo = bp.ans; return bp.x; }
  // 8) 스타디움: 비어 있거나 상대 것이면 (손해가 아니면)
  for (const x of by('trainer')) { const c = cardOf(x); if (isStadium(c) && (!st.stadium || ownerOf(st.stadium.iid) !== p) && aiDelta(st, p, x.a) > -5) return x; }
  // 9) 다음 차례를 위한 에너지·도구 (주력 공격수 계획)
  const plan = aiPlan(st, p, !st.flags.energy);
  const ens = by('attachEnergy');
  if (ens.length) {
    let best = null;
    for (const x of ens) {
      const f = findSlot(st, x.a.sid); const sl = f.slot; const c = topCard(st, sl); const e = card(st, x.a.iid);
      if (e.n === 'Ignition Energy') continue; // 차례 끝에 트래시되는 에너지는 공격할 때만
      const et = isBasicEnergy(e) ? (e.t || 'C') : '*';
      let v = -1;
      for (const atk of (c.at || [])) { const before = aiDeficit(st, sl, atk[1]), after = aiDeficit(st, sl, atk[1], et); if (before > 0 && after < before) v = Math.max(v, aiAtkBase(atk) / 10 + (after === 0 ? 24 : 10 / after)); }
      if (v < 0) continue;
      if (plan && plan.sid === sl.sid) v += 60;
      if (prof.mains.has(c.n) || (prof.lines[prof.rootOf(c.n)] && prof.lines[prof.rootOf(c.n)].finals.some(n => prof.mains.has(n)))) v += 25;
      v += sl.en.length * 6 + (sl === A ? 5 : 0) - (isEx(c) && !prof.mains.has(c.n) ? 10 : 0);
      if (!best || v > best.v) best = { x, v };
    }
    if (best) return best.x;
  }
  const tools = by('attachTool').filter(x => { const f = findSlot(st, x.a.sid); return f && aiToolOk(st, x.a.iid, f.slot); });
  if (tools.length) { const t = tools.find(x => plan && x.a.sid === plan.sid) || tools.find(x => A && x.a.sid === A.sid) || tools[0]; return t; }
  // 10) 후퇴/교체: 계획한 공격수가 벤치에 있고 지금 공격 가능하면
  if (A && plan && !plan.active && plan.d0 === 0 && !(A.cond.slp || A.cond.par)) {
    const myA = D ? aiBestAtk(st, A, D, 0) : { d: 0 };
    if (plan.ko || plan.dmg >= myA.d + 30) {
      const rs = by('retreat').find(x => x.a.sid === plan.sid);
      if (rs) return rs;
    }
  }
  // 11) 공격: 결과(프라이즈·데미지)가 가장 좋은 기술
  const atks = by('attack');
  if (atks.length) {
    let best = null;
    for (const x of atks) {
      const src = x.a.from ? (findSlot(st, x.a.from) || {}).slot : A; if (!src) continue;
      const atk = topCard(st, src).at[x.a.idx]; const fx = fxOfAtk(atk);
      const o = aiSeeded(() => aiOutcome(st, aiSettle(x.ns, 12), p));
      const util = aiOps(fx).some(o => ['get', 'draw', 'evoFromDeck', 'benchSelf', 'moveE', 'cond', 'heal', 'attach', 'getE'].includes(o)) ? 18 : 0;
      const v = aiScoreO(o) + util - (/discE \S+ A/.test(fx) ? 14 : 0);
      if (!best || v > best.v) best = { x, v };
    }
    if (best && best.v > 0) return best.x;
  }
  return cands.find(x => x.a.type === 'endTurn') || cands[0];
}

/* ---------- 중급 규칙 정책 (빠른 판단: 시뮬레이션 속 진행용) ---------- */
function aiHeuristicFast(st, p, cands) {
  const P = st.players[p], O = st.players[1 - p], A = P.active, D = O.active;
  const by = t => cands.filter(x => x.a.type === t);
  const trs = by('trainer').map(x => ({ x, c: card(st, x.a.iid) })).map(o => Object.assign(o, { cl: aiTrClass(o.c) }));
  const items = trs.filter(o => !isSupporter(o.c) && !isStadium(o.c));
  const it = pred => items.find(o => pred(o.cl, o.c));
  const atks = by('attack');
  const benchMax = benchMaxOf(st, p);
  const koNow = () => A && D && aiBestAtk(st, A, D, 0).d >= aiHpLeft(st, D);
  // 0) 지금 바로 기절시킬 수 있고 손해 볼 게 없으면: 그래도 전개는 먼저 (공격하면 차례가 끝나므로)
  // 1) 전개: 기본 포켓몬 벤치 (최대 5, 너무 많은 지원 포켓몬은 자제)
  { const th = aiBenchThreshold(st, p); let bb = null;
    for (const x of by('toBench').concat(by('abilityHand'))) { const c = card(st, x.a.iid); const v = x.a.type === 'abilityHand' ? 40 : aiBenchVal(st, p, c); if (v >= th && (!bb || v > bb.v)) bb = { x, v }; }
    if (bb) return bb.x; }
  // 2) 진화 (공격력 높은 쪽 먼저)
  const evo = by('evolve').sort((a, b) => aiMaxPotential(card(st, b.a.iid)) - aiMaxPotential(card(st, a.a.iid)));
  if (evo.length) return evo[0];
  // 3) 이상한사탕 / 서치 아이템 / 드로우 아이템
  let o;
  if ((o = it(cl => cl.candy))) return o.x;
  if ((o = it((cl, c) => cl.search && !cl.gust && !cl.discE && !cl.heal && aiDeckSafe(st, p, fxOfCard(c))))) return o.x;
  if ((o = it((cl, c) => cl.draw && !cl.gust && aiDeckSafe(st, p, fxOfCard(c))))) return o.x;
  // 4) 특성 (드로우/서치/가속) — 자해·차례 종료 특성 제외
  for (const x of by('ability')) {
    const f = findSlot(st, x.a.sid); const ab = topCard(st, f.slot).ab[x.a.idx]; const fx = fxOfAb(ab); const ops = aiOps(fx);
    if (ops.some(o => ['self', 'koSelf', 'endturn', 'slotToDeck', 'scoop'].includes(o)) && !(ops.includes('draw') && P.hand.length <= 2)) continue;
    if (!aiDeckSafe(st, p, fx)) continue;
    return x;
  }
  // 5) 서포트
  const sups = trs.filter(o => isSupporter(o.c));
  const kb = A && O.bench.find(b => { const pl = aiBestAtk(st, A, b, st.flags.energy ? 0 : 1); return pl.d >= aiHpLeft(st, b); });
  const gustGood = kb && !koNow() && !st.flags.attacked;
  if (sups.length && !st.flags.supporter) {
    const g = sups.find(o => o.cl.gust); if (g && gustGood) return g.x;
    const dr = sups.filter(o => (o.cl.draw || o.cl.search) && !o.cl.gust && aiDeckSafe(st, p, fxOfCard(o.c)));
    dr.sort((a, b) => aiNetDraw(st, p, fxOfCard(b.c)) - aiNetDraw(st, p, fxOfCard(a.c)));
    if (dr.length && P.hand.length <= 7) return dr[0].x;
    const other = sups.find(o => !o.cl.gust && !o.cl.manual && !o.cl.draw);
    if (other && P.hand.length <= 4) return other.x;
  }
  // 6) 아이템 게스트(캐처류): 벤치를 기절시킬 수 있을 때
  if ((o = it(cl => cl.gust)) && gustGood) return o.x;
  if ((o = it(cl => cl.discE)) && D && D.en.length >= 2) return o.x;
  if ((o = it(cl => cl.heal)) && A && A.dmg >= 60) return o.x;
  // 7) 스타디움
  const stads = trs.filter(o => isStadium(o.c));
  if (stads.length && (!st.stadium || ownerOf(st.stadium.iid) !== p)) return stads[0].x;
  // 8) 주력 공격수 계획에 따라 에너지/도구
  const plan = aiPlan(st, p, !st.flags.energy);
  const ens = by('attachEnergy');
  if (ens.length) {
    let best = null;
    for (const x of ens) {
      const f = findSlot(st, x.a.sid); const sl = f.slot; const c = topCard(st, sl); const e = card(st, x.a.iid);
      const et = isBasicEnergy(e) ? (e.t || 'C') : '*';
      let v = -1;
      for (const atk of (c.at || [])) {
        const before = aiDeficit(st, sl, atk[1]), after = aiDeficit(st, sl, atk[1], et);
        if (before > 0 && after < before) v = Math.max(v, aiAtkBase(atk) / 10 + (after === 0 ? 24 : 10 / after));
      }
      if (v < 0) continue;
      if (plan && plan.sid === sl.sid) v += 60;
      v += sl.en.length * 6 + (sl === A ? 5 : 0);
      if (!best || v > best.v) best = { x, v };
    }
    if (best) return best.x;
  }
  const tools = by('attachTool');
  if (tools.length) { const t = tools.find(x => plan && x.a.sid === plan.sid) || tools.find(x => A && x.a.sid === A.sid) || tools[0]; return t; }
  // 스타디움 효과: 이득이 확실한 것(드로우·서치·회복)만, 패를 덱으로 되돌리는 효과는 쓰지 않음
  for (const x of by('stadiumUse')) {
    const fx = fxOfCard(card(st, st.stadium.iid)); const ops = aiOps(fx);
    if (ops.includes('endturn') || /get hand/.test(fx) || /(^|;)\s*hand /.test(fx)) continue;
    if (ops.some(o => ['draw', 'get', 'heal'].includes(o)) && aiDeckSafe(st, p, fx)) return x;
  }
  // 9) 후퇴/교체: 계획한 공격수가 벤치에 있고 지금 공격 가능하면
  if (A && plan && !plan.active && plan.d0 === 0 && !(A.cond.slp || A.cond.par)) {
    const myA = D ? aiBestAtk(st, A, D, 0) : { d: 0 };
    if (plan.ko || plan.dmg >= myA.d + 30) {
      const rs = by('retreat').find(x => x.a.sid === plan.sid && aiBestAtk(x.ns, x.ns.players[p].active, x.ns.players[1 - p].active || x.ns.players[p].active, 0).d > 0);
      if (rs) return rs;
      const sw = it(cl => cl.switch && !cl.gust); if (sw) return sw.x;
    }
  }
  if (A && (A.cond.slp || A.cond.par) && plan && !plan.active) { const sw = it(cl => cl.switch && !cl.gust); if (sw) return sw.x; }
  // 10) 공격: 기절 우선, 아니면 최대 데미지, 데미지 0이면 유틸 기술
  if (atks.length) {
    let best = null;
    for (const x of atks) {
      const src = x.a.from ? (findSlot(st, x.a.from) || {}).slot : A; if (!src) continue;
      const atk = topCard(st, src).at[x.a.idx]; const fx = fxOfAtk(atk);
      const o = aiOutcome(st, aiSettle(x.ns, 12), p);
      const util = aiOps(fx).some(o => ['get', 'draw', 'evoFromDeck', 'benchSelf', 'moveE', 'cond', 'heal', 'attach', 'getE'].includes(o)) ? 18 : 0;
      const selfCost = /discE \S+ A/.test(fx) ? 14 : 0;
      const v = o.win ? 1e6 : o.pr * 700 + o.d - o.lost * 500 - o.self * 0.3 + util - selfCost;
      if (!best || v > best.v) best = { x, v };
    }
    if (best && best.v > 0) return best.x;
  }
  return cands.find(x => x.a.type === 'endTurn') || cands[0];
}

/* ---------- 초급 ---------- */
function aiRandomPolicy(st, p, cands) {
  const W = { toBench: 3, evolve: 3, attachEnergy: 2.5, attachTool: 1, trainer: 1.6, ability: 1.2, abilityHand: 1, stadiumUse: .5, retreat: .25, attack: 1.8, endTurn: .7 };
  const P = st.players[p];
  if (P.bench.length >= 3) W.toBench = .8;
  let tot = 0; const w = cands.map(x => { const v = W[x.a.type] || .5; tot += v; return v; });
  let r = Math.random() * tot;
  for (let i = 0; i < cands.length; i++) { r -= w[i]; if (r <= 0) return cands[i]; }
  return cands[cands.length - 1];
}

/* ---------- 시뮬레이션 ---------- */
// 프롬프트·프라이즈·다음 포켓몬 등을 휴리스틱으로 처리하며 진행 (누가 고르든)
function aiSettle(st, guard) {
  let n = 0;
  while (n++ < (guard || 25)) {
    if (st.phase === 'over') return st;
    if (st.prompt) { const q = st.prompt.p; const ans = aiPromptAnswers(st, q, 2)[0]; const ns = aiTry(st, q, ans) || aiTry(st, q, { type: 'cancelFx' }); if (!ns) return st; st = ns; continue; }
    if (st.phase !== 'play') return st;
    let moved = false;
    for (const q of [0, 1]) {
      const Q = st.players[q];
      if (Q.pend > 0 && Q.prizes.length) { st = aiTry(st, q, { type: 'takePrize', p: q, idx: 0 }) || st; moved = true; break; }
      if (!Q.active && Q.bench.length) { const best = aiBestPromote(st, q); st = aiTry(st, q, { type: 'promote', sid: best }) || st; moved = true; break; }
    }
    if (!moved) return st;
  }
  return st;
}
function aiBestPromote(st, q) {
  const Q = st.players[q], O = st.players[1 - q];
  let best = null;
  for (const b of Q.bench) {
    const d = O.active ? aiBestAtk(st, b, O.active, 1).d : aiMaxPotential(topCard(st, b));
    const v = d + aiHpLeft(st, b) / 6 - retreatCost(st, b) * 4 + (O.active && d >= aiHpLeft(st, O.active) ? 60 : 0);
    if (!best || v > best.v) best = { sid: b.sid, v };
  }
  return best ? best.sid : Q.bench[0].sid;
}
// 현재 차례를 중급 정책으로 끝까지 진행
function aiRollout(st, p, limit) {
  let n = 0; const sig = {};
  st = aiSettle(st);
  while (n++ < (limit || 30) && st.phase === 'play' && st.cur === p) {
    st = aiSettle(st);
    if (st.phase !== 'play' || st.cur !== p) break;
    if (st.flags.attacked && !canAttackAgain(st, p)) { st = aiTry(st, p, { type: 'endTurn' }) || st; break; }
    const cands = aiCandidates(st, p).filter(x => { const k = JSON.stringify(x.a); return (sig[k] || 0) < 2; });
    if (!cands.length) break;
    const x = aiHeuristic(st, p, cands); sig[JSON.stringify(x.a)] = (sig[JSON.stringify(x.a)] || 0) + 1;
    st = x.ns;
  }
  st = aiSettle(st);
  if (st.phase === 'play' && st.cur === p) st = aiTry(st, p, { type: 'endTurn' }) || st;
  return aiSettle(st);
}
function aiScoreAfter(ns, p, deep) {
  const f0 = AI.fast; AI.fast = !!AI.rollFast;
  try { return aiScoreAfter0(ns, p, deep); } finally { AI.fast = f0; }
}
function aiScoreAfter0(ns, p, deep) {
  ns = aiSettle(ns);
  const end = aiRollout(ns, p, 24);
  if (!deep || end.phase !== 'play' || end.cur === p) return aiEval(end, p);
  // 최상급: 상대의 다음 차례를 (가정한 패로) 진행해 본 뒤 평가 — 반격까지 고려
  const after = aiRollout(end, 1 - p, 24);
  return 0.35 * aiEval(end, p) + 0.65 * aiEval(after, p);
}

/* ---------- 결정 ---------- */
function aiMain(st, p, lvl) {
  const cands = aiCandidates(st, p);
  if (!cands.length) return { type: 'endTurn' };
  if (lvl <= 1) return aiRandomPolicy(st, p, cands).a;
  if (lvl === 2) return aiHeuristic(st, p, cands).a;
  // 상급/최상급: 시뮬레이션 평가
  // 최상급: 숨은 정보 가정을 여러 번(평균) — 상대 차례 예측은 판단을 흐려서 쓰지 않고, 대신 가정 횟수를 늘림
  const samples = lvl >= 4 ? 3 : 1, deep = false, HB = lvl >= 4 ? 25 : 15;
  const t0 = Date.now(), budget = lvl >= 4 ? 2000 : 700;
  const hint = aiHeuristic(st, p, cands).a;
  const scored = [];
  // 휴리스틱 1순위를 먼저 평가 → 시간 초과 시에도 안전
  const order = cands.slice().sort((x, y) => (JSON.stringify(y.a) === JSON.stringify(hint)) - (JSON.stringify(x.a) === JSON.stringify(hint)));
  for (const x of order) {
    if (Date.now() - t0 > budget && scored.length) break;
    let tot = 0;
    for (let k = 0; k < samples; k++) {
      const base = k === 0 && samples === 1 ? aiDeterminize(st, p) : aiDeterminize(st, p);
      const ns = aiTry(base, p, x.a); if (!ns) { tot += -1e5; continue; }
      tot += aiScoreAfter(ns, p, deep);
    }
    let v = tot / samples;
    if (JSON.stringify(x.a) === JSON.stringify(hint)) v += HB; // 중급 판단(덱 운영 계획)을 기본으로 신뢰 — 시뮬레이션이 확실히 더 좋다고 할 때만 바꿈
    if (x.a.type === 'endTurn') v -= 2;
    scored.push({ a: x.a, v });
  }
  scored.sort((a, b) => b.v - a.v);
  // 최상급: 상위 후보 몇 개를 더 많은 가정으로 다시 평가 (운에 덜 흔들리게)
  if (lvl >= 4 && scored.length > 1 && scored[0].a.type !== 'endTurn') {
    const top = scored.slice(0, 3);
    for (const x of top) {
      let tot = x.v * samples, n = samples;
      const hb = JSON.stringify(x.a) === JSON.stringify(hint) ? HB : 0;
      tot -= hb * samples;
      for (let k = 0; k < 4 && Date.now() - t0 < budget * 1.6; k++) { const ns = aiTry(aiDeterminize(st, p), p, x.a); if (!ns) continue; tot += aiScoreAfter(ns, p, deep); n++; }
      x.v = tot / n + hb;
    }
    top.sort((a, b) => b.v - a.v);
    return top[0].a;
  }
  return scored[0].a;
}
function aiAnswer(st, p, lvl) {
  const pr0 = st.prompt;
  if (AI.memo && pr0.kind === 'slots' && pr0.options.join(',') === AI.memo.opts && lvl >= 2) { const m = AI.memo; AI.memo = null; return { type: 'answer', id: pr0.id, v: m.v }; }
  AI.memo = null;
  const opts = aiPromptAnswers(st, p, lvl);
  if (lvl === 2 && (pr0.kind === 'trig' || pr0.kind === 'choose') && opts.length > 1 && st.cur === p && st.phase === 'play') {
    let best = null;
    for (const a of opts) {
      const v = aiSeeded(() => { const base = aiDeterminize(st, p); const ns = aiTry(base, p, a); if (!ns) return -1e9; const s2 = aiSettle(ns, 12); return aiEval(s2, p) + 0.6 * aiAtkVal(base, s2, p, true); });
      if (!best || v > best.v + 1) best = { a, v };
    }
    return best.a;
  }
  if (lvl <= 1) { const pr = st.prompt; if (pr.kind === 'cards') { const sel = aiShuffle(pr.sel.slice()); const n = pr.min + aiRand(pr.max - pr.min + 1); return { type: 'answer', id: pr.id, v: sel.slice(0, n) }; } return aiPick(opts); }
  if (lvl === 2 || opts.length === 1) return opts[0];
  // 상급+: 각 응답을 시뮬레이션해 고름
  const deep = false, samples = lvl >= 4 ? 3 : 1; let best = null;
  const t0 = Date.now();
  for (const a of opts.slice(0, lvl >= 4 ? 8 : 4)) {
    if (best && Date.now() - t0 > 900) break;
    let tot = 0;
    for (let k = 0; k < samples; k++) {
      const ns = aiTry(aiDeterminize(st, p), p, a); if (!ns) { tot -= 1e5; continue; }
      const me = ns.cur === p && ns.phase === 'play';
      tot += me ? aiScoreAfter(ns, p, deep) : aiEval(aiSettle(ns), p, deep);
    }
    const v = tot / samples + (a === opts[0] ? 2 : 0);
    if (!best || v > best.v) best = { a, v };
  }
  return best.a;
}
function aiSetup(st, p, lvl) {
  const P = st.players[p];
  if (P.ready) return null;
  if (P.bonus > 0 && (lvl > 1 || Math.random() < .7)) return { type: 'bonusDraw', p };
  const basics = P.hand.filter(i => card(st, i).s === 'P' && isBasicPk(card(st, i)));
  if (!P.active) {
    let pick;
    if (lvl <= 1) pick = aiPick(basics);
    else {
      // 시작 포켓몬: 후퇴 비용 낮고 HP 높으며, 진화 라인의 핵심(진화 카드가 패에 있는)은 벤치로
      const prof = aiProf(st, p);
      const sc = basics.map(i => { const c = card(st, i); const evoInHand = P.hand.some(h => card(st, h).f === c.n); const li = prof.lead.indexOf(c.n); return { i, v: (c.hp || 0) / 10 - (c.rc || 0) * 6 + (isEx(c) ? -4 : 0) - (evoInHand ? 5 : 0) + (c.at || []).some(a => a[1].length <= 1 && aiOps(fxOfAtk(a)).some(o => ['get', 'draw', 'benchSelf'].includes(o))) * 8 + (li >= 0 ? 30 - li * 6 : 0) - (prof.avoid.has(c.n) ? 15 : 0) }; });
      sc.sort((a, b) => b.v - a.v); pick = sc[0].i;
    }
    return { type: 'toActive', iid: pick };
  }
  const maxB = lvl <= 1 ? 2 + aiRand(3) : 5;
  if (P.bench.length < Math.min(maxB, benchMaxOf(st, p))) {
    let b = null;
    if (lvl <= 1) b = basics.find(i => i);
    else { let bv = -1e9; for (const i of basics) { const v = aiBenchVal(st, p, card(st, i)); if (v > bv) { bv = v; b = i; } } if (bv < Math.min(20, aiBenchThreshold(st, p))) b = null; }
    if (b) return { type: 'toBench', iid: b };
  }
  return { type: 'ready', p };
}
function aiAction(st, p, lvl) {
  if (!st || st.phase === 'over') return null;
  try {
    if (st.prompt) return st.prompt.p === p ? aiAnswer(st, p, lvl) : null;
    if (st.phase === 'toss') return st.tossWinner === p ? { type: 'chooseFirst', first: lvl <= 1 ? aiRand(2) : p } : null;
    if (st.phase === 'setup') return aiSetup(st, p, lvl);
    if (st.phase !== 'play') return null;
    const P = st.players[p], O = st.players[1 - p];
    if (P.pend > 0 && P.prizes.length) return { type: 'takePrize', p, idx: aiRand(P.prizes.length) };
    if (!P.active && P.bench.length) return { type: 'promote', sid: lvl <= 1 ? aiPick(P.bench).sid : aiBestPromote(st, p) };
    if (st.cur !== p) return null;
    if (O.pend > 0 || (!O.active && O.bench.length)) return null; // 상대가 프라이즈/새 포켓몬을 낼 때까지 대기
    if (st.flags.attacked && !canAttackAgain(st, p)) return { type: 'endTurn' };
    // 한 차례에 너무 많은 행동 방지
    const k = st.turn + ':' + p; AI.cache[k] = (AI.cache[k] || 0) + 1;
    if (AI.cache[k] > 60) return { type: 'endTurn' };
    if (lvl >= 2) aiRefreshEst(st, p);
    return aiMain(st, p, lvl);
  } catch (e) {
    console.error('AI error', e);
    if (st.prompt && st.prompt.p === p) return { type: 'cancelFx' };
    if (st.phase === 'play' && st.cur === p) return { type: 'endTurn' };
    return null;
  }
}
