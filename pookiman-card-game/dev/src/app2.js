/* ===== 덱 빌더 ===== */
const Builder = {
  deck: { id: null, name: '새 덱', cards: [] },
  f: { q: '', kind: '', sub: '', type: '', reg: '', set: '', ra: '', uniq: true, sort: 'new' }, page: 0, per: 48, dirty: false, pv: {},
  load(d) { this.deck = { id: d.id, name: d.name, cards: d.cards.map(x => x.slice()) }; this.dirty = false; },
  qty(id) { const x = this.deck.cards.find(c => c[0] === id); return x ? x[1] : 0; },
  gqty(id) { const g = new Set(groupOf(id).map(c => c.i)); return this.deck.cards.filter(([i]) => g.has(i)).reduce((s, x) => s + x[1], 0); },
  nameQty(n) { return this.deck.cards.filter(([id]) => DB[id].n === n).reduce((s, x) => s + x[1], 0); },
  add(id, d = 1) {
    const c = DB[id]; const x = this.deck.cards.find(k => k[0] === id);
    if (d > 0 && !isBasicEnergy(c) && this.nameQty(c.n) >= 4) { toast(`같은 이름의 카드는 4장까지예요: ${esc(cname(c))}`, 'err'); return; }
    if (d > 0 && has(c, 'ACE SPEC') && this.deck.cards.some(([i]) => has(DB[i], 'ACE SPEC'))) { toast('ACE SPEC은 덱에 1장만 넣을 수 있어요', 'err'); return; }
    if (x) { x[1] += d; if (x[1] <= 0) this.deck.cards.splice(this.deck.cards.indexOf(x), 1); }
    else if (d > 0) this.deck.cards.push([id, d]);
    this.dirty = true; renderDeckSide(); refreshCounts();
  }
};
/* 같은 카드의 다른 등급(일러스트)을 하나로 묶음 — 게임 데이터는 모두 같음 */
const GROUPS = {};
for (const c of CDB.cards) (GROUPS[c.gi || c.i] = GROUPS[c.gi || c.i] || []).push(c);
const raRank = c => { const i = RA_ORDER.indexOf(c.ra); return i < 0 ? 99 : i; };
for (const g in GROUPS) GROUPS[g].sort((a, b) => raRank(a) - raRank(b) || Object.keys(SETS).indexOf(a.e) - Object.keys(SETS).indexOf(b.e));
const groupOf = id => GROUPS[(DB[id] && DB[id].gi) || id] || [DB[id]];
const RA_FILTER = [['C', 'C·U'], ['R', 'R·RR'], ['AR', 'AR'], ['SR', 'SR'], ['SAR', 'SAR'], ['UR', 'UR·MUR'], ['ACE', 'ACE'], ['PR', '프로모']];
const raMatch = (c, f) => !f || (f === 'C' ? /^(C|U)$/.test(c.ra) : f === 'R' ? /^(R|RR)$/.test(c.ra) : f === 'UR' ? /^(UR|MUR)$/.test(c.ra) : c.ra === f);
function shownPrint(g) {
  const f = Builder.f, l = GROUPS[g];
  const pick = Builder.pv[g] && l.find(c => c.i === Builder.pv[g] && raMatch(c, f.ra) && (!f.set || c.e === f.set));
  return pick || l.find(c => raMatch(c, f.ra) && (!f.set || c.e === f.set) && (!f.reg || c.m === f.reg)) || l[0];
}
const KINDS = [['', '전체'], ['P', '포켓몬'], ['T', '트레이너스'], ['E', '에너지']];
const SUBS = { P: [['Basic', '기본'], ['Stage 1', '1진화'], ['Stage 2', '2진화'], ['ex', 'ex'], ['MEGA', '메가'], ['Tera', '테라스탈'], ['Ancient', '고대'], ['Future', '미래']], T: [['Item', '아이템'], ['Supporter', '서포트'], ['Pokémon Tool', '도구'], ['Stadium', '스타디움'], ['ACE SPEC', 'ACE SPEC']], E: [['Basic', '기본'], ['Special', '특수']] };
function filtered() {
  const f = Builder.f, q = f.q.trim().toLowerCase();
  let l = CDB.cards.filter(c => {
    if (f.kind && c.s !== f.kind) return false;
    if (f.sub) { if (f.sub === 'Item') { if (!isItem(c)) return false; } else if (!has(c, f.sub)) return false; }
    if (f.type && !((c.t || '').includes(f.type))) return false;
    if (f.reg && c.m !== f.reg) return false;
    if (f.set && c.e !== f.set) return false;
    if (f.ra && !raMatch(c, f.ra)) return false;
    if (q) {
      const hay = c._hay || (c._hay = (c.n + ' ' + (c.k || '') + ' ' + (c.at || []).map(a => a[0] + ' ' + (a[4] || '') + ' ' + a[3] + ' ' + koOfAtk(a)).join(' ') + ' ' + (c.ab || []).map(a => a[0] + ' ' + (a[2] || '') + ' ' + koOfAb(a)).join(' ') + ' ' + (c.s !== 'P' ? koOfCard(c) : '')).toLowerCase());
      const nm = c._nm || (c._nm = (c.n + ' ' + (c.k || '') + ' ' + (c.a || '')).toLowerCase().replace(/[\s·.\-']/g, ''));
      c._nh = nm.includes(q.replace(/[\s·.\-']/g, ''));
      if (!c._nh && !q.split(/\s+/).every(w => hay.includes(w) || nm.includes(w) || (c.a || '').toLowerCase().includes(w))) return false;
    }
    return true;
  });
  if (f.uniq) {
    const seen = new Set();
    l = l.filter(c => { const k = c.gi || c.i; if (seen.has(k)) return false; seen.add(k); return true; }).map(c => shownPrint(c.gi || c.i));
  }
  const so = { P: 0, T: 1, E: 2 }, order = Object.keys(SETS);
  if (f.sort === 'name') l.sort((a, b) => cname(a).localeCompare(cname(b), 'ko'));
  else if (f.sort === 'hp') l.sort((a, b) => (b.hp || 0) - (a.hp || 0));
  else if (f.sort === 'new') l = l.slice().reverse().sort((a, b) => so[a.s] - so[b.s]);
  if (q) l = l.filter(c => c._nh).concat(l.filter(c => !c._nh));
  return l;
}
function renderBuilder() {
  const f = Builder.f;
  const nf = [f.kind, f.sub, f.type, f.reg, f.set, f.ra].filter(Boolean).length;
  const setOpts = Object.entries(SETS).reverse().map(([id, s]) => `<option value="${id}" ${f.set === id ? 'selected' : ''}>${esc(s[0])} (${esc(s[1] || id)})</option>`).join('');
  $('#builder').innerHTML = `<div class="bmain">
    <div class="btop">
      <button class="sm" id="b-home">‹ 로비</button>
      <input type="search" id="b-q" placeholder="카드 이름(한/영)·기술·효과 검색" value="${esc(f.q)}">
      <button class="sm bfbtn ${Builder.fopen ? 'on' : ''}" id="b-fbtn" aria-expanded="${!!Builder.fopen}">필터${nf ? ` <b>${nf}</b>` : ''} ${Builder.fopen ? '▴' : '▾'}</button>
      <div class="bfil ${Builder.fopen ? 'open' : ''}">
      <select id="b-set" style="max-width:220px"><option value="">모든 확장팩</option>${setOpts}</select>
      <select id="b-sort"><option value="new" ${f.sort === 'new' ? 'selected' : ''}>종류·최신순</option><option value="name" ${f.sort === 'name' ? 'selected' : ''}>이름순</option><option value="hp" ${f.sort === 'hp' ? 'selected' : ''}>HP 높은순</option></select>
      <div class="chips">${KINDS.map(([k, l]) => `<button class="chip ${f.kind === k ? 'on' : ''}" data-kind="${k}">${l}</button>`).join('')}</div>
      <div class="chips">${(SUBS[f.kind] || []).map(([k, l]) => `<button class="chip ${f.sub === k ? 'on' : ''}" data-sub="${k}">${l}</button>`).join('')}</div>
      <div class="chips">${'GRWLPFDMNC'.split('').map(t => `<button class="chip ${f.type === t ? 'on' : ''}" data-type="${t}" title="${TYPE_KO[t]}">${eIcon(t)}</button>`).join('')}</div>
      <div class="chips">${['H', 'I', 'J'].map(r => `<button class="chip ${f.reg === r ? 'on' : ''}" data-reg="${r}">${r}</button>`).join('')}<button class="chip ${f.uniq ? '' : 'on'}" id="b-uniq" title="등급(일러스트)별 카드를 따로따로 보여 줘요">일러스트 펼치기</button></div>
      <div class="chips" aria-label="등급">${RA_FILTER.map(([k, l]) => `<button class="chip rchip ${f.ra === k ? 'on' : ''}" data-ra="${k}"><span class="rar r-${k}">${l}</span></button>`).join('')}</div>
      ${nf ? '<button class="sm" id="b-freset">필터 초기화</button>' : ''}</div>
    </div>
    <div class="grid" id="b-grid"></div><div class="pager" id="b-pager"></div></div>
  <aside class="bside"><div class="bhead">
      <input id="b-name" value="${esc(Builder.deck.name)}" aria-label="덱 이름">
      <div style="display:flex;align-items:center;gap:10px;justify-content:space-between"><span id="b-count" class="dcount"></span><select id="b-load" style="flex:1"><option value="">덱 불러오기…</option>${deckOptions('')}</select></div>
      <div class="errs" id="b-errs"></div></div>
    <div class="dlist" id="b-list"></div>
    <div class="bfoot"><button class="pri" id="b-save">저장</button><button id="b-new">새 덱</button><button id="b-imp">가져오기</button><button id="b-exp">내보내기</button><button id="b-test">이 덱으로 연습</button><button class="dang" id="b-del">삭제</button></div></aside>
  <nav class="btabs" aria-label="덱 빌더 화면"><button id="bt-cards" class="${Builder.tab !== 'deck' ? 'on' : ''}">🃏 카드 찾기</button><button id="bt-deck" class="${Builder.tab === 'deck' ? 'on' : ''}">📋 내 덱 <b id="bt-n">0</b>/60</button></nav>`;
  $('#builder').classList.toggle('tab-deck', Builder.tab === 'deck');
  $('#bt-cards').onclick = () => { Builder.tab = 'cards'; $('#builder').classList.remove('tab-deck'); $('#bt-cards').classList.add('on'); $('#bt-deck').classList.remove('on'); };
  $('#bt-deck').onclick = () => { Builder.tab = 'deck'; $('#builder').classList.add('tab-deck'); $('#bt-deck').classList.add('on'); $('#bt-cards').classList.remove('on'); };
  $('#b-fbtn').onclick = () => { Builder.fopen = !Builder.fopen; renderBuilder(); };
  if ($('#b-freset')) $('#b-freset').onclick = () => { Object.assign(f, { q: '', kind: '', sub: '', type: '', reg: '', set: '', ra: '' }); renderBuilder(); };
  const re = () => { Builder.page = 0; renderGrid(); };
  let qt; $('#b-q').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { f.q = e.target.value; re(); }, 180); };
  $('#b-set').onchange = e => { f.set = e.target.value; re(); };
  $('#b-sort').onchange = e => { f.sort = e.target.value; re(); };
  $$('[data-kind]').forEach(b => b.onclick = () => { f.kind = b.dataset.kind; f.sub = ''; renderBuilder(); });
  $$('[data-sub]').forEach(b => b.onclick = () => { f.sub = f.sub === b.dataset.sub ? '' : b.dataset.sub; renderBuilder(); });
  $$('[data-type]').forEach(b => b.onclick = () => { f.type = f.type === b.dataset.type ? '' : b.dataset.type; renderBuilder(); });
  $$('[data-reg]').forEach(b => b.onclick = () => { f.reg = f.reg === b.dataset.reg ? '' : b.dataset.reg; renderBuilder(); });
  $('#b-uniq').onclick = () => { f.uniq = !f.uniq; renderBuilder(); };
  $$('[data-ra]').forEach(b => b.onclick = () => { f.ra = f.ra === b.dataset.ra ? '' : b.dataset.ra; renderBuilder(); });
  $('#b-home').onclick = () => { if (Builder.dirty && Builder.deck.cards.length) ask('저장하지 않은 변경', '저장하지 않고 로비로 갈까요?', '나가기', () => show('home'), 'dang'); else show('home'); };
  $('#b-name').oninput = e => { Builder.deck.name = e.target.value; Builder.dirty = true; };
  $('#b-load').onchange = e => { const d = deckById(e.target.value); if (!d) return; Builder.load(d.meta ? { id: null, name: d.name + ' (복사)', cards: d.cards } : d); renderBuilder(); };
  $('#b-save').onclick = saveBuilderDeck;
  $('#b-new').onclick = () => { Builder.load({ id: null, name: '새 덱', cards: [] }); renderBuilder(); };
  $('#b-imp').onclick = importDialog;
  $('#b-exp').onclick = () => copyText(exportDeck(Builder.deck));
  $('#b-test').onclick = () => { const d = { name: Builder.deck.name, cards: Builder.deck.cards }; startSolo(d, META[Math.floor(Math.random() * META.length)]); };
  $('#b-del').onclick = () => { const id = Builder.deck.id; if (!id) { toast('저장된 덱이 아니에요'); return; } ask('덱 삭제', `"${esc(Builder.deck.name)}" 덱을 삭제할까요?`, '삭제', () => { MYDECKS = MYDECKS.filter(d => d.id !== id); saveDecks(); Builder.load({ id: null, name: '새 덱', cards: [] }); renderBuilder(); }, 'dang'); };
  renderGrid(); renderDeckSide();
}
function saveBuilderDeck() {
  const d = Builder.deck; d.name = (d.name || '').trim() || '이름 없는 덱';
  if (!d.id) { d.id = 'd' + Date.now().toString(36); MYDECKS.unshift({ id: d.id, name: d.name, cards: d.cards.map(x => x.slice()) }); }
  else { const x = MYDECKS.find(k => k.id === d.id); if (x) { x.name = d.name; x.cards = d.cards.map(k => k.slice()); } }
  saveDecks(); Builder.dirty = false; toast(`저장했어요: ${esc(d.name)}`);
  const sel = $('#b-load'); if (sel) sel.innerHTML = `<option value="">덱 불러오기…</option>${deckOptions('')}`;
}
function importDialog() {
  modal({ title: '덱 가져오기', html: `<p class="mute">PTCG Live나 Limitless에서 복사한 덱 리스트를 붙여 넣으세요. 예: <code>4 Dreepy TWM 128</code></p><textarea id="imp" style="width:100%;height:260px" placeholder="Pokémon: 20&#10;4 Dreepy TWM 128&#10;..."></textarea>`,
    buttons: [{ label: '취소' }, { label: '가져오기', cls: 'pri', fn: () => {
      const r = parseDeckText($('#imp').value);
      if (!r.cards.length) { toast('카드를 찾지 못했어요', 'err'); return false; }
      Builder.load({ id: null, name: '가져온 덱', cards: r.cards }); Builder.dirty = true; renderBuilder();
      if (r.bad.length) modal({ title: '일부 줄을 못 읽었어요', html: `<div class="errs">${r.bad.map(esc).join('<br>')}</div>`, buttons: [{ label: '확인' }] });
      else toast(`${deckCount(Builder.deck)}장 가져왔어요`);
    } }] });
}
function renderGrid() {
  const l = filtered(), B = Builder, pages = Math.max(1, Math.ceil(l.length / B.per));
  if (B.page >= pages) B.page = pages - 1;
  const items = l.slice(B.page * B.per, (B.page + 1) * B.per);
  $('#b-grid').innerHTML = items.length ? items.map(c => {
    const q = B.gqty(c.i), set = SETS[c.e] || ['', ''], g = groupOf(c.i);
    const dup = {}; for (const x of g) dup[x.ra] = (dup[x.ra] || 0) + 1;
    const chips = B.f.uniq && g.length > 1 ? `<div class="rsel" role="group" aria-label="등급 선택">${g.map(x => { const n = B.qty(x.i); return `<button class="rc ${x.i === c.i ? 'on' : ''}" data-pv="${x.gi || x.i}|${x.i}" title="${esc(RA_KO[x.ra] || x.ra || '')} · ${esc((SETS[x.e] || [''])[0])} ${esc(x.no)}"><span class="rar r-${x.ra}">${x.ra || '–'}${dup[x.ra] > 1 ? `<small>${esc((SETS[x.e] || ['', ''])[1] || x.e)}</small>` : ''}</span>${n ? `<i>${n}</i>` : ''}</button>`; }).join('')}</div>` : '';
    return `<div class="gi" data-gi="${c.gi || c.i}">${face(c.i, '', `data-add="${c.i}" title="클릭해서 덱에 추가"`)}${q ? `<span class="cnt">${q}</span>` : ''}
      <div class="meta"><b>${esc(cname(c))}</b><span>${rarTag(c)} ${esc(set[1] || c.e)} ${esc(c.no)}</span></div>${chips}
      <div class="gbtn"><button data-minus="${c.i}" aria-label="빼기">−</button><button data-info="${c.i}" aria-label="자세히">보기</button><button data-plus="${c.i}" aria-label="추가">＋</button></div></div>`;
  }).join('') : '<p class="mute">조건에 맞는 카드가 없어요.</p>';
  $('#b-pager').innerHTML = `<button class="sm" id="pg-prev" ${B.page ? '' : 'disabled'}>‹ 이전</button><span class="mute">${l.length.toLocaleString()}장 · ${B.page + 1}/${pages}</span><button class="sm" id="pg-next" ${B.page < pages - 1 ? '' : 'disabled'}>다음 ›</button>`;
  $('#pg-prev').onclick = () => { B.page--; renderGrid(); $('#b-grid').scrollTop = 0; };
  $('#pg-next').onclick = () => { B.page++; renderGrid(); $('#b-grid').scrollTop = 0; };
  $('#b-grid').onclick = e => {
    const pv = e.target.closest('[data-pv]'); if (pv) { const [g, id] = pv.dataset.pv.split('|'); B.pv[g] = id; renderGrid(); return; }
    const t = e.target.closest('[data-add],[data-plus],[data-minus],[data-info]'); if (!t) return;
    if (t.dataset.info) return showDetail(t.dataset.info);
    if (t.dataset.minus) { const id = t.dataset.minus; if (B.qty(id)) return B.add(id, -1); const o = groupOf(id).find(x => B.qty(x.i)); if (o) return B.add(o.i, -1); return; }
    B.add(t.dataset.add || t.dataset.plus, 1);
  };
}
function refreshCounts() {
  if (Builder.f.uniq) { const y = $('#b-grid').scrollTop; renderGrid(); $('#b-grid').scrollTop = y; return; }
  $$('#b-grid .gi').forEach(g => {
    const id = $('[data-add]', g).dataset.add, q = Builder.gqty(id); let s = $('.cnt', g);
    if (q && !s) { s = document.createElement('span'); s.className = 'cnt'; g.appendChild(s); }
    if (s) { if (q) s.textContent = q; else s.remove(); }
  });
}
function swapPrint(id) {
  const g = groupOf(id); if (g.length < 2) { toast('이 카드는 다른 등급이 없어요'); return; }
  modal({ title: `${esc(cname(DB[id]))} — 등급(일러스트) 바꾸기`, wide: true, html: `<p class="mute">같은 카드라서 기술·특성·효과는 모두 같아요. 덱에 들어간 ${Builder.qty(id)}장을 고른 등급으로 바꿔요.</p><div class="pgrid">${g.map(x => `<div class="pc ${x.i === id ? 'on' : ''}" data-sp="${x.i}">${face(x.i)}<div class="pcl">${rarTag(x)} <small>${esc((SETS[x.e] || ['', ''])[1] || x.e)} ${esc(x.no)}</small></div></div>`).join('')}</div>`, buttons: [{ label: '닫기' }],
    onOpen: m => m.addEventListener('click', e => { const t = e.target.closest('[data-sp]'); if (!t || t.dataset.sp === id) return; const d = Builder.deck, x = d.cards.find(k => k[0] === id); if (!x) return; const q = x[1]; d.cards.splice(d.cards.indexOf(x), 1); const y = d.cards.find(k => k[0] === t.dataset.sp); if (y) y[1] += q; else d.cards.push([t.dataset.sp, q]); Builder.dirty = true; Builder.pv[DB[id].gi || id] = t.dataset.sp; closeModal(); renderDeckSide(); refreshCounts(); toast(`${esc(cname(DB[id]))}: ${DB[t.dataset.sp].ra || ''} 일러스트로 바꿨어요`); }) });
}
function renderDeckSide() {
  const d = Builder.deck, v = validateDeck(d.cards);
  if ($('#bt-n')) { $('#bt-n').textContent = v.total; $('#bt-n').className = v.ok ? 'ok' : ''; }
  $('#b-count').textContent = `${v.total} / 60`; $('#b-count').className = 'dcount ' + (v.ok ? 'ok' : 'bad');
  $('#b-errs').innerHTML = v.errs.concat(v.warn).map(esc).join('<br>');
  const groups = [['P', '포켓몬'], ['T', '트레이너스'], ['E', '에너지']];
  $('#b-list').innerHTML = groups.map(([k, l]) => {
    const rows = d.cards.filter(([id]) => DB[id].s === k);
    if (!rows.length) return '';
    return `<h4>${l} ${rows.reduce((s, x) => s + x[1], 0)}</h4>` + rows.map(([id, q]) => { const c = DB[id], set = SETS[c.e] || ['', ''], multi = groupOf(id).length > 1; return `<div class="dl"><span class="q">${q}</span><span class="nm" data-info="${id}">${esc(cname(c))} <small>${esc(set[1] || '')} ${esc(c.no)}</small></span>${c.ra ? `<button class="rbtn" data-sw="${id}" ${multi ? '' : 'disabled'} title="${multi ? '등급(일러스트) 바꾸기' : '다른 등급 없음'}">${rarTag(c)}${multi ? '▾' : ''}</button>` : ''}<button data-m="${id}" aria-label="빼기">−</button><button data-p="${id}" aria-label="추가">＋</button></div>`; }).join('');
  }).join('') || '<p class="mute">왼쪽에서 카드를 눌러 추가하세요. 메타 덱을 불러와 고쳐 써도 좋아요.</p>';
  $('#b-list').onclick = e => { const t = e.target.closest('[data-m],[data-p],[data-info],[data-sw]'); if (!t) return; if (t.dataset.sw) return swapPrint(t.dataset.sw); if (t.dataset.info) showDetail(t.dataset.info); else Builder.add(t.dataset.m || t.dataset.p, t.dataset.m ? -1 : 1); };
}
