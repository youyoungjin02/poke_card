/* ===== 온라인 1:1 (PeerJS · 서버 비용 없는 P2P) ===== */
const Net = {
  peer: null, conn: null, deck: null, code: '',
  loadLib() {
    if (window.Peer) return Promise.resolve();
    const srcs = ['https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'];
    return srcs.reduce((p, src) => p.catch(() => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); })), Promise.reject()).catch(() => { throw new Error('연결 라이브러리(PeerJS)를 불러오지 못했어요.'); });
  },
  fail(msg) {
    const sandbox = location.hostname.endsWith('claude.ai') || location.hostname.includes('claudeusercontent') || location.protocol === 'about:';
    modal({ title: '연결할 수 없어요', html: `<p>${esc(msg)}</p>${sandbox ? '<p class="note">Claude 미리보기 화면에서는 외부 연결(P2P)이 막혀 있어요. 함께 받은 파일을 GitHub Pages 등에 무료로 배포한 주소에서 친구와 대전하세요. 혼자 연습은 여기서도 돼요.</p>' : '<p class="mute">방 코드를 다시 확인하거나, 회사·학교 망처럼 P2P가 막힌 네트워크라면 다른 네트워크(휴대폰 핫스팟 등)로 시도해 보세요.</p>'}`, buttons: [{ label: '확인', cls: 'pri' }] });
    this.close();
  },
  peerId: code => 'pokaprac-' + code.toLowerCase() + '-v1',
  async host(deck, sk) {
    if (!deck) return;
    this.close();
    this.deck = deck; this.sk = sk || deckSkin(deck);
    modal({ title: '방 만드는 중…', html: '<p class="mute">연결 서버에 접속하고 있어요.</p>', sticky: true, buttons: [{ label: '취소', fn: () => this.close() }] });
    try { await this.loadLib(); } catch (e) { return this.fail(e.message); }
    const mk = () => {
      this.code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
      let peer;
      try { peer = new Peer(this.peerId(this.code), { debug: 0 }); } catch (e) { return this.fail('이 브라우저에서는 P2P 연결을 쓸 수 없어요.'); }
      this.peer = peer;
      peer.on('open', () => {
        modal({ title: '친구를 기다리는 중', sticky: true, html: `<p>친구에게 이 방 코드를 알려 주세요.</p><p style="font-family:var(--disp);font-size:54px;letter-spacing:.12em;text-align:center;margin:8px 0;color:var(--acc)">${this.code}</p><p class="mute">친구가 로비의 [친구와 1:1]에서 코드를 넣고 [참가]를 누르면 바로 시작돼요. 이 창을 닫지 마세요.</p>`,
          buttons: [{ label: '나가기', fn: () => this.close() }, { label: '코드 복사', cls: 'pri', fn: () => { copyText(this.code); return false; } }] });
      });
      peer.on('error', err => { if (err.type === 'unavailable-id') { peer.destroy(); mk(); } else if (err.type !== 'peer-unavailable') this.fail(this.errMsg(err)); });
      peer.on('connection', c => {
        if (this.conn && this.conn.open && App.st && App.st.phase !== 'over' && this.conn.peer !== c.peer) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); }); return; }
        this.conn = c;
        c.on('data', d => this.onHost(d));
        c.on('close', () => { toast('친구와의 연결이 끊겼어요. 같은 코드로 다시 참가하면 이어서 할 수 있어요.', 'err', 6000); if (App.screen === 'game') renderBar(); });
      });
    };
    mk();
  },
  onHost(d) {
    if (d.t === 'hello') {
      if (!App.st || App.mode !== 'host') {
        App.mode = 'host'; App.me = 0; App.hist = []; App.lastLog = 0; App.effect = null;
        const myName = App.settings.name || '방장';
        App.skins = [this.sk, cleanSkin(d.sk)]; FX.prev = null; FX.hand = null;
        App.st = newGame({ names: [myName, (d.name || '친구').slice(0, 12)], deckNames: [this.deck.name, (d.deckName || '친구의 덱').slice(0, 40)], decks: [expand(this.deck), d.deck.filter(id => DB[id]).slice(0, 80)] });
        closeModal(); show('game'); toast(`${esc(d.name || '친구')} 입장! 게임을 시작해요`);
      } else { toast(`${esc(d.name || '친구')} 다시 연결됨`); if (d.sk) App.skins = [this.sk, cleanSkin(d.sk)]; }
      this.broadcast();
    } else if (d.t === 'act') {
      run(d.a, 1, r => this.send({ t: 'err', err: r.err, force: r.force, a: d.a }));
    } else if (d.t === 'undo') undo();
    else if (d.t === 'sync') this.broadcast();
  },
  async join(code, deck, sk) {
    this.sk = sk || deckSkin(deck);
    if (!/^[A-Z0-9]{6}$/.test(code)) { toast('방 코드 6자리를 넣어 주세요', 'err'); return; }
    if (!deck) return;
    this.close();
    modal({ title: '방에 참가하는 중…', html: `<p class="mute">방 ${esc(code)}에 연결하고 있어요.</p>`, sticky: true, buttons: [{ label: '취소', fn: () => this.close() }] });
    try { await this.loadLib(); } catch (e) { return this.fail(e.message); }
    let peer;
    try { peer = new Peer({ debug: 0 }); } catch (e) { return this.fail('이 브라우저에서는 P2P 연결을 쓸 수 없어요.'); }
    this.peer = peer;
    const timer = setTimeout(() => { if (!App.st || App.mode !== 'guest') this.fail('연결 시간이 초과됐어요.'); }, 20000);
    peer.on('error', err => { clearTimeout(timer); this.fail(err.type === 'peer-unavailable' ? `방 코드 ${code}에 해당하는 방이 없어요. 코드를 확인해 주세요.` : this.errMsg(err)); });
    peer.on('open', () => {
      const c = peer.connect(this.peerId(code), { reliable: true });
      this.conn = c;
      c.on('open', () => c.send({ t: 'hello', name: App.settings.name || '친구', deckName: deck.name, deck: expand(deck), sk: this.sk }));
      c.on('data', d => {
        if (d.t === 'state') {
          clearTimeout(timer);
          const first = !App.st || App.mode !== 'guest';
          App.mode = 'guest'; App.me = 1; App.st = d.s;
          if (d.sk) { App.skins = [cleanSkin(d.sk[0]), this.sk]; App.skins[1].mat = this.sk.mat; }
          if (first) { FX.prev = null; FX.hand = null; }
          if (first) { App.lastLog = d.s.log.length ? d.s.log[d.s.log.length - 1].n : 0; closeModal(); show('game'); }
          else { if (d.s.log.length && d.s.log[d.s.log.length - 1].n < App.lastLog) App.lastLog = 0; afterState(); }
        } else if (d.t === 'err') handleErr(d, d.a);
        else if (d.t === 'full') this.fail('이미 다른 사람이 대전 중인 방이에요.');
      });
      c.on('close', () => { toast('방장과의 연결이 끊겼어요', 'err', 6000); if (App.screen === 'game') renderBar(); });
    });
  },
  errMsg(err) {
    const m = { 'browser-incompatible': '이 브라우저는 P2P를 지원하지 않아요.', network: '연결 서버에 접속할 수 없어요.', 'server-error': '연결 서버 오류예요.', 'socket-error': '연결 서버에 접속할 수 없어요.', 'socket-closed': '연결 서버와의 접속이 끊겼어요.', webrtc: 'P2P 연결에 실패했어요.' };
    return m[err.type] || ('연결 오류: ' + (err.type || err.message || err));
  },
  send(m) { if (this.conn && this.conn.open) this.conn.send(m); else toast('연결되어 있지 않아요', 'err'); },
  broadcast() { if (App.mode === 'host' && this.conn && this.conn.open) this.conn.send({ t: 'state', s: App.st, sk: App.skins }); },
  close() { try { this.conn && this.conn.close(); this.peer && this.peer.destroy(); } catch (e) { } this.conn = null; this.peer = null; if (App.mode !== 'solo') App.mode = null; }
};

function cleanSkin(x) { x = x || {}; const o = {}; for (const k of ['sleeve', 'case', 'coin', 'mat']) o[k] = skinOf(k, x[k]).id; return o; }
/* ===== 시작 ===== */
bindGameInput();
show(location.hash === '#builder' ? 'builder' : 'home');
document.body.classList.toggle('fxoff', !!App.settings.fxOff);
window.__poka = { App, card, isBasicPk, startSolo, act, META, show, canPay, aiAction, apply, openPrep, SND, sfx, SONGS, bgmRender };
