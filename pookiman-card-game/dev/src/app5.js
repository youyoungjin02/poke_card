/* ===== 효과 선택 프롬프트 UI ===== */
App.psel = null; App.prOpen = 0;
const prOwnerLabel = pr => (isSolo() && ST().players[pr.p]) ? `<b>${esc(ST().players[pr.p].name)}</b> — ` : '';
function syncPrompt() {
  const st = ST(); const pr = st && st.prompt;
  if (!pr) { if (App.prOpen) { const m = $('#modal'); if (m && m.dataset.prompt) m.remove(); App.prOpen = 0; } App.psel = null; return; }
  if (!canAct(pr.p)) { if (App.prOpen) { const m = $('#modal'); if (m && m.dataset.prompt) m.remove(); App.prOpen = 0; } return; }
  if (pr.kind === 'slots') { if (!App.psel || App.psel.id !== pr.id) App.psel = { id: pr.id, sel: [] }; return; }
  if (App.prOpen === pr.id && $('#modal') && $('#modal').dataset.prompt) return;
  openPromptModal(pr);
}
function answer(v, extra) { const pr = ST().prompt; if (!pr) return; App.prOpen = 0; App.psel = null; const m = $('#modal'); if (m && m.dataset.prompt) m.remove(); act(Object.assign({ type: 'answer', id: pr.id, v }, extra || {})); }
function cancelLabel() { const f = ST().fx; return f && f.snap ? (f.kind === 'tr' ? '사용 취소 (패로 되돌리기)' : '사용 취소') : '효과 중단'; }
function cancelFx() { App.prOpen = 0; App.psel = null; const m = $('#modal'); if (m && m.dataset.prompt) m.remove(); act({ type: 'cancelFx' }); }
function canAssign(cids, slots) {
  if (!slots) return true;
  const st = ST(); const n = cids.length; if (n > slots.length) return false;
  const used = new Array(slots.length).fill(false);
  const go = k => { if (k === n) return true; for (let j = 0; j < slots.length; j++) if (!used[j] && matchCard(st, card(st, cids[k]), slots[j], {})) { used[j] = true; if (go(k + 1)) return true; used[j] = false; } return false; };
  return go(0);
}
function openPromptModal(pr) {
  closeMenu(); App.viewer = null;
  const st = ST(); const old = $('#modal'); if (old) old.remove();
  App.prOpen = pr.id;
  const head = prOwnerLabel(pr);
  const fxTitle = st.fx ? esc(st.fx.title || '') : '';
  const stop = { label: cancelLabel(), cls: 'dang', fn: () => { cancelFx(); } };
  let close;
  const opts = { sticky: true, onOpen: m => { m.dataset.prompt = pr.id; } };
  if (pr.kind === 'trig') {
    close = modal(Object.assign(opts, { title: `✨ ${esc(pr.label)}`, html: `<p>${head}${esc(pr.text || '')}</p>`, buttons: [{ label: '사용 안 함', fn: () => { App.prOpen = 0; act({ type: 'trig', yes: false }); } }, { label: '사용', cls: 'pri', fn: () => { App.prOpen = 0; act({ type: 'trig', yes: true }); } }] }));
  } else if (pr.kind === 'choose') {
    close = modal(Object.assign(opts, { title: fxTitle || '선택', html: `<p>${head}${esc(pr.label)}</p><div style="display:flex;flex-direction:column;gap:8px">${pr.options.map((o, i) => `<button data-co="${i}" class="${i ? '' : 'pri'}">${esc(o)}</button>`).join('')}</div>`, buttons: [stop],
      onOpen: m => { m.dataset.prompt = pr.id; $$('[data-co]', m).forEach(b => b.onclick = () => answer(+b.dataset.co)); } }));
  } else if (pr.kind === 'number') {
    close = modal(Object.assign(opts, { title: fxTitle || '숫자 선택', html: `<p>${head}${esc(pr.label)} (${pr.min}~${pr.max})</p><input id="pnum" type="number" inputmode="numeric" min="${pr.min}" max="${pr.max}" value="${pr.max}" style="width:100%">`,
      buttons: [stop, { label: '확인', cls: 'pri', fn: () => { const v = Math.max(pr.min, Math.min(pr.max, parseInt($('#pnum').value) || 0)); answer(v); return false; } }] }));
  } else if (pr.kind === 'show') {
    close = modal(Object.assign(opts, { title: esc(pr.label), html: `<div class="pgrid">${pr.cids.map(c => `<div class="pc">${face(c)}</div>`).join('')}</div>`, buttons: [{ label: '확인', cls: 'pri', fn: () => { answer(1); return false; } }] }));
  } else if (pr.kind === 'spread') {
    const v = {}; pr.options.forEach(s => v[s] = 0);
    const rows = () => pr.options.map(sid => { const f = findSlot(st, sid); const s = f.slot; return `<div class="r">${face(st.cards[s.pk[s.pk.length - 1]])}<b>${esc(cname(topCard(st, s)))} <small class="mute">HP ${maxHp(st, s) - s.dmg}/${maxHp(st, s)}</small></b><button class="sm" data-sp="${sid}:-1">−</button><span class="v">${v[sid]}</span><button class="sm" data-sp="${sid}:1">＋</button></div>`; }).join('');
    const left = () => pr.total - Object.values(v).reduce((a, b) => a + b, 0);
    close = modal(Object.assign(opts, { title: fxTitle || '나누어 올리기', html: `<p>${head}${esc(pr.label)} · 남은 <b id="spl-left">${pr.total}</b></p><div class="spl" id="spl">${rows()}</div>`,
      buttons: [stop, { label: '확인', cls: 'pri', fn: () => { if (left() !== 0) { toast(`${left()}개가 남았어요`, 'err'); return false; } answer(v); return false; } }],
      onOpen: m => { m.dataset.prompt = pr.id; m.addEventListener('click', e => { const b = e.target.closest('[data-sp]'); if (!b) return; const [sid, d] = b.dataset.sp.split(':'); const nv = v[sid] + (+d); if (nv < 0 || (d > 0 && left() <= 0)) return; v[sid] = nv; $('#spl', m).innerHTML = rows(); $('#spl-left', m).textContent = left(); }); } }));
  } else if (pr.kind === 'cards') {
    const sel = [];
    const ordering = pr.order && pr.max === 0; const order = [];
    const render = () => pr.from.map(i => { const on = sel.includes(i), ok = pr.sel.includes(i), oi = order.indexOf(i); return `<div class="pc ${ordering ? (oi >= 0 ? 'on' : '') : on ? 'on' : ''} ${!ordering && !ok ? 'off' : ''}" data-pc="${i}">${oi >= 0 ? `<span class="no">${oi + 1}</span>` : ''}${face(st.cards[i])}</div>`; }).join('');
    const status = () => ordering ? `누른 순서대로 덱 위에 놓아요 (${order.length}/${pr.from.length})` : `선택 ${sel.length} / ${pr.min === pr.max ? pr.max : `${pr.min}~${pr.max}`}`;
    const valid = () => ordering || (sel.length >= pr.min && sel.length <= pr.max && canAssign(sel, pr.slots) && (!pr.diff || new Set(sel.map(i => card(st, i).t)).size === sel.length));
    const sorted = pr.from.length > 20 && !pr.order ? '<p class="mute" style="margin:0 0 8px">밝게 표시된 카드만 고를 수 있어요.</p>' : '';
    close = modal(Object.assign(opts, { wide: true, title: fxTitle || '카드 선택', html: `<p style="margin-top:0">${head}${esc(pr.label)} · <b id="pc-st">${status()}</b></p>${sorted}<div class="pgrid" id="pcg">${render()}</div>${!pr.from.length ? '<p class="mute">고를 수 있는 카드가 없어요.</p>' : ''}`,
      buttons: [stop, { label: '확인', cls: 'pri', fn: () => {
        if (!valid()) { toast(pr.slots ? '종류별로 1장씩만 고를 수 있어요' : pr.diff ? '타입이 서로 다른 카드만 고를 수 있어요' : `${pr.min === pr.max ? pr.max : `${pr.min}~${pr.max}`}장을 골라 주세요`, 'err'); return false; }
        if (ordering) { const rest = pr.from.filter(i => !order.includes(i)); answer([], { order: order.concat(rest) }); } else answer(sel.slice());
        return false; } }],
      onOpen: m => { m.dataset.prompt = pr.id; $('#pcg', m).addEventListener('click', e => {
        const t = e.target.closest('[data-pc]'); if (!t) return; const i = t.dataset.pc;
        if (ordering) { const k = order.indexOf(i); if (k >= 0) order.splice(k, 1); else order.push(i); }
        else { if (!pr.sel.includes(i)) { showDetail(st.cards[i]); return; } const k = sel.indexOf(i); if (k >= 0) sel.splice(k, 1); else { if (pr.max === 1) sel.splice(0); if (sel.length < pr.max) sel.push(i); } }
        $('#pcg', m).innerHTML = render(); $('#pc-st', m).textContent = status();
      }); } }));
  }
}
/* 매트에서 포켓몬 고르기 */
function promptSlotBanner(pr) {
  const n = App.psel ? App.psel.sel.length : 0;
  const one = pr.max === 1 && pr.min === 1;
  return `<div class="banner low"><b>${prOwnerLabel(pr)}${esc(pr.label)}</b><span class="mute">빛나는 포켓몬을 누르세요${one ? '' : ` · 선택 ${n}/${pr.min === pr.max ? pr.max : `${pr.min}~${pr.max}`}`}</span><div class="bb">${one ? '' : `<button class="pri sm" data-pr="ok">확인</button>`}${pr.min === 0 ? '<button class="sm" data-pr="none">고르지 않기</button>' : ''}<button class="sm dang" data-pr="stop">${cancelLabel()}</button></div></div>`;
}
function promptSlotClick(sid) {
  const pr = ST().prompt; if (!pr || pr.kind !== 'slots' || !pr.options.includes(sid)) return false;
  if (pr.max === 1 && pr.min === 1) { answer([sid]); return true; }
  const s = App.psel.sel; const k = s.indexOf(sid); if (k >= 0) s.splice(k, 1); else if (s.length < pr.max) s.push(sid);
  renderGame(); return true;
}
