/* ===== 공통 유틸 ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
const CDB = window.CARD_DB;
initDB(CDB.cards, CDB.tx);
const BY_NAME = {};
for (const c of CDB.cards) (BY_NAME[c.n] = BY_NAME[c.n] || []).push(c);
const SETS = CDB.sets;
const CODE2SET = {};
for (const id in SETS) { const code = SETS[id][1]; if (code) (CODE2SET[code] = CODE2SET[code] || []).push(id); }
CODE2SET.MEE = ['sve']; CODE2SET.SVE = ['sve']; CODE2SET.ENERGY = ['sve'];

const App = {
  screen: 'home', mode: null, me: 0, view: 0, st: null, hist: [], histBy: [], lastLog: 0, aiLv: 2, aiBusy: false, aiT: null,
  settings: Object.assign({ img: true, autoView: true, showOpp: false, name: '' }, LS.get('ptcgp-settings', {})),
  imgOK: null, pick: null, viewer: null, effect: null, peer: null, conn: null, decksUsed: null
};
const saveSettings = () => LS.set('ptcgp-settings', App.settings);

function toast(html, kind = '', ms = 3200) {
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = html; if (kind === 'err' && typeof sfx === 'function') sfx('error', { gap: .2 });
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), ms);
  while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
}
/* 모달: {title, html, wide, buttons:[{label, cls, fn(close)}], onOpen(box), onClose} */
function modal(o) {
  closeModal();
  const m = document.createElement('div'); m.id = 'modal';
  m.innerHTML = `<div class="mbox ${o.wide ? 'wide' : ''}" role="dialog" aria-modal="true"><h3>${o.title || ''}</h3><div class="mbody">${o.html || ''}</div>${o.buttons && o.buttons.length ? `<div class="mfoot">${o.buttons.map((b, i) => `<button data-mb="${i}" class="${b.cls || ''}">${b.label}</button>`).join('')}</div>` : ''}</div>`;
  document.body.appendChild(m);
  const close = () => { if (m.parentNode) { m.remove(); o.onClose && o.onClose(); } };
  m.addEventListener('pointerdown', e => { if (e.target === m && !o.sticky) close(); });
  $$('[data-mb]', m).forEach(b => b.onclick = () => { const bt = o.buttons[+b.dataset.mb]; if (bt.fn) { if (bt.fn(close, m) !== false) close(); } else close(); });
  o.onOpen && o.onOpen(m, close);
  const f = $('input,select,textarea', m); if (f) setTimeout(() => f.focus(), 30);
  return close;
}
function closeModal() { const m = $('#modal'); if (m) m.remove(); App.viewer = null; }
function ask(title, msg, okLabel, fn, cls = 'pri') { modal({ title, html: `<p>${msg}</p>`, buttons: [{ label: '취소' }, { label: okLabel, cls, fn }] }); }
function askNum(title, msg, def, fn) {
  modal({ title, html: `<p>${msg}</p><input id="numin" type="number" inputmode="numeric" value="${def}" style="width:100%">`, buttons: [{ label: '취소' }, { label: '확인', cls: 'pri', fn: () => { const v = parseInt($('#numin').value); if (isNaN(v)) return false; fn(v); } }],
    onOpen: (m, close) => { $('#numin', m).addEventListener('keydown', e => { if (e.key === 'Enter') { const v = parseInt(e.target.value); if (!isNaN(v)) { close(); fn(v); } } }); } });
}
/* 메뉴: items = [{h:'제목'} | {label, fn, cls, dis} | {row:[...]} | {hr:1}] */
function openMenu(x, y, items) {
  if (App.sheetCid) { const cid = App.sheetCid; App.sheetCid = null; return cardSheet(cid, items); }
  closeMenu();
  const m = document.createElement('div'); m.id = 'menu';
  const fns = [];
  const btn = it => { fns.push(it.fn); return `<button data-mi="${fns.length - 1}" class="${it.cls || ''}" ${it.dis ? 'disabled' : ''}>${it.label}</button>`; };
  m.innerHTML = items.filter(Boolean).map(it => it.h ? `<div class="mh">${it.h}</div>` : it.hr ? '<hr>' : it.row ? `<div class="row">${it.row.map(btn).join('')}</div>` : btn(it)).join('');
  document.body.appendChild(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(6, Math.min(x, innerWidth - r.width - 6)) + 'px';
  m.style.top = Math.max(6, Math.min(y, innerHeight - r.height - 6)) + 'px';
  $$('[data-mi]', m).forEach(b => b.onclick = e => { e.stopPropagation(); const f = fns[+b.dataset.mi]; closeMenu(); f && f(); });
  setTimeout(() => document.addEventListener('pointerdown', menuAway, true), 0);
}
function menuAway(e) { if (!e.target.closest('#menu')) closeMenu(); }
/* 휴대폰: 카드 보기와 할 수 있는 행동을 한 창(아래에서 올라오는 시트)에 */
function cardSheet(cid, items) {
  closeSheet(); closeMenu();
  const fns = [], btn = it => { fns.push(it.fn); return `<button data-si="${fns.length - 1}" class="${it.cls || ''}" ${it.dis ? 'disabled' : ''}>${it.label}</button>`; };
  const list = (items || []).filter(it => it && !(it.label && /카드 보기/.test(it.label)));
  const head = list[0] && list[0].h ? list.shift().h : '';
  const fmt = it => it.h ? `<div class="mh">${it.h}</div>` : it.hr ? '<hr>' : it.row ? `<div class="row">${it.row.map(btn).join('')}</div>` : btn(it);
  // 자주 쓰는 행동은 위에, 직접 조정(데미지·상태·이동)은 접어 둠
  const cut = list.findIndex(it => it.h || it.hr);
  const main = cut < 0 ? list : list.slice(0, cut), more = cut < 0 ? [] : list.slice(cut);
  while (more.length && more[more.length - 1].hr) more.pop();
  const acts = main.map(fmt).join('') + (more.length ? `<details class="sh-more"${main.length ? '' : ' open'}><summary>직접 조정 · 이동</summary>${more.map(fmt).join('')}</details>` : '');
  const el = document.createElement('div'); el.id = 'sheet';
  el.innerHTML = `<div class="sh-back"></div><div class="sh-panel" role="dialog" aria-modal="true" aria-label="카드 보기">
    <div class="sh-grab" aria-hidden="true"></div>
    ${head ? `<div class="sh-head">${head}</div>` : ''}
    <div class="sh-top"><div class="sh-card">${face(cid, '', 'style="--w:100%"').replace(imgURL(DB[cid]), imgURL(DB[cid], true))}</div><div class="sh-tx">${detailHTML(cid)}</div></div>
    ${acts ? `<div class="sh-acts">${acts}</div>` : ''}
    <button class="sh-x">닫기</button></div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  $$('[data-si]', el).forEach(b => b.onclick = e => { e.stopPropagation(); const f = fns[+b.dataset.si]; closeSheet(); f && f(); });
  const t0 = Date.now(); $('.sh-back', el).onclick = () => { if (Date.now() - t0 > 450) closeSheet(); }; $('.sh-x', el).onclick = closeSheet;
  // 아래로 쓸어내리면 닫힘
  const pn = $('.sh-panel', el); let y0 = null;
  pn.addEventListener('touchstart', e => { y0 = pn.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  pn.addEventListener('touchmove', e => { if (y0 != null) { const dy = e.touches[0].clientY - y0; if (dy > 0) pn.style.transform = `translateY(${dy}px)`; } }, { passive: true });
  pn.addEventListener('touchend', e => { if (y0 != null) { const dy = (e.changedTouches[0].clientY - y0); pn.style.transform = ''; if (dy > 90) closeSheet(); } y0 = null; });
}
function closeSheet() { const s = $('#sheet'); if (s) s.remove(); }
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
function closeMenu() { const m = $('#menu'); if (m) m.remove(); document.removeEventListener('pointerdown', menuAway, true); }

/* ===== 카드 표시 ===== */
function imgURL(c, large) {
  if (!c || !c.g) return '';
  const k = c.g[0], x = c.g.slice(1);
  if (k === 'p') return `https://images.pokemontcg.io/${x}${large ? '_hires' : ''}.png`;
  if (k === 't') return `https://assets.tcgdex.net/en/${x}/${large ? 'high' : 'low'}.webp`;
  return `https://images.scrydex.com/pokemon/${x}/${large ? 'large' : 'small'}`;
}
const STAGE_KO = { Basic: '기본', 'Stage 1': '1진화', 'Stage 2': '2진화' };
function stageLabel(c) {
  if (c.s === 'P') {
    const st = c.u.find(u => STAGE_KO[u]); const tags = [];
    if (has(c, 'MEGA')) tags.push('메가진화'); if (has(c, 'ex')) tags.push('ex'); if (has(c, 'Tera')) tags.push('테라스탈');
    if (has(c, 'Ancient')) tags.push('고대'); if (has(c, 'Future')) tags.push('미래');
    return [STAGE_KO[st] || '', ...tags].filter(Boolean).join(' · ');
  }
  if (c.s === 'T') return [isSupporter(c) ? '서포트' : isStadium(c) ? '스타디움' : isTool(c) ? '포켓몬의 도구' : '아이템', has(c, 'ACE SPEC') ? 'ACE SPEC' : ''].filter(Boolean).join(' · ');
  return isBasicEnergy(c) ? '기본 에너지' : ('특수 에너지' + (has(c, 'ACE SPEC') ? ' · ACE SPEC' : ''));
}
const eIcon = t => `<span class="ei t-${t}" title="${TYPE_KO[t] || ''}">${(TYPE_KO[t] || '?')[0]}</span>`;
const costHTML = s => `<span class="cost">${(s || '').split('').map(eIcon).join('') || '<span class="mute">–</span>'}</span>`;
const frameOf = c => c.s === 'P' ? 'fr-' + ((c.t || 'C')[0]) : c.s === 'E' ? (isBasicEnergy(c) ? 'fr-' + (c.t || 'C') : 'fr-sp') : 'fr-' + (isSupporter(c) ? 'sup' : isStadium(c) ? 'stad' : isTool(c) ? 'tool' : 'item');
window.IMGALT = {}; window.IMGBAD = new Set();
function face(cid, extra = '', attrs = '') {
  const c = DB[cid]; if (!c) return `<div class="cd back ${extra}" ${attrs}></div>`;
  let body;
  if (c.s === 'P') {
    body = `<div class="h"><b>${esc(cname(c))}</b><i>${c.hp}</i></div><div class="st">${stageLabel(c)}</div>` +
      (c.ab || []).map(a => `<div class="st">✨ ${esc(abName(a))}</div>`).join('') +
      (c.at || []).map(a => `<div class="ar">${costHTML(a[1])}<span>${esc(atkName(a))}</span><em>${esc(a[2])}</em></div>`).join('');
  } else if (c.s === 'E' && isBasicEnergy(c)) {
    body = `<div class="h"><b>${esc(cname(c))}</b></div><div class="big">${(TYPE_KO[c.t] || '?')[0]}</div>`;
  } else {
    body = `<div class="h"><b>${esc(cname(c))}</b></div><div class="st">${stageLabel(c)}</div><div class="tx">${esc(koOfCard(c).slice(0, 140))}</div>`;
  }
  let src = c.g ? imgURL(c) : ''; if (IMGALT[src]) src = IMGALT[src];
  const img = App.settings.img && App.imgOK !== false && src && !IMGBAD.has(src) ? `<img src="${src}" alt="" decoding="async" draggable="false"${c.g2 && src === imgURL(c) ? ` data-alt="${imgURL({ g: c.g2 })}" onerror="if(this.dataset.alt){IMGALT[this.getAttribute('src')]=this.dataset.alt;this.src=this.dataset.alt;this.dataset.alt=''}else{IMGBAD.add(this.getAttribute('src'));this.remove()}"` : ` onerror="IMGBAD.add(this.getAttribute('src'));this.remove()"`}>` : '';
  return `<div class="cd ${frameOf(c)} ${FOIL.has(c.ra) ? 'foil' : ''} ${extra}" data-cid="${esc(cid)}" ${attrs}><div class="cf">${body}</div>${img}</div>`;
}
const FOIL = new Set(['AR', 'SR', 'SAR', 'UR', 'MUR', 'ACE', 'S', 'SSR', 'BWR', 'MA', 'FR', 'PCR', 'RR']);
const RA_KO = { C: '커먼', U: '언커먼', R: '레어', RR: '더블 레어', AR: '아트 레어', SR: '슈퍼 레어', SAR: '스페셜 아트 레어', UR: '울트라 레어', ACE: 'ACE SPEC 레어', PR: '프로모', PCR: '피카츄 레어', MUR: '메가 울트라 레어', MA: '메가 어택 레어', BWR: '블랙 화이트 레어', FR: '퓨처리스틱 레어', S: '색이 다른 레어', SSR: '색이 다른 슈퍼 레어' };
const RA_ORDER = ['C', 'U', 'R', 'RR', 'PR', 'ACE', 'AR', 'S', 'SR', 'SSR', 'MA', 'PCR', 'FR', 'BWR', 'SAR', 'UR', 'MUR'];
const rarTag = c => c && c.ra ? `<span class="rar r-${c.ra}" title="${RA_KO[c.ra] || c.ra}">${c.ra}</span>` : '';
const back = (extra = '', attrs = '') => `<div class="cd back ${extra}" ${attrs}></div>`;
function detailHTML(cid, big) {
  const c = DB[cid]; if (!c) return '';
  const set = SETS[c.e] || [c.e, '', ''];
  let h = `<div class="dtx"><div><h3>${esc(cname(c))}</h3><div class="en">${esc(c.n)} · ${esc(set[1] || set[0])} ${esc(c.no)} ${rarTag(c)}${c.m ? ` · 레귤레이션 ${c.m}` : ''}${c.x ? ' · <b style="color:#ffd39a">재록 확인 필요</b>' : ''}</div></div>`;
  h += `<div>${stageLabel(c)}${c.s === 'P' ? ` · HP <b>${c.hp}</b> · ${(c.t || '').split('').map(eIcon).join('')}` : ''}${c.f ? ` · ${esc(koOf(c.f))}에서 진화` : ''}</div>`;
  const badge = fx => { const pr = parseProg(fx); return pr.manual ? '<span class="tag man">수동</span>' : pr.note ? '<span class="tag part">일부 수동</span>' : (pr.steps.length || pr.trig) ? '<span class="tag auto">자동</span>' : ''; };
  for (const a of c.ab || []) { const fx = fxOfAb(a); const pr = parseProg(fx); h += `<div class="atk"><div class="t">✨ 특성 ${esc(abName(a))} ${pr.passiveOnly ? (passiveAuto(fx) ? '<span class="tag auto">상시 적용</span>' : '<span class="tag man">수동</span>') : badge(fx)}</div><p>${esc(koOfAb(a))}</p></div>`; }
  for (const a of c.at || []) { const fx = fxOfAtk(a); h += `<div class="atk"><div class="t">${costHTML(a[1])} ${esc(atkName(a))} ${a[3] ? badge(fx) : ''}<em>${esc(a[2])}</em></div>${a[3] ? `<p>${esc(koOfAtk(a))}</p>` : ''}</div>`; }
  if (c.s === 'P') h += `<div class="wr"><span>약점 ${c.w ? eIcon(c.w[0]) + ' ' + esc(c.w[1]) : '없음'}</span><span>저항력 ${c.r ? eIcon(c.r[0]) + ' ' + esc(c.r[1]) : '없음'}</span><span>후퇴 ${'⚪'.repeat(c.rc || 0) || '0'}</span></div>`;
  if (c.s !== 'P' && c.ru) { const fx = fxOfCard(c); h += `<p style="margin:0;color:#dfe8ef">${esc(koOfCard(c))} ${isFossil(c) ? '' : (parseProg(fx).passiveOnly ? (passiveAuto(fx) ? '<span class="tag auto">상시 적용</span>' : '<span class="tag man">수동</span>') : badge(fx))}</p>`; }
  else for (const r of c.ru || []) h += `<p style="margin:0;color:#c9d6e0">${esc(genericKo(r))}</p>`;
  const en = (c.at || []).map(a => `[${a[0]}] ${a[3] || ''}`).concat((c.ab || []).map(a => `[${a[0]}] ${a[1]}`), c.s !== 'P' ? (c.ru || []) : []).filter(x => x.trim()).join('\n');
  if (en) h += `<details class="orig"><summary>영문 원문</summary><p>${esc(en)}</p></details>`;
  h += '</div>';
  if (big) { const f = face(cid, '', 'style="--w:100%"').replace(imgURL(c), imgURL(c, true)); return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:16px;align-items:start">${f}${h}</div>`; }
  return `<div class="dc">${face(cid)}</div>${h}`;
}
function koOf(name) { const l = BY_NAME[name]; const k = l && l.find(c => c.k); return k ? `${k.k}` : name; }
const coarse = () => matchMedia('(pointer: coarse)').matches;
function showDetail(cid) {
  if (App.screen === 'game' && innerWidth >= 1100 && !coarse()) { $('#detail').innerHTML = detailHTML(cid); return; }
  if (App.screen === 'game') { App.sheetCid = cid; Promise.resolve().then(() => { if (App.sheetCid === cid) { App.sheetCid = null; cardSheet(cid); } }); return; }
  modal({ title: '카드 보기', wide: true, html: detailHTML(cid, true), buttons: [{ label: '닫기' }] });
}
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && !t.dataset.alt) { IMGBAD.add(t.getAttribute('src')); t.remove(); } }, true);
(function probe() {
  const im = new Image();
  im.onload = () => { App.imgOK = true; };
  im.onerror = () => { App.imgOK = false; rerender(); };
  im.src = 'https://images.pokemontcg.io/sv1/1.png';
})();

/* ===== 덱 저장소 ===== */
const META = CDB.decks.map((d, i) => ({ id: 'meta' + i, name: d.title, sub: d.sub, cards: d.cards, meta: true }));
let MYDECKS = LS.get('ptcgp-decks', []);
const saveDecks = () => { if (!LS.set('ptcgp-decks', MYDECKS)) toast('이 환경에서는 브라우저 저장이 막혀 있어요. 덱을 [내보내기]로 복사해 두세요.', 'err', 5000); };
const allDecks = () => MYDECKS.concat(META);
const deckById = id => allDecks().find(d => d.id === id);
const deckCount = d => d.cards.reduce((s, x) => s + x[1], 0);
const expand = d => d.cards.flatMap(([id, q]) => Array(q).fill(id));
function validateDeck(cards) {
  const errs = [], warn = []; let total = 0, ace = 0, basics = 0; const byName = {};
  for (const [id, q] of cards) {
    const c = DB[id]; if (!c) { errs.push(`알 수 없는 카드 ${id}`); continue; }
    total += q; if (has(c, 'ACE SPEC')) ace += q; if (isBasicPk(c)) basics += q;
    if (!isBasicEnergy(c)) byName[c.n] = (byName[c.n] || 0) + q;
    if (c.x) warn.push(`${cname(c)}: H·I·J 재록본 확인 필요`);
  }
  if (total !== 60) errs.push(`덱은 정확히 60장이어야 해요 (현재 ${total}장)`);
  for (const n in byName) if (byName[n] > 4) errs.push(`같은 이름 4장 초과: ${koOf(n)} ${byName[n]}장`);
  if (ace > 1) errs.push(`ACE SPEC은 덱에 1장만 (현재 ${ace}장)`);
  if (!basics) errs.push('기본 포켓몬이 1장 이상 필요해요');
  return { ok: !errs.length, errs, warn, total };
}
/* PTCG Live / Limitless 형식 가져오기 */
function parseDeckText(text) {
  const out = {}, bad = [];
  for (let line of text.split(/\r?\n/)) {
    line = line.replace(/^\s*[\*\-•]\s*/, '').trim();
    if (!line || /^(pok[eé]mon|trainer|energy|total|포켓몬|트레이너|에너지)\b.*[:：]/i.test(line) || /^(pok[eé]mon|trainer|energy)\s*\(\d+\)$/i.test(line)) continue;
    const m = line.match(/^(\d+)\s*x?\s+(.+?)(?:\s+\(?\s*([A-Za-z0-9-]{2,6})\s+([A-Za-z]*\d+[A-Za-z]?)\s*\)?)?$/);
    if (!m) { bad.push(line); continue; }
    const q = +m[1], name = m[2].trim(), code = m[3] && m[3].toUpperCase(), num = m[4];
    let id = null;
    const en = name.replace(/^Basic\s+/i, '').match(/^(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal)\s+Energy$/i);
    if (en) { const b = CDB.cards.find(c => isBasicEnergy(c) && c.n.toLowerCase() === ('basic ' + en[1] + ' energy').toLowerCase()); id = b && b.i; }
    if (!id && code && num) for (const s of CODE2SET[code] || []) if (DB[`${s}-${num}`]) { id = `${s}-${num}`; break; }
    if (!id) { const l = BY_NAME[name] || CDB.cards.filter(c => c.k === name); if (l && l.length) id = l[0].i; }
    if (!id) { bad.push(line); continue; }
    out[id] = (out[id] || 0) + q;
  }
  return { cards: Object.entries(out), bad };
}
function exportDeck(d) {
  const g = { P: [], T: [], E: [] };
  for (const [id, q] of d.cards) { const c = DB[id]; const set = SETS[c.e] || ['', '']; g[c.s].push(`${q} ${c.n.replace(/^Basic /, '')} ${set[1] || c.e.toUpperCase()} ${c.no}`); }
  const sum = k => d.cards.filter(([id]) => DB[id].s === k).reduce((s, x) => s + x[1], 0);
  return `Pokémon: ${sum('P')}\n${g.P.join('\n')}\n\nTrainer: ${sum('T')}\n${g.T.join('\n')}\n\nEnergy: ${sum('E')}\n${g.E.join('\n')}\n\nTotal Cards: ${sum('P') + sum('T') + sum('E')}`;
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('클립보드에 복사했어요'); }
  catch (e) { modal({ title: '복사하기', html: `<p class="mute">자동 복사가 막혀 있어요. 아래 내용을 길게 눌러 복사하세요.</p><textarea style="width:100%;height:300px" readonly>${esc(t)}</textarea>`, buttons: [{ label: '닫기' }] }); }
}

/* ===== 화면 전환 ===== */
function show(name) {
  App.screen = name; closeMenu(); if (typeof sndScreen === 'function') sndScreen(name);
  for (const s of ['home', 'builder', 'game']) $('#' + s).classList.toggle('hide', s !== name);
  if (name === 'home') renderHome();
  if (name === 'builder') renderBuilder();
  if (name === 'game') { layout(); renderGame(); }
  try { history.replaceState(null, '', '#' + name); } catch (e) { }
}
function rerender() { if (App.screen === 'home') renderHome(); else if (App.screen === 'builder') renderBuilder(); else renderGame(); }

/* ===== 로비 ===== */
function deckOptions(sel) {
  const ok = d => validateDeck(d.cards).ok;
  return `<optgroup label="내 덱">${MYDECKS.map(d => `<option value="${d.id}" ${d.id === sel ? 'selected' : ''}>${esc(d.name)} (${deckCount(d)}장${ok(d) ? '' : ', 미완성'})</option>`).join('') || '<option disabled>저장된 덱 없음</option>'}</optgroup><optgroup label="메타 덱 TOP 20 (2026.12)">${META.map(d => `<option value="${d.id}" ${d.id === sel ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</optgroup>`;
}
/* 로비 아이콘 (오리지널) */
const LB_ICON = {
  ai: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="14" width="30" height="24" rx="9" fill="currentColor" opacity=".18"/><rect x="9" y="14" width="30" height="24" rx="9" fill="none" stroke="currentColor" stroke-width="3.2"/><path d="M24 14V8" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><circle cx="24" cy="7" r="3" fill="currentColor"/><circle cx="18" cy="25" r="3.2" fill="currentColor"/><circle cx="30" cy="25" r="3.2" fill="currentColor"/><path d="M19 31.5q5 3 10 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M5 22v8M43 22v8" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>',
  solo: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="11" width="20" height="28" rx="4" transform="rotate(-10 16 25)" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="3"/><rect x="22" y="9" width="20" height="28" rx="4" transform="rotate(10 32 23)" fill="none" stroke="currentColor" stroke-width="3"/><path d="M29 18l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" transform="rotate(10 32 23)" fill="currentColor"/></svg>',
  net: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="15" cy="20" r="7" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="3"/><circle cx="33" cy="20" r="7" fill="none" stroke="currentColor" stroke-width="3"/><path d="M4 39c1.5-7 6-10 11-10s9.5 3 11 10M22 39c1.5-7 6-10 11-10s9.5 3 11 10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  build: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="8" width="20" height="28" rx="4" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="3"/><path d="M14 16h8M14 22h8M14 28h5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M30 38l2-7 10-10 5 5-10 10z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>',
  skin: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6c-10 0-18 7-18 16 0 7 5 11 10 11 3 0 4 2 4 4 0 3 2 5 5 5 9 0 17-8 17-18S34 6 24 6z" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="15" cy="20" r="3" fill="currentColor"/><circle cx="23" cy="14" r="3" fill="currentColor"/><circle cx="32" cy="16" r="3" fill="currentColor"/><circle cx="35" cy="25" r="3" fill="currentColor"/></svg>',
  meta: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 8h20v8c0 7-4 12-10 12S14 23 14 16z" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M14 11H8c0 6 3 9 7 9M34 11h6c0 6-3 9-7 9M24 28v7M16 40h16M19 35h10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  help: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="17" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="3"/><path d="M18.5 19a5.5 5.5 0 1 1 8 4.9c-1.6.8-2.5 2-2.5 3.6V29" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><circle cx="24" cy="35" r="2.3" fill="currentColor"/></svg>',
  img: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="10" width="34" height="28" rx="5" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="3"/><circle cx="17" cy="19" r="3.5" fill="currentColor"/><path d="M9 34l10-10 7 7 5-5 9 9" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>'
};
const DISCLAIMER = '비공식 팬 프로젝트, 공식과 무관';
function metaDeckList() {
  modal({ title: `메타 덱 ${META.length}개`, wide: true, buttons: [{ label: '닫기', cls: 'pri' }],
    html: `<p class="mute" style="margin-top:0">2026년 12월 라스베이거스 리저널 상위권 아키타입별 대표 리스트예요. 누르면 복사본이 덱 빌더에 열려요.</p><div class="metal">${META.map(d => `<button data-meta="${d.id}"><span>${esc(d.name)}<br><small>${esc(d.sub)}</small></span><span class="mute">덱 빌더에서 열기</span></button>`).join('')}</div>` });
  $$('[data-meta]').forEach(b => b.onclick = () => { const d = deckById(b.dataset.meta); closeModal(); Builder.load({ id: null, name: d.name + ' (복사)', cards: d.cards.map(x => x.slice()) }); show('builder'); });
}
function renderHome() {
  const s = App.settings;
  const sel = s.lastDeck && deckById(s.lastDeck) ? s.lastDeck : META[0].id;
  const sel2 = s.lastDeck2 && deckById(s.lastDeck2) ? s.lastDeck2 : META[3].id;
  const mode = ['ai', 'solo', 'net'].includes(s.homeMode) ? s.homeMode : 'ai';
  const lv = s.aiLv || 2;
  const myD = deckById(sel), sk = deckSkin(myD);
  const nx = gauntNextDeck(lv), gw = gauntWins(lv), gr = gauntRec(lv);
  const modes = { ai: 'AI 대전', solo: '혼자 연습', net: '친구와 대전' };
  const stage = {
    ai: `<div class="lb-field"><span class="lb-lab">난이도</span>
        <div class="lb-lv" role="radiogroup" aria-label="AI 난이도">${[1, 2, 3, 4].map(l => `<button data-lv="${l}" class="${lv === l ? 'on' : ''}" role="radio" aria-checked="${lv === l}"><i>${'★'.repeat(l)}</i>${AI_LEVELS[l]}</button>`).join('')}</div>
        <p class="lb-desc" id="h-lvd">${AI_DESC[lv]}</p></div>
      <label class="lb-field"><span class="lb-lab">AI가 쓸 덱</span><select id="h-d5"><option value="__rand">🎲 무작위 메타 덱</option>${deckOptions(s.lastDeckAI || '')}</select></label>
      <button class="lb-go" id="h-ai">대전 시작!</button>`,
    solo: `<p class="lb-desc">두 덱을 번갈아 조작해요. 시점은 차례에 맞춰 자동으로 바뀌어요.</p>
      <label class="lb-field"><span class="lb-lab">상대 덱</span><select id="h-d2">${deckOptions(sel2)}</select></label>
      <button class="lb-go" id="h-solo">연습 시작!</button>
      <button class="lb-sub" id="h-rand">🎲 랜덤 매치 (메타 덱끼리)</button>`,
    net: `<p class="lb-desc">서버 없이 브라우저끼리 바로 연결(P2P)해요. 한 명이 방을 만들고 코드를 알려 주세요.</p>
      <label class="lb-field"><span class="lb-lab">내 이름</span><input id="h-name" maxlength="12" value="${esc(s.name || '')}" placeholder="트레이너"></label>
      <button class="lb-go" id="h-host">방 만들기</button>
      <div class="lb-join"><input id="h-code" placeholder="방 코드 6자리" maxlength="6" aria-label="방 코드" autocomplete="off"><button class="lb-sub" id="h-join">코드로 참가</button></div>`
  };
  $('#home').innerHTML = `
  <div class="lb">
    <header class="lb-top">
      <button class="lb-deck" id="h-my" title="덱과 스킨 바꾸기">${caseHTML(myD, sk.case, 'mini')}<span><small>내 덱</small><b>${esc(myD.name)}</b></span></button>
      <div class="lb-topr">
        <button class="lb-chip" id="h-trophy" title="메타 TOP 20 도전 기록"><span aria-hidden="true">🏆</span> ${gw}/${META.length}</button>
        <button class="lb-chip" id="h-help" title="사용법 · 규칙 안내">${LB_ICON.help}<span>사용법</span></button>
        <button class="lb-chip snd" id="h-snd" title="소리 설정" aria-label="소리 설정">${typeof sndVol === 'function' && sndVol().mute ? '🔇' : '🔊'}</button>
      </div>
    </header>
    <section class="lb-hero">
      <div class="lb-brand">
        <h1 class="lb-logo">${LOGO_SVG}</h1>
        <p class="lb-tag">스탠다드 카드 ${CDB.cards.length.toLocaleString()}장으로 덱을 짜고, AI·친구와 대전하는 웹 카드 게임</p>
        <p class="lb-badge">${DISCLAIMER}</p>
      </div>
      <div class="lb-play">
        <div class="lb-modes" role="tablist" aria-label="대전 방식">${Object.entries(modes).map(([k, t]) => `<button role="tab" aria-selected="${k === mode}" class="lb-mode m-${k} ${k === mode ? 'on' : ''}" data-mode="${k}">${LB_ICON[k]}<span>${t}</span></button>`).join('')}</div>
        <div class="lb-stage m-${mode}" role="tabpanel">${stage[mode]}</div>
      </div>
    </section>
    <section class="lb-event" aria-label="메타 TOP 20 도전">
      <div class="lb-medal" aria-hidden="true">${LB_ICON.meta}</div>
      <div class="lb-ev-main">
        <h2>메타 TOP 20 도전 <small>${AI_LEVELS[lv]}</small></h2>
        <p>${nx ? `다음 상대: <b>${esc(nx.name)}</b> <span>${esc(nx.sub)}</span>` : '이 난이도의 메타 덱 20개를 모두 격파했어요!'}</p>
        <div class="lb-prog" role="img" aria-label="${gw}/${META.length} 격파">${gauntOrder().map(d => `<i class="${gr[d.id] === 'W' ? 'w' : gr[d.id] === 'L' ? 'l' : ''}${nx && d.id === nx.id ? ' nx' : ''}" title="${esc(d.name)}"></i>`).join('')}</div>
      </div>
      <button class="lb-ev-go" id="h-gaunt">${nx ? '도전하기' : '기록 보기'}</button>
    </section>
    <nav class="lb-dock" aria-label="바로 가기">
      <button id="h-build">${LB_ICON.build}<span>덱 빌더</span></button>
      <button id="h-skin">${LB_ICON.skin}<span>스킨</span></button>
      <button id="h-metas">${LB_ICON.meta}<span>메타 덱 ${META.length}</span></button>
      <button id="h-img" aria-pressed="${!!s.img}">${LB_ICON.img}<span>카드 이미지 ${s.img ? '켜짐' : '꺼짐'}</span></button>
    </nav>
    ${App.imgOK === false ? '<p class="lb-note">지금 환경에서는 카드 이미지 서버에 접속할 수 없어 카드를 텍스트로 보여 줘요. 직접 배포한 주소에서는 실제 카드 이미지가 나와요.</p>' : ''}
    <footer class="lb-foot">
      <p><b>${DISCLAIMER}.</b> 푸키맨 카드 게임은 개인이 만든 비영리 팬 프로젝트이며 (주)포켓몬, Nintendo, Creatures, GAME FREAK과 아무 관련이 없어요. 포켓몬·포켓몬 카드 게임 관련 상표와 카드 이미지·이름·텍스트의 권리는 각 권리자에게 있어요. 푸키맨 로고와 마스코트 푸키는 이 프로젝트의 오리지널 그림이에요.</p>
      <p>카드 데이터: PokemonTCG/pokemon-tcg-data (영문, 2026.11 Delta Reign까지) + TCGdex(프로모 보충). 한국어 이름: 포켓몬은 PokeAPI, 트레이너스는 한국 공식 카드 목록 기준. 기술·효과 번역과 자동 효과 스크립트는 이 앱에서 직접 만든 것으로 공식 한국어 카드 문구와 다를 수 있어요. 로고 글꼴: Jua (SIL OFL).</p>
    </footer>
  </div>`;
  const rd = () => { const g = id => { const e = $(id); return e ? e.value : null; }; if (g('#h-d2') !== null) s.lastDeck2 = g('#h-d2'); if (g('#h-name') !== null) s.name = g('#h-name').trim(); if (g('#h-d5') !== null) s.lastDeckAI = g('#h-d5'); saveSettings(); };
  const on = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
  $$('[data-mode]').forEach(b => b.onclick = () => { rd(); s.homeMode = b.dataset.mode; saveSettings(); renderHome(); const t = $(`[data-mode="${s.homeMode}"]`); if (t) t.focus(); });
  on('#h-solo', () => { rd(); openPrep({ title: '혼자 연습', onStart: (d, sk) => startSolo(d, deckById(s.lastDeck2), sk) }); });
  on('#h-rand', () => { const a = META[Math.floor(Math.random() * META.length)]; let b; do b = META[Math.floor(Math.random() * META.length)]; while (b === a); startSolo(a, b); });
  on('#h-skin', () => openPrep({ title: '덱 · 스킨', goLabel: '저장', onStart: () => renderHome() }));
  on('#h-my', () => $('#h-skin').click());
  on('#h-build', () => show('builder'));
  on('#h-metas', metaDeckList);
  on('#h-host', () => { rd(); openPrep({ title: '친구와 대전 · 방 만들기', goLabel: '방 만들기', onStart: (d, sk) => Net.host(d, sk) }); });
  on('#h-join', () => { rd(); const code = $('#h-code').value.trim().toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(code)) { toast('방 코드 6자리를 넣어 주세요', 'err'); return; } openPrep({ title: `친구와 대전 · 방 ${code} 참가`, goLabel: '참가', onStart: (d, sk) => Net.join(code, d, sk) }); });
  const code = $('#h-code'); if (code) code.addEventListener('keydown', e => { if (e.key === 'Enter') $('#h-join').click(); });
  on('#h-help', help);
  on('#h-snd', () => { sndUnlock(); soundSettings(); });
  if (s.lastDeckAI && deckById(s.lastDeckAI) && $('#h-d5')) $('#h-d5').value = s.lastDeckAI;
  $$('[data-lv]').forEach(b => b.onclick = () => { s.aiLv = +b.dataset.lv; rd(); renderHome(); const t = $(`[data-lv="${s.aiLv}"]`); if (t) t.focus(); });
  on('#h-gaunt', () => { rd(); if (gauntNextDeck(s.aiLv || 2)) gauntStart(); else gauntBoard(); });
  on('#h-trophy', () => { rd(); gauntBoard(); });
  on('#h-ai', () => { rd();
    openPrep({ title: `AI 대전 · ${AI_LEVELS[s.aiLv || 2]}`, onStart: (mine, sk) => {
      let opp = s.lastDeckAI === '__rand' ? null : deckById(s.lastDeckAI);
      if (!opp) { const pool = META.filter(d => d.id !== mine.id); opp = pool[Math.floor(Math.random() * pool.length)]; }
      startAI(mine, opp, s.aiLv || 2, sk); } }); });
  on('#h-img', () => { s.img = !s.img; saveSettings(); renderHome(); });
}
function startSolo(d1, d2, sk) {
  const go = () => {
    const s1 = sk || deckSkin(d1); const sv = App.settings.deckSkin || {};
    App.skins = [s1, sv[d2.id] ? Object.assign(deckSkin(d2), { mat: s1.mat }) : Object.assign(autoSkin(d2, s1), { mat: s1.mat })]; FX.prev = null; FX.hand = null;
    App.mode = 'solo'; App.me = 0; App.hist = []; App.lastLog = 0; App.decksUsed = [d1, d2];
    App.st = newGame({ names: ['플레이어 1', '플레이어 2'], deckNames: [d1.name, d2.name], decks: [expand(d1), expand(d2)] });
    App.view = 0; show('game');
  };
  for (const d of [d1, d2]) { const v = validateDeck(d.cards); if (!v.ok) { modal({ title: '덱을 확인해 주세요', html: `<p><b>${esc(d.name)}</b></p><div class="errs">${v.errs.map(esc).join('<br>')}</div><p class="mute">규칙에 맞지 않지만 연습용으로 그대로 시작할 수 있어요.</p>`, buttons: [{ label: '취소' }, { label: '그래도 시작', cls: 'pri', fn: go }] }); return; } }
  go();
}
function help() {
  modal({ title: '사용법 · 규칙 안내', wide: true, buttons: [{ label: '닫기', cls: 'pri' }], html: `
  <h4>조작</h4><ul>
  <li><b>패의 카드를 끌어서</b> 놓으세요: 배틀필드/벤치(기본 포켓몬), 내 포켓몬 위(에너지·도구·진화), 매트 아무 곳(아이템·서포트), 스타디움 자리, 트래시.</li>
  <li><b>카드를 탭/클릭</b>하면 할 수 있는 동작 메뉴가 열려요. 포켓몬을 누르면 기술·특성·후퇴·데미지·특수상태·에너지 관리가 있어요.</li>
  <li><b>덱</b>을 누르면 드로우, 덱 검색, 위에서 N장 보기, 섞기, “패를 덱에 섞고 N장 뽑기” 같은 서포트 처리 도우미가 있어요. <b>트래시·로스트존</b>을 누르면 내용을 보고 카드를 꺼낼 수 있어요.</li>
  <li>카드 위에 마우스를 올리면 크게 보여요. 왼쪽 버튼 줄의 📜에서 게임 기록·채팅·카드 전체 텍스트를 볼 수 있어요.</li>
  <li>패는 화면 아래에 걸쳐 있어요. 카드를 잡으면 들어 올려지고, 끌고 가면 놓을 수 있는 곳(진화할 포켓몬, 에너지·도구를 붙일 포켓몬, 벤치, 매트 가운데의 트레이너스 사용 자리)이 빛나요. 놓을 곳 위에서는 "진화", "에너지 붙이기" 같은 안내가 뜨고, 놓으면 그 자리로 들어가요. 놓을 수 없는 곳에 놓으면 패로 돌아와요. 짧게 누르면 메뉴가 열려요.</li>
  <li>오른쪽 가운데의 [턴 종료]로 차례를 넘겨요. 되돌리기(↶)로 실수를 취소할 수 있어요. 온라인에서는 방장 쪽 기록을 기준으로 되돌립니다.</li></ul>
  <h4>스킨과 등급</h4><ul>
  <li>대전 시작 전 [대전 준비] 화면에서 덱과 슬리브·덱 케이스·코인·플레이 매트를 골라요. 슬리브와 덱 케이스는 덱마다, 코인과 매트는 전체에 저장돼요.</li>
  <li>덱 빌더에서 카드 아래의 등급 칩(C·U·R·RR·AR·SR·SAR·UR 등)을 눌러 원하는 일러스트로 넣을 수 있어요. 덱 목록의 등급 표시를 누르면 이미 넣은 카드의 등급을 바꿔요.</li>
  <li>등급이 달라도 같은 카드라서 기술·특성·효과·HP·약점은 모두 같아요. 같은 이름 4장 제한은 등급을 합쳐서 세요.</li>
  <li>휴대폰: 패 위에 손가락을 대고 옆으로 밀면 카드가 하나씩 들려요. 원하는 카드에서 위로 끌어올리면 그 카드를 잡아서 놓을 곳으로 옮길 수 있어요. 그냥 떼면 카드 보기와 할 수 있는 행동이 한 창에 함께 나와요. 필드의 카드도 같아요.</li>
  <li>🔊 버튼이나 메뉴 ☰ → 소리 설정에서 배경 음악과 효과음 크기를 조절하거나 끌 수 있어요. 화면을 한 번 누르면 소리가 나기 시작해요.</li>
  <li>연출(대전 시작·종료, 덱 섞기, 드로우, 트레이너스 사용, 진화, 에너지, 공격·타격, 데미지 카운터, 트래시, 차례 배너, 동전 등)은 메뉴 ☰에서 간단히로 바꿀 수 있어요.</li></ul>
  <h4>자동으로 처리되는 기본 룰</h4><ul>
  <li>동전 던지기로 선후공, 7장 드로우, 기본 포켓몬이 없으면 자동 멀리건(상대는 추가 드로우 버튼), 프라이즈 6장.</li>
  <li>차례 시작 드로우, 덱이 비면 패배. 에너지 붙이기 1회, 서포트 1회, 스타디움 1회, 후퇴 1회.</li>
  <li>선공 첫 차례 공격·서포트 금지, 각자 첫 차례 진화 금지, 나온 차례 진화 금지, 이상한사탕(기본→2진화).</li>
  <li>기술 에너지 비용 확인, 약점(×2)·저항력(−30) 계산, 혼란 동전, 잠듦·마비 시 공격/후퇴 금지.</li>
  <li>포켓몬 체크: 독 10, 화상 20+동전, 잠듦 동전, 마비 회복. 기절 → 프라이즈(ex 2장, 메가진화 ex 3장), 새 배틀 포켓몬 선택, 승패 판정.</li></ul>
  <h4>카드 효과 자동 처리</h4><ul>
  <li>카드 텍스트는 모두 한국어로 보여요. 기술·특성·트레이너스·특수 에너지 효과의 97% 이상이 자동으로 실행돼요. 예) 릴리에의 결심을 쓰면 패를 덱에 섞고 6장(프라이즈 6장이면 8장)을 알아서 뽑아요.</li>
  <li>고를 것이 있으면 선택 창이 떠요: 덱에서 찾을 카드, 트래시할 카드, 대상 포켓몬(매트에서 빛나는 포켓몬을 누름), 데미지 카운터 분배, 동전 결과에 따른 분기 등.</li>
  <li>도구·특수 에너지·스타디움·특성의 상시 효과(HP 증가, 후퇴 감소, 데미지 증감, 반격 등)도 자동 적용돼요.</li>
  <li>카드 상세에 <span class="tag auto">자동</span> <span class="tag part">일부 수동</span> <span class="tag man">수동</span> 표시가 있어요. 수동 부분은 “직접 처리” 패널과 메뉴로 처리하세요.</li>
  <li>지금 쓸 수 없는 카드(트래시가 비었는데 밤의 들것, 벤치가 없는데 포켓몬 교체 등)는 “사용할 수 없어요” 알림이 뜨고 카드는 패에 그대로 남아요.</li>
  <li>선택 중에 “사용 취소”를 누르면 카드가 패로 돌아가요 (동전을 던진 뒤에는 취소할 수 없어요).</li>
  <li>상대 차례까지 이어지는 효과(다음 차례 끝에 기절·카운터, 서포트/스타디움/진화 잠금, 에너지 부착 금지 등)와 기절 시 효과(프라이즈 증감, 반격)도 자동이에요.</li></ul>
  <h4>수동 보정</h4><ul>
  <li>데미지 ±10/직접 입력, 최대 HP 보정, 특수상태, 벤치 크기(5/8), 카드 이동 어디로든 가능.</li></ul>
  <h4>AI와 연습</h4><ul>
  <li>로비에서 [AI 대전]을 고르고 난이도와 AI 덱을 정한 뒤 [대전 시작!]을 눌러요.</li>
  <li>난이도: <b>초급</b>(대체로 무작위) · <b>중급</b>(덱별 운영 계획 + 이득 계산) · <b>상급</b>(수마다 시뮬레이션) · <b>최상급</b>(숨은 정보를 여러 번 가정해 평균을 내고 유력한 수를 재검증).</li>
  <li>AI는 메타 덱 20개 각각의 운영 계획(주력 공격수, 진화 라인, 일찍 깔 지원 포켓몬, 꼭 필요할 때만 낼 ex)을 알고 플레이해요. 직접 만든 덱도 덱 리스트를 분석해 진화 라인과 주력 공격수를 스스로 파악해요.</li>
  <li><b>🏆 메타 TOP 20 도전</b>(로비 가운데 배너): AI가 메타 덱 20개를 차례로 들고 나와요. 이기면 격파로 기록되고 난이도마다 따로 기록돼요.</li>
  <li>AI는 내 패·덱 순서·자기 프라이즈를 보지 않아요. 메뉴(☰)에서 AI 속도와 'AI 패 보기(연습용)'를 바꿀 수 있어요.</li>
  <li>↶ 되돌리기는 AI의 행동까지 한꺼번에 되돌려 내 마지막 수 직전으로 돌아가요.</li></ul>
  <h4>친구와 온라인 대전</h4><ul>
  <li>한 명이 [방 만들기] → 6자리 코드를 친구에게 알려 주면, 친구가 코드를 넣고 [참가]. PeerJS 공개 중계 서버로 연결만 맺고 게임 데이터는 브라우저끼리 직접 주고받아요.</li>
  <li>회사·학교 망처럼 P2P가 막힌 네트워크에서는 연결이 안 될 수 있어요. 이럴 땐 휴대폰 핫스팟 등 다른 네트워크로 시도해 보세요.</li></ul>` });
}
